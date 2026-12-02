'use strict';

const { choose, combinations, rankCombination, rational, rationalToNumber, rationalToString } = require('./combin.math');
const { describeTarget, SSQ_RULES } = require('./ssq.rules');
const { generateUniqueTickets, mulberry32, normalizeSeed, ticketKey } = require('./random');

const LIMITS = Object.freeze({
  tickets: 500,
  candidates: 20000,
});

function integerOption(value, fallback, name, min, max) {
  const result = value === undefined ? fallback : value;
  if (!Number.isInteger(result) || result < min || result > max) {
    throw new RangeError(`${name} must be an integer between ${min} and ${max}`);
  }
  return result;
}

function normalizeTarget(targetRed, targetBlue) {
  const red = integerOption(targetRed, 3, 'targetRed', 0, SSQ_RULES.red.pick);
  const blue = targetBlue === undefined ? 1 : targetBlue;
  if (blue !== null && blue !== 0 && blue !== 1) {
    throw new RangeError('targetBlue must be 0, 1, or null');
  }
  return { red, blue };
}

function blueValuesForTicket(ticket, targetBlue) {
  if (targetBlue === 1) return [ticket.blue - 1];
  if (targetBlue === 0) {
    return Array.from({ length: SSQ_RULES.blue.pool }, (_, index) => index).filter(
      (index) => index !== ticket.blue - 1
    );
  }
  return Array.from({ length: SSQ_RULES.blue.pool }, (_, index) => index);
}

function coverageForTicket(ticket, targetRed, targetBlue) {
  const zeroBasedRed = ticket.red.map((number) => number - 1);
  const covered = [];
  for (const redCombination of combinations(zeroBasedRed, targetRed)) {
    const redRank = rankCombination(redCombination);
    for (const blueIndex of blueValuesForTicket(ticket, targetBlue)) {
      covered.push(redRank * SSQ_RULES.blue.pool + blueIndex);
    }
  }
  return Uint32Array.from(covered);
}

function countCovered(tickets, targetRed, targetBlue) {
  const covered = new Uint8Array(targetUniverseSizeFor(targetRed));
  for (const ticket of tickets) {
    for (const index of coverageForTicket(ticket, targetRed, targetBlue)) {
      covered[index] = 1;
    }
  }
  let total = 0;
  for (const value of covered) total += value;
  return total;
}

function targetUniverseSizeFor(targetRed) {
  return Number(choose(SSQ_RULES.red.pool, targetRed) * BigInt(SSQ_RULES.blue.pool));
}

function optimizePortfolio(options = {}) {
  if (!options || typeof options !== 'object' || Array.isArray(options)) {
    throw new TypeError('options must be an object');
  }
  const ticketCount = integerOption(options.tickets, 100, 'tickets', 1, LIMITS.tickets);
  const candidateCount = integerOption(
    options.candidates,
    Math.max(5000, ticketCount * 20),
    'candidates',
    ticketCount,
    LIMITS.candidates
  );
  const seed = normalizeSeed(options.seed);
  const target = normalizeTarget(options.targetRed, options.targetBlue);
  const random = mulberry32(seed);
  const candidates = generateUniqueTickets(SSQ_RULES, candidateCount, random);
  const coverage = candidates.map((ticket) => coverageForTicket(ticket, target.red, target.blue));
  const universeSize = targetUniverseSizeFor(target.red);
  const covered = new Uint8Array(universeSize);
  const selectedIndexes = [];
  const selectedSet = new Set();

  for (let step = 0; step < ticketCount; step += 1) {
    let bestIndex = -1;
    let bestGain = 0;
    for (let candidateIndex = 0; candidateIndex < candidates.length; candidateIndex += 1) {
      if (selectedSet.has(candidateIndex)) continue;
      let gain = 0;
      for (const outcomeIndex of coverage[candidateIndex]) {
        if (covered[outcomeIndex] === 0) gain += 1;
      }
      if (gain > bestGain) {
        bestGain = gain;
        bestIndex = candidateIndex;
      }
    }
    if (bestIndex === -1) break;
    selectedIndexes.push(bestIndex);
    selectedSet.add(bestIndex);
    for (const outcomeIndex of coverage[bestIndex]) covered[outcomeIndex] = 1;
  }

  const selectedTickets = selectedIndexes.map((index) => candidates[index]);
  const randomTickets = candidates.slice(0, ticketCount);
  const optimizedCovered = countCovered(selectedTickets, target.red, target.blue);
  const randomCovered = countCovered(randomTickets, target.red, target.blue);
  const optimizedProbability = rational(BigInt(optimizedCovered), BigInt(universeSize));
  const randomProbability = rational(BigInt(randomCovered), BigInt(universeSize));
  const jackpotProbability = rational(BigInt(selectedTickets.length), BigInt(SSQ_RULES.totalCombinations));
  const blueChoices = target.blue === null ? SSQ_RULES.blue.pool : target.blue === 1 ? 1 : SSQ_RULES.blue.pool - 1;
  const coveragePerTicket = Number(choose(SSQ_RULES.red.pick, target.red)) * blueChoices;

  return {
    success: true,
    algorithm: 'greedy-set-cover',
    seed,
    requestedTickets: ticketCount,
    selectedTickets: selectedTickets.length,
    candidatePoolSize: candidateCount,
    duplicateTickets: new Set(selectedTickets.map(ticketKey)).size !== selectedTickets.length,
    target: {
      red: target.red,
      blue: target.blue,
      description: describeTarget(target.red, target.blue),
      universeSize,
      coveragePerTicket,
    },
    optimized: {
      coveredOutcomes: optimizedCovered,
      probability: rationalToNumber(optimizedProbability),
      probabilityExact: rationalToString(optimizedProbability),
    },
    randomBaseline: {
      coveredOutcomes: randomCovered,
      probability: rationalToNumber(randomProbability),
      probabilityExact: rationalToString(randomProbability),
    },
    lift: {
      absolute: rationalToNumber(optimizedProbability) - rationalToNumber(randomProbability),
      relative:
        randomCovered === 0
          ? null
          : rationalToNumber(
              rational(BigInt(optimizedCovered - randomCovered), BigInt(randomCovered))
            ),
    },
    jackpotProbability: {
      value: rationalToNumber(jackpotProbability),
      exact: rationalToString(jackpotProbability),
      note: '不同注数除以总组合数；组合覆盖优化不改变该概率。',
    },
    tickets: selectedTickets,
    limitations: [
      '贪心算法是启发式，不保证全局最优。',
      '覆盖率只在当前候选池与声明目标事件下比较。',
      '目标事件改善不等价于任何奖级概率或期望收益改善。',
    ],
    disclaimer: SSQ_RULES.disclaimer,
  };
}

module.exports = {
  coverageForTicket,
  countCovered,
  integerOption,
  LIMITS,
  normalizeTarget,
  optimizePortfolio,
  targetUniverseSizeFor,
};
