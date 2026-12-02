'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { simulatePortfolio, isTargetHit, payoutForTicket } = require('../src/simulate');
const { resolvePrizesCents } = require('../src/analyze');

test('simulation is reproducible and reports paired uncertainty', () => {
  const options = { tickets: 20, candidates: 500, draws: 200, seed: 42 };
  const first = simulatePortfolio(options);
  const second = simulatePortfolio(options);
  assert.deepEqual(first, second);
  assert.equal(first.draws, 200);
  assert.equal(first.ticketsPerDraw, 20);
  assert.ok(first.randomBaseline.targetHitRate >= 0 && first.randomBaseline.targetHitRate <= 1);
  assert.ok(first.optimized.targetHitRate >= 0 && first.optimized.targetHitRate <= 1);
  const interval = first.targetHitRateLift.confidence95;
  assert.ok(interval.lower <= first.targetHitRateLift.absolute);
  assert.ok(interval.upper >= first.targetHitRateLift.absolute);
  assert.equal(
    first.randomBaseline.roi,
    first.randomBaseline.payoutCents / first.randomBaseline.stakeCents - 1
  );
  assert.equal(first.randomBaseline.payoutCentsExact, String(first.randomBaseline.payoutCents));
  assert.equal(first.optimized.payoutCentsExact, String(first.optimized.payoutCents));
});

test('target matching and prize lookup use exact match counts', () => {
  const ticket = { red: [1, 2, 3, 4, 5, 6], blue: 7 };
  const draw = { red: [1, 2, 3, 10, 11, 12], blue: 7 };
  assert.equal(isTargetHit(ticket, draw, { red: 3, blue: 1 }), true);
  assert.equal(isTargetHit(ticket, draw, { red: 3, blue: 0 }), false);
  assert.equal(isTargetHit(ticket, draw, { red: 3, blue: null }), true);
  const prizes = resolvePrizesCents();
  assert.equal(payoutForTicket(ticket, draw, prizes), 1000);
  assert.equal(payoutForTicket(ticket, { red: [1, 2, 3, 10, 11, 12], blue: 8 }, prizes), 0);
});

test('simulation limits and invalid input fail closed', () => {
  assert.throws(() => simulatePortfolio({ draws: 0 }), RangeError);
  assert.throws(() => simulatePortfolio({ draws: 100001 }), RangeError);
  assert.throws(() => simulatePortfolio({ tickets: 0 }), RangeError);
  assert.throws(() => simulatePortfolio({ prizes: { 1: -1 } }), RangeError);
});
