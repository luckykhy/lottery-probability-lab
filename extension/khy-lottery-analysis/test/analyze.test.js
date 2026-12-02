'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { analyzeSsq, DEFAULT_PRIZES_YUAN } = require('../src/analyze');
const { countPatternCombinations, SSQ_RULES, tierForMatch } = require('../src/ssq.rules');

test('SSQ has the exact total and tier combination counts', () => {
  const result = analyzeSsq();
  assert.equal(result.totalCombinations, 17721088);
  assert.deepEqual(
    result.tiers.map((tier) => tier.winningCombinations),
    [1, 15, 162, 7695, 137475, 1043640]
  );
  assert.equal(result.anyPrize.winningCombinations, 1188988);
  assert.equal(result.anyPrize.probabilityExact, '297247/4430272');
});

test('default prize assumptions produce the hand-computed expectation', () => {
  const result = analyzeSsq();
  assert.equal(result.prizeStatus, 'assumption');
  assert.equal(result.expectedValueCents.exact, '207724375/2215136');
  assert.ok(Math.abs(result.expectedValueCents.value - 93.77499846510553) < 1e-10);
  assert.equal(result.returnToPlayer.exact, '8308975/17721088');
  assert.equal(result.houseEdge.exact, '9412113/17721088');
  assert.equal(DEFAULT_PRIZES_YUAN[1], 5000000);
});

test('custom prizes change EV without changing probabilities', () => {
  const custom = analyzeSsq({ prizes: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0 } });
  assert.equal(custom.expectedValueCents.value, 0);
  assert.equal(custom.returnToPlayer.value, 0);
  assert.equal(custom.anyPrize.winningCombinations, 1188988);
  assert.throws(() => analyzeSsq({ prizes: { 1: -1 } }), RangeError);
});

test('tier mapping is exact and patterns are disjoint', () => {
  assert.equal(tierForMatch(6, 1).tier, 1);
  assert.equal(tierForMatch(6, 0).tier, 2);
  assert.equal(tierForMatch(5, 1).tier, 3);
  assert.equal(tierForMatch(5, 0).tier, 4);
  assert.equal(tierForMatch(4, 1).tier, 4);
  assert.equal(tierForMatch(4, 0).tier, 5);
  assert.equal(tierForMatch(3, 1).tier, 5);
  assert.equal(tierForMatch(2, 1).tier, 6);
  assert.equal(tierForMatch(3, 0), null);
  assert.equal(countPatternCombinations({ red: 6, blue: 0 }), 15n);
  assert.equal(countPatternCombinations({ red: 0, blue: 1 }, SSQ_RULES), 296010n);
});
