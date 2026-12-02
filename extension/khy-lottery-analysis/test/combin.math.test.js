'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const {
  choose,
  combinations,
  rankCombination,
  rational,
  rationalToNumber,
  rationalToString,
} = require('../src/combin.math');
const { sampleCombination, mulberry32, ticketKey } = require('../src/random');

test('choose returns exact known values', () => {
  assert.equal(choose(33, 6), 1107568n);
  assert.equal(choose(16, 1), 16n);
  assert.equal(choose(33, 3), 5456n);
  assert.equal(choose(5, 9), 0n);
  assert.throws(() => choose(-1, 0), TypeError);
});

test('rational reduces exactly and converts only at the boundary', () => {
  const value = rational(162n, 17721088n);
  assert.equal(rationalToString(value), '81/8860544');
  assert.equal(rationalToNumber(value), 162 / 17721088);
  assert.equal(rationalToString(rational(0n, 10n)), '0/1');
  assert.throws(() => rational(1n, 0n), RangeError);
});

test('colex ranks every combination exactly once', () => {
  const ranks = [];
  for (const combination of combinations([0, 1, 2, 3, 4], 3)) {
    ranks.push(rankCombination(combination));
  }
  assert.equal(ranks.length, Number(choose(5, 3)));
  assert.equal(new Set(ranks).size, Number(choose(5, 3)));
  assert.equal(Math.min(...ranks), 0);
  assert.equal(Math.max(...ranks), Number(choose(5, 3)) - 1);
  assert.equal(rankCombination([]), 0);
});

test('seeded sampling is reproducible, sorted, and unique', () => {
  const first = sampleCombination(33, 6, mulberry32(42));
  const second = sampleCombination(33, 6, mulberry32(42));
  assert.deepEqual(first, second);
  assert.equal(first.length, 6);
  assert.equal(new Set(first).size, 6);
  assert.deepEqual(first, [...first].sort((a, b) => a - b));
  assert.ok(first.every((number) => number >= 1 && number <= 33));
  assert.equal(ticketKey({ red: first, blue: 7 }), `${first.join(',')}|7`);
});
