'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const extension = require('..');

const manifest = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'khy.extension.json'), 'utf8'));

test('manifest and entry expose the same three read-only tools', () => {
  assert.equal(manifest.id, 'khy-lottery-analysis');
  assert.equal(manifest.kind, 'runtime');
  assert.deepEqual(manifest.capabilities, ['tools']);
  assert.deepEqual(manifest.permissions, { network: false, spawn: false, database: false });
  assert.deepEqual(
    manifest.tools.map((tool) => tool.name),
    ['LotteryAnalyze', 'LotteryOptimize', 'LotterySimulate']
  );
  assert.deepEqual(
    extension.tools.map((tool) => tool.name),
    manifest.tools.map((tool) => tool.name)
  );
  for (const tool of manifest.tools) {
    assert.equal(tool.isReadOnly, true);
    assert.equal(tool.isConcurrencySafe, true);
    assert.equal(tool.risk, 'low');
  }
});

test('analyze tool returns exact probability output', async () => {
  const result = await extension.tools.find((tool) => tool.name === 'LotteryAnalyze').execute({});
  assert.equal(result.success, true);
  assert.equal(result.totalCombinations, 17721088);
  assert.equal(result.anyPrize.winningCombinations, 1188988);
  assert.match(result.disclaimer, /不构成预测/);
});

test('tool handlers validate input instead of throwing', async () => {
  const optimize = extension.tools.find((tool) => tool.name === 'LotteryOptimize');
  const result = await optimize.execute({ tickets: 0 });
  assert.equal(result.success, false);
  assert.match(result.error, /tickets/);
});
