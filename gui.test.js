'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const vm = require('node:vm');
const { buildGui, escapeForInlineScript } = require('./scripts/build-gui');
const core = require('./extension/khy-lottery-analysis/src/api');

function withTempDir(run) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lottery-gui-test-'));
  try {
    return run(dir);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

function extractScript(html, id) {
  const open = `<script id="${id}">`;
  const start = html.indexOf(open);
  assert.notEqual(start, -1, `missing script ${id}`);
  const bodyStart = start + open.length;
  const end = html.indexOf('</script>', bodyStart);
  assert.notEqual(end, -1, `unterminated script ${id}`);
  return html.slice(bodyStart, end);
}

function jsonClone(value) {
  return JSON.parse(JSON.stringify(value));
}

test('build produces exactly one self-contained HTML file', () => {
  withTempDir((dir) => {
    const result = buildGui({ outputDir: dir });
    assert.deepEqual(fs.readdirSync(dir), ['彩票中奖概率算法提高.html']);
    assert.equal(result.outputPath, path.join(dir, '彩票中奖概率算法提高.html'));
    assert.ok(result.bytes < 250 * 1024);
    const html = fs.readFileSync(result.outputPath, 'utf8');
    assert.match(html, /<html lang="zh-CN">/);
    assert.match(html, /name="viewport"/);
    assert.match(html, /Content-Security-Policy/);
    assert.match(html, /id="tab-analyze"/);
    assert.match(html, /id="tab-optimize"/);
    assert.match(html, /id="tab-simulate"/);
    assert.match(html, /id="lottery-worker"/);
    assert.doesNotMatch(html, /__LOTTERY_(?:MAIN|WORKER)_BUNDLE__/);
    assert.doesNotMatch(html, /<(?:script|link|img|iframe)[^>]+(?:src|href)\s*=/i);
    const style = html.match(/<style>([\s\S]*?)<\/style>/);
    assert.ok(style);
    assert.doesNotMatch(style[1], /@import|url\s*\(/i);
    assert.doesNotMatch(html, /\bfetch\s*\(|XMLHttpRequest|WebSocket/);
    assert.doesNotMatch(html, /https?:\/\//i);
  });
});

test('all inline scripts are syntactically valid', () => {
  withTempDir((dir) => {
    const { outputPath } = buildGui({ outputDir: dir });
    const html = fs.readFileSync(outputPath, 'utf8');
    const scripts = [...html.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/g)].map((match) => match[1]);
    assert.ok(scripts.length >= 3);
    for (const source of scripts) {
      if (source.trim()) assert.doesNotThrow(() => new vm.Script(source));
    }
  });
});

test('browser bundle matches the Node math core', () => {
  withTempDir((dir) => {
    const { outputPath } = buildGui({ outputDir: dir });
    const html = fs.readFileSync(outputPath, 'utf8');
    const context = {};
    vm.createContext(context);
    vm.runInContext(extractScript(html, 'lottery-core'), context);
    const browserCore = context.LotteryCore;
    assert.ok(browserCore);
    assert.deepEqual(jsonClone(browserCore.analyzeSsq()), jsonClone(core.analyzeSsq()));
    assert.equal(browserCore.analyzeSsq().totalCombinations, 17721088);
    assert.equal(browserCore.analyzeSsq().anyPrize.winningCombinations, 1188988);
    const optimizeOptions = { tickets: 8, candidates: 80, seed: 42 };
    assert.deepEqual(
      jsonClone(browserCore.optimizePortfolio(optimizeOptions)),
      jsonClone(core.optimizePortfolio(optimizeOptions))
    );
    const simulateOptions = { tickets: 5, candidates: 50, draws: 30, seed: 42 };
    assert.deepEqual(
      jsonClone(browserCore.simulatePortfolio(simulateOptions)),
      jsonClone(core.simulatePortfolio(simulateOptions))
    );
  });
});

test('build is deterministic and script closing tags are escaped', () => {
  withTempDir((dir) => {
    const first = buildGui({ outputDir: dir });
    const second = buildGui({ outputDir: dir });
    assert.equal(first.sha256, second.sha256);
    assert.equal(
      first.sha256,
      crypto.createHash('sha256').update(fs.readFileSync(first.outputPath), 'utf8').digest('hex')
    );
    assert.equal(escapeForInlineScript('x</script>y'), 'x<\\/script>y');
  });
});

test('Windows launcher is ASCII, BOM-free, and CRLF', () => {
  const launcher = path.join(__dirname, 'start-gui.cmd');
  const bytes = fs.readFileSync(launcher);
  assert.notEqual(bytes[0], 0xef);
  assert.ok(bytes.every((byte) => byte < 128));
  const text = bytes.toString('ascii');
  assert.match(text, /node scripts\\build-gui\.js --open/);
  assert.ok(text.includes('\r\n'));
  assert.doesNotMatch(text, /(?<!\r)\n/);
});
