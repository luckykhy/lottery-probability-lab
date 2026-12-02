'use strict';

function normalizeSeed(seed) {
  const value = seed === undefined ? 20261202 : seed;
  if (!Number.isInteger(value) || value < 0 || value > 0xffffffff) {
    throw new RangeError('seed must be an integer between 0 and 4294967295');
  }
  return value >>> 0;
}

function mulberry32(seed) {
  let state = normalizeSeed(seed);
  return function next() {
    state = (state + 0x6d2b79f5) >>> 0;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

function sampleCombination(poolSize, k, random) {
  if (!Number.isInteger(poolSize) || poolSize < 1) {
    throw new RangeError('poolSize must be a positive integer');
  }
  if (!Number.isInteger(k) || k < 0 || k > poolSize) {
    throw new RangeError('k must be between 0 and poolSize');
  }
  const values = Array.from({ length: poolSize }, (_, index) => index + 1);
  const upper = poolSize - 1;
  for (let i = 0; i < k; i += 1) {
    const selected = i + Math.floor(random() * (upper - i + 1));
    [values[i], values[selected]] = [values[selected], values[i]];
  }
  return values.slice(0, k).sort((a, b) => a - b);
}

function ticketKey(ticket) {
  return `${ticket.red.join(',')}|${ticket.blue}`;
}

function generateUniqueTickets(rules, count, random) {
  if (!Number.isInteger(count) || count < 1) {
    throw new RangeError('count must be a positive integer');
  }
  const seen = new Set();
  const tickets = [];
  while (tickets.length < count) {
    const ticket = {
      red: sampleCombination(rules.red.pool, rules.red.pick, random),
      blue: sampleCombination(rules.blue.pool, rules.blue.pick, random)[0],
    };
    const key = ticketKey(ticket);
    if (seen.has(key)) continue;
    seen.add(key);
    tickets.push(ticket);
  }
  return tickets;
}

module.exports = {
  generateUniqueTickets,
  mulberry32,
  normalizeSeed,
  sampleCombination,
  ticketKey,
};
