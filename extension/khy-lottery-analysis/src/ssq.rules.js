'use strict';

const { choose } = require('./combin.math');

const DISCLAIMER =
  '数学分析不改变独立随机开奖的单注概率，不构成预测或购彩建议。组合覆盖优化只针对声明的目标事件。';

const SSQ_RULES = Object.freeze({
  id: 'ssq',
  name: '双色球',
  red: Object.freeze({ pool: 33, pick: 6 }),
  blue: Object.freeze({ pool: 16, pick: 1 }),
  ticketCents: 200,
  totalCombinations: Number(choose(33, 6) * choose(16, 1)),
  ruleStatus: 'structure-checked-prize-amounts-are-assumptions',
  prizeSource: 'default-assumption-not-official-prize-quote',
  tiers: Object.freeze([
    Object.freeze({
      tier: 1,
      patterns: Object.freeze([Object.freeze({ red: 6, blue: 1 })]),
      defaultPrizeCents: 500000000,
    }),
    Object.freeze({
      tier: 2,
      patterns: Object.freeze([Object.freeze({ red: 6, blue: 0 })]),
      defaultPrizeCents: 20000000,
    }),
    Object.freeze({
      tier: 3,
      patterns: Object.freeze([Object.freeze({ red: 5, blue: 1 })]),
      defaultPrizeCents: 300000,
    }),
    Object.freeze({
      tier: 4,
      patterns: Object.freeze([
        Object.freeze({ red: 5, blue: 0 }),
        Object.freeze({ red: 4, blue: 1 }),
      ]),
      defaultPrizeCents: 20000,
    }),
    Object.freeze({
      tier: 5,
      patterns: Object.freeze([
        Object.freeze({ red: 4, blue: 0 }),
        Object.freeze({ red: 3, blue: 1 }),
      ]),
      defaultPrizeCents: 1000,
    }),
    Object.freeze({
      tier: 6,
      patterns: Object.freeze([
        Object.freeze({ red: 0, blue: 1 }),
        Object.freeze({ red: 1, blue: 1 }),
        Object.freeze({ red: 2, blue: 1 }),
      ]),
      defaultPrizeCents: 500,
    }),
  ]),
  disclaimer: DISCLAIMER,
});

function countPatternCombinations(pattern, rules = SSQ_RULES) {
  const redMatches = pattern.red;
  const blueMatches = pattern.blue;
  if (
    !Number.isInteger(redMatches) ||
    !Number.isInteger(blueMatches) ||
    redMatches < 0 ||
    redMatches > rules.red.pick ||
    blueMatches < 0 ||
    blueMatches > rules.blue.pick
  ) {
    throw new RangeError('pattern match counts are outside the rules');
  }
  return (
    choose(rules.red.pick, redMatches) *
    choose(rules.red.pool - rules.red.pick, rules.red.pick - redMatches) *
    choose(rules.blue.pick, blueMatches) *
    choose(rules.blue.pool - rules.blue.pick, rules.blue.pick - blueMatches)
  );
}

function tierForMatch(redMatches, blueMatches, rules = SSQ_RULES) {
  return (
    rules.tiers.find((tier) =>
      tier.patterns.some((pattern) => pattern.red === redMatches && pattern.blue === blueMatches)
    ) || null
  );
}

function describeTarget(targetRed, targetBlue) {
  if (targetBlue === null) return `恰好 ${targetRed} 个红球，蓝球不限`;
  return `恰好 ${targetRed} 个红球 + ${targetBlue} 个蓝球`;
}

module.exports = {
  countPatternCombinations,
  describeTarget,
  SSQ_RULES,
  tierForMatch,
};
