'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { EXTENSION_ID, install, uninstall } = require('../../../scripts/install-khy');

function withTempHome(run) {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'lottery-install-test-'));
  try {
    return run(home);
  } finally {
    fs.rmSync(home, { recursive: true, force: true });
  }
}

test('install copies a self-contained extension and uninstall removes only it', () => {
  withTempHome((home) => {
    const installed = install(home, false);
    assert.equal(installed.id, EXTENSION_ID);
    assert.equal(installed.disabled, false);
    assert.ok(fs.existsSync(path.join(installed.path, 'src', 'api.js')));
    assert.throws(() => install(home, false), /already installed/);
    const updated = install(home, true);
    assert.equal(updated.action, 'install');
    const removed = uninstall(home);
    assert.equal(removed.removed, true);
    assert.equal(fs.existsSync(installed.path), false);
    assert.equal(uninstall(home).removed, false);
  });
});

test('installer reports an explicitly disabled extension without changing state', () => {
  withTempHome((home) => {
    fs.writeFileSync(
      path.join(home, 'extensions_state.json'),
      JSON.stringify({ [EXTENSION_ID]: { enabled: false } })
    );
    const result = install(home, false);
    assert.equal(result.disabled, true);
    assert.match(result.note, /禁用/);
    const state = JSON.parse(fs.readFileSync(path.join(home, 'extensions_state.json'), 'utf8'));
    assert.equal(state[EXTENSION_ID].enabled, false);
  });
});

test('installer refuses to remove a directory with another extension id', () => {
  withTempHome((home) => {
    const foreign = path.join(home, 'extensions', EXTENSION_ID);
    fs.mkdirSync(foreign, { recursive: true });
    fs.writeFileSync(path.join(foreign, 'khy.extension.json'), JSON.stringify({ id: 'someone-else' }));
    assert.throws(() => install(home, true), /unexpected extension id/);
    assert.throws(() => uninstall(home), /unexpected extension id/);
    assert.ok(fs.existsSync(foreign));
  });
});
