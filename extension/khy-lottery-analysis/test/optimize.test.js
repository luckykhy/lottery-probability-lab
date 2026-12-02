'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { optimizePortfolio, countCovered, targetUniverseSizeFor } = require('../src/optimize');
const { ticketKey } = require('../src/random');
const { SSQ_RULES } = require('../src/ssq.rules');

function assertValidTickets(tickets) {
  for (const ticket of tickets) {
    assert.equal(ticket.red.length, 6);
    assert.equal(new Set(ticket.red).size, 6);
    assert.ok(ticket.red.every((number) => Number.isInteger(number) && number >= 1 && number <= 33));
    assert.ok(Number.isInteger(ticket.blue) && ticket.blue >= 1 && ticket.blue <= 16);
  }
  assert.equal(new Set(tickets.map(ticketKey)).size, tickets.length);
}

test('greedy portfolio is deterministic, valid, unique, and improves target coverage', () => {
  const options = { tickets: 100, candidates: 5000, seed: 20261202, targetRed: 3, targetBlue: 1 };
  const first = optimizePortfolio(options);
  const second = optimizePortfolio(options);
  assert.deepEqual(first, second);
  assert.equal(first.selectedTickets, 100);
  assert.equal(first.duplicateTickets, false);
  assertValidTickets(first.tickets);
  assert.equal(first.target.universeSize, 87296);
  assert.equal(first.target.coveragePerTicket, 20);
  assert.equal(first.optimized.coveredOutcomes, 2000);
  assert.ok(first.randomBaseline.coveredOutcomes < first.optimized.coveredOutcomes);
  assert.ok(first.lift.absolute > 0);
  assert.equal(first.jackpotProbability.exact, '25/4430272');
});

test('coverage counting matches the selected portfolio exactly', () => {
  const result = optimizePortfolio({ tickets: 30, candidates: 600, seed: 7, targetRed: 2, targetBlue: 0 });
  assert.equal(countCovered(result.tickets, 2, 0), result.optimized.coveredOutcomes);
  assert.equal(targetUniverseSizeFor(2), 528 * 16);
  assert.equal(result.target.coveragePerTicket, 15 * 15);
});

test('blue-any and zero-red targets are supported', () => {
  const anyBlue = optimizePortfolio({ tickets: 10, candidates: 100, seed: 1, targetRed: 1, targetBlue: null });
  assert.equal(anyBlue.target.coveragePerTicket, 6 * 16);
  const zeroRed = optimizePortfolio({ tickets: 10, candidates: 100, seed: 1, targetRed: 0, targetBlue: 1 });
  assert.equal(zeroRed.target.universeSize, 16);
  assert.equal(zeroRed.target.coveragePerTicket, 1);
  assert.equal(zeroRed.selectedTickets, 10);
});

test('invalid budgets and targets fail closed', () => {
  assert.throws(() => optimizePortfolio({ tickets: 0 }), RangeError);
  assert.throws(() => optimizePortfolio({ tickets: 20, candidates: 10 }), RangeError);
  assert.throws(() => optimizePortfolio({ tickets: 501 }), RangeError);
  assert.throws(() => optimizePortfolio({ targetRed: 7 }), RangeError);
  assert.throws(() => optimizePortfolio({ targetBlue: 2 }), RangeError);
  assert.throws(() => optimizePortfolio({ seed: -1 }), RangeError);
  assert.equal(SSQ_RULES.totalCombinations, 17721088);
});
