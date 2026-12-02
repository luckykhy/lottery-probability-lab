'use strict';

const { describeTarget, SSQ_RULES, tierForMatch } = require('./ssq.rules');
const { resolvePrizesCents } = require('./analyze');
const { generateUniqueTickets, mulberry32, normalizeSeed, sampleCombination } = require('./random');
const { LIMITS, integerOption, normalizeTarget, optimizePortfolio } = require('./optimize');

const SIMULATION_LIMITS = Object.freeze({
  draws: 100000,
});

function countRedMatches(ticket, draw) {
  const drawSet = new Set(draw.red);
  let matches = 0;
  for (const number of ticket.red) {
    if (drawSet.has(number)) matches += 1;
  }
  return matches;
}

function isTargetHit(ticket, draw, target) {
  const redMatches = countRedMatches(ticket, draw);
  const blueMatches = ticket.blue === draw.blue ? 1 : 0;
  return redMatches === target.red && (target.blue === null || blueMatches === target.blue);
}

function payoutForTicket(ticket, draw, prizesCents) {
  const tier = tierForMatch(countRedMatches(ticket, draw), ticket.blue === draw.blue ? 1 : 0);
  return tier ? prizesCents[tier.tier] : 0;
}

function evaluateTicket(ticket, drawRedSet, drawBlue, target, prizesCents) {
  let redMatches = 0;
  for (const number of ticket.red) {
    if (drawRedSet.has(number)) redMatches += 1;
  }
  const blueMatches = ticket.blue === drawBlue ? 1 : 0;
  const targetHit =
    redMatches === target.red && (target.blue === null || blueMatches === target.blue);
  const tier = tierForMatch(redMatches, blueMatches);
  return { targetHit, payoutCents: tier ? prizesCents[tier.tier] : 0 };
}

function meanAndStandardError(values) {
  let sum = 0;
  for (const value of values) sum += value;
  const mean = sum / values.length;
  let squared = 0;
  for (const value of values) squared += (value - mean) ** 2;
  const variance = values.length > 1 ? squared / (values.length - 1) : 0;
  return { mean, standardError: Math.sqrt(variance / values.length) };
}

function simulatePortfolio(options = {}) {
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
  const draws = integerOption(options.draws, 20000, 'draws', 1, SIMULATION_LIMITS.draws);
  const seed = normalizeSeed(options.seed);
  const target = normalizeTarget(options.targetRed, options.targetBlue);
  const prizesCents = resolvePrizesCents(options.prizes);
  const optimized = optimizePortfolio({
    tickets: ticketCount,
    candidates: candidateCount,
    seed,
    targetRed: target.red,
    targetBlue: target.blue,
  });
  const optimizedPortfolio = optimized.tickets;
  const candidateRandom = mulberry32(seed);
  const candidates = generateUniqueTickets(SSQ_RULES, candidateCount, candidateRandom);
  const randomPortfolio = candidates.slice(0, ticketCount);
  const drawRandom = mulberry32((seed ^ 0x9e3779b9) >>> 0);
  const differences = new Float64Array(draws);
  let randomTargetHits = 0;
  let optimizedTargetHits = 0;
  let randomPayoutCents = 0n;
  let optimizedPayoutCents = 0n;

  for (let index = 0; index < draws; index += 1) {
    const draw = {
      red: sampleCombination(SSQ_RULES.red.pool, SSQ_RULES.red.pick, drawRandom),
      blue: sampleCombination(SSQ_RULES.blue.pool, SSQ_RULES.blue.pick, drawRandom)[0],
    };
    const drawRedSet = new Set(draw.red);
    let randomHit = false;
    let optimizedHit = false;
    for (const ticket of randomPortfolio) {
      const evaluation = evaluateTicket(ticket, drawRedSet, draw.blue, target, prizesCents);
      if (evaluation.targetHit) randomHit = true;
      randomPayoutCents += BigInt(evaluation.payoutCents);
    }
    for (const ticket of optimizedPortfolio) {
      const evaluation = evaluateTicket(ticket, drawRedSet, draw.blue, target, prizesCents);
      if (evaluation.targetHit) optimizedHit = true;
      optimizedPayoutCents += BigInt(evaluation.payoutCents);
    }
    if (randomHit) randomTargetHits += 1;
    if (optimizedHit) optimizedTargetHits += 1;
    differences[index] = (optimizedHit ? 1 : 0) - (randomHit ? 1 : 0);
  }

  const randomRate = randomTargetHits / draws;
  const optimizedRate = optimizedTargetHits / draws;
  const difference = meanAndStandardError(differences);
  const margin = 1.96 * difference.standardError;
  const randomStakeCents = randomPortfolio.length * SSQ_RULES.ticketCents * draws;
  const optimizedStakeCents = optimizedPortfolio.length * SSQ_RULES.ticketCents * draws;

  return {
    success: true,
    seed,
    draws,
    ticketsPerDraw: optimizedPortfolio.length,
    target: {
      red: target.red,
      blue: target.blue,
      description: describeTarget(target.red, target.blue),
    },
    randomBaseline: {
      targetHits: randomTargetHits,
      targetHitRate: randomRate,
      payoutCents: Number(randomPayoutCents),
      payoutCentsExact: randomPayoutCents.toString(),
      stakeCents: randomStakeCents,
      roi: randomStakeCents === 0 ? null : Number(randomPayoutCents) / randomStakeCents - 1,
    },
    optimized: {
      targetHits: optimizedTargetHits,
      targetHitRate: optimizedRate,
      payoutCents: Number(optimizedPayoutCents),
      payoutCentsExact: optimizedPayoutCents.toString(),
      stakeCents: optimizedStakeCents,
      roi: optimizedStakeCents === 0 ? null : Number(optimizedPayoutCents) / optimizedStakeCents - 1,
    },
    targetHitRateLift: {
      absolute: optimizedRate - randomRate,
      relative: randomRate === 0 ? null : (optimizedRate - randomRate) / randomRate,
      confidence95: {
        lower: difference.mean - margin,
        upper: difference.mean + margin,
        method: 'paired-normal-approximation',
      },
    },
    theoreticalOptimizedTargetProbability: optimized.optimized.probability,
    prizeStatus: 'assumption',
    limitations: [
      '蒙特卡洛结果是有限样本观察，不是数学证明。',
      '目标命中率改善不等价于总体中奖率或正期望。',
      '奖金金额使用可配置假设，不代表官方当期奖金。',
    ],
    disclaimer: SSQ_RULES.disclaimer,
  };
}

module.exports = {
  countRedMatches,
  isTargetHit,
  payoutForTicket,
  SIMULATION_LIMITS,
  simulatePortfolio,
};
