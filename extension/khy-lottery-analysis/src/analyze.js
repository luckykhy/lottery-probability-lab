'use strict';

const {
  choose,
  divideRational,
  rational,
  rationalToNumber,
  rationalToString,
  subtractRational,
} = require('./combin.math');
const { countPatternCombinations, SSQ_RULES } = require('./ssq.rules');

const DEFAULT_PRIZES_YUAN = Object.freeze({
  1: 5000000,
  2: 200000,
  3: 3000,
  4: 200,
  5: 10,
  6: 5,
});

function resolvePrizesCents(prizes) {
  const source = prizes === undefined ? DEFAULT_PRIZES_YUAN : prizes;
  if (!source || typeof source !== 'object' || Array.isArray(source)) {
    throw new TypeError('prizes must be an object keyed by tier number');
  }
  const resolved = {};
  for (const tier of SSQ_RULES.tiers) {
    const value = source[tier.tier];
    if (value === undefined) {
      resolved[tier.tier] = tier.defaultPrizeCents;
      continue;
    }
    if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) {
      throw new RangeError(`prize for tier ${tier.tier} must be a non-negative number in yuan`);
    }
    resolved[tier.tier] = Math.round(value * 100);
  }
  return resolved;
}

function analyzeSsq(options = {}) {
  if (!options || typeof options !== 'object' || Array.isArray(options)) {
    throw new TypeError('options must be an object');
  }
  const prizesCents = resolvePrizesCents(options.prizes);
  const total = BigInt(SSQ_RULES.totalCombinations);
  let winningTotal = 0n;
  let expectedPayoutTotal = 0n;

  const tiers = SSQ_RULES.tiers.map((tier) => {
    const combinations = tier.patterns.reduce(
      (sum, pattern) => sum + countPatternCombinations(pattern),
      0n
    );
    winningTotal += combinations;
    expectedPayoutTotal += combinations * BigInt(prizesCents[tier.tier]);
    const probability = rational(combinations, total);
    return {
      tier: tier.tier,
      patterns: tier.patterns.map((pattern) => ({ ...pattern })),
      winningCombinations: Number(combinations),
      probability: rationalToNumber(probability),
      probabilityExact: rationalToString(probability),
      assumedPrizeYuan: prizesCents[tier.tier] / 100,
    };
  });

  const anyPrizeProbability = rational(winningTotal, total);
  const expectedValueCents = rational(expectedPayoutTotal, total);
  const rtp = divideRational(expectedValueCents, rational(BigInt(SSQ_RULES.ticketCents)));
  const houseEdge = subtractRational(rational(1n), rtp);

  return {
    success: true,
    game: SSQ_RULES.name,
    totalCombinations: SSQ_RULES.totalCombinations,
    ticketCents: SSQ_RULES.ticketCents,
    tiers,
    anyPrize: {
      winningCombinations: Number(winningTotal),
      probability: rationalToNumber(anyPrizeProbability),
      probabilityExact: rationalToString(anyPrizeProbability),
    },
    expectedValueCents: {
      value: rationalToNumber(expectedValueCents),
      exact: rationalToString(expectedValueCents),
    },
    returnToPlayer: {
      value: rationalToNumber(rtp),
      exact: rationalToString(rtp),
    },
    houseEdge: {
      value: rationalToNumber(houseEdge),
      exact: rationalToString(houseEdge),
    },
    prizeStatus: 'assumption',
    prizeSource: SSQ_RULES.prizeSource,
    ruleStatus: SSQ_RULES.ruleStatus,
    disclaimer: SSQ_RULES.disclaimer,
  };
}

function targetUniverseSize(targetRed, targetBlue) {
  return Number(choose(SSQ_RULES.red.pool, targetRed) * choose(SSQ_RULES.blue.pool, 1));
}

module.exports = {
  analyzeSsq,
  DEFAULT_PRIZES_YUAN,
  resolvePrizesCents,
  targetUniverseSize,
};
