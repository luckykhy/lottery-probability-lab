'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const projectRoot = path.resolve(__dirname, '..', '..', '..');
const khyBackend = path.resolve(projectRoot, '..', 'Khyaihub', 'runtime', 'node', 'backend');
const extensionParent = path.resolve(__dirname, '..', '..');

test('existing Khy resolver discovers, advertises, activates, and executes the extension', { skip: !fs.existsSync(khyBackend) }, () => {
  const tempHome = fs.mkdtempSync(path.join(os.tmpdir(), 'khy-lottery-test-'));
  try {
    const script = `
      const roots = require('./src/services/domain/extensions/extensions/extensionRoots');
      const resolver = require('./src/services/domain/extensions/plugins/pluginContribResolver');
      (async () => {
        const found = roots.discover().find((item) => item.id === 'khy-lottery-analysis');
        if (!found) throw new Error('extension not discovered');
        const names = ['LotteryAnalyze', 'LotteryOptimize', 'LotterySimulate'];
        const declared = resolver.listDeclaredTools().filter((tool) => names.includes(tool.name));
        if (declared.length !== names.length) throw new Error('tools not advertised');
        const outputs = {};
        for (const name of names) {
          if (!resolver.ownsTool(name)) throw new Error(name + ' not owned');
          const tool = resolver.activateContributedTool(name);
          if (!tool) throw new Error(name + ' not activated');
          const params = name === 'LotteryAnalyze'
            ? {}
            : name === 'LotteryOptimize'
              ? { tickets: 5, candidates: 50, seed: 42 }
              : { tickets: 5, candidates: 50, draws: 20, seed: 42 };
          const result = await tool.execute(params, {});
          if (!result.success) throw new Error(name + ' failed: ' + JSON.stringify(result));
          outputs[name] = result;
        }
        console.log(JSON.stringify({ ok: true, tools: declared.map((tool) => tool.name), outputs }));
      })().catch((error) => { console.error(error.stack); process.exitCode = 1; });
    `;
    const child = spawnSync(process.execPath, ['-e', script], {
      cwd: khyBackend,
      env: {
        ...process.env,
        KHY_EXTENSION_PATH: extensionParent,
        KHY_EXTENSION_REPO_ROOT: '0',
        KHY_DATA_HOME: tempHome,
        KHY_APP_HOME: tempHome,
      },
      encoding: 'utf8',
      timeout: 60000,
    });
    assert.equal(child.status, 0, child.stderr || child.stdout);
    const result = JSON.parse(child.stdout.trim().split('\n').at(-1));
    assert.equal(result.ok, true);
    assert.deepEqual(result.tools, ['LotteryAnalyze', 'LotteryOptimize', 'LotterySimulate']);
    assert.equal(result.outputs.LotteryAnalyze.totalCombinations, 17721088);
    assert.equal(result.outputs.LotteryOptimize.selectedTickets, 5);
    assert.equal(result.outputs.LotterySimulate.draws, 20);
  } finally {
    fs.rmSync(tempHome, { recursive: true, force: true });
  }
});
