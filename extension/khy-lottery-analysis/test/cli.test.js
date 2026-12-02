'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const cli = path.join(__dirname, '..', 'cli.js');

function run(args) {
  return spawnSync(process.execPath, [cli, ...args], { encoding: 'utf8', timeout: 30000 });
}

test('CLI analyze emits pure JSON on stdout', () => {
  const child = run(['analyze']);
  assert.equal(child.status, 0, child.stderr);
  const result = JSON.parse(child.stdout);
  assert.equal(result.success, true);
  assert.equal(result.totalCombinations, 17721088);
});

test('CLI optimize accepts target-blue any', () => {
  const child = run(['optimize', '--tickets', '5', '--candidates', '50', '--target-blue', 'any']);
  assert.equal(child.status, 0, child.stderr);
  const result = JSON.parse(child.stdout);
  assert.equal(result.target.blue, null);
  assert.equal(result.selectedTickets, 5);
});

test('CLI failures are non-zero and structured', () => {
  const child = run(['optimize', '--tickets', '0']);
  assert.equal(child.status, 1);
  const result = JSON.parse(child.stderr);
  assert.equal(result.success, false);
  assert.match(result.error, /tickets/);
});
