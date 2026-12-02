'use strict';

const fs = require('node:fs');
const path = require('node:path');

const EXTENSION_ID = 'khy-lottery-analysis';
const projectRoot = path.resolve(__dirname, '..');
const sourceDir = path.join(projectRoot, 'extension', EXTENSION_ID);
const defaultDataHome =
  process.env.KHY_DATA_HOME ||
  path.resolve(projectRoot, '..', 'Khyaihub', 'works', 'data', 'khy');

function parseArgs(argv) {
  const options = { dataHome: defaultDataHome, force: false, uninstall: false };
  for (let index = 0; index < argv.length; index += 1) {
    const token = argv[index];
    if (token === '--force') options.force = true;
    else if (token === '--uninstall') options.uninstall = true;
    else if (token === '--data-home') {
      options.dataHome = argv[++index];
      if (!options.dataHome) throw new TypeError('--data-home requires a path');
    } else if (token === '--help') {
      options.help = true;
    } else {
      throw new TypeError(`unknown argument: ${token}`);
    }
  }
  return options;
}

function readManifest(dir) {
  const manifestPath = path.join(dir, 'khy.extension.json');
  if (!fs.existsSync(manifestPath)) return null;
  return JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
}

function assertOwnedDirectory(dir) {
  const stat = fs.lstatSync(dir);
  if (stat.isSymbolicLink()) {
    throw new Error(`refusing to operate on linked extension directory: ${dir}`);
  }
  const manifest = readManifest(dir);
  if (!manifest || manifest.id !== EXTENSION_ID) {
    throw new Error(`refusing to modify directory with unexpected extension id: ${dir}`);
  }
}

function disabledState(dataHome) {
  const statePath = path.join(dataHome, 'extensions_state.json');
  if (!fs.existsSync(statePath)) return false;
  try {
    const state = JSON.parse(fs.readFileSync(statePath, 'utf8'));
    return state[EXTENSION_ID]?.enabled === false;
  } catch {
    return false;
  }
}

function install(dataHome, force) {
  const sourceManifest = readManifest(sourceDir);
  if (!sourceManifest || sourceManifest.id !== EXTENSION_ID) {
    throw new Error(`source extension manifest is missing or has wrong id: ${sourceDir}`);
  }
  const extensionsDir = path.join(dataHome, 'extensions');
  const destination = path.join(extensionsDir, EXTENSION_ID);
  const staging = `${destination}.staging-${process.pid}`;
  fs.mkdirSync(extensionsDir, { recursive: true });
  if (fs.existsSync(staging)) fs.rmSync(staging, { recursive: true, force: true });

  try {
    fs.cpSync(sourceDir, staging, { recursive: true, force: false, errorOnExist: true });
    const stagedManifest = readManifest(staging);
    if (!stagedManifest || stagedManifest.id !== EXTENSION_ID) {
      throw new Error('staged extension failed manifest verification');
    }
    require(path.join(staging, 'index.js'));

    if (fs.existsSync(destination)) {
      assertOwnedDirectory(destination);
      if (!force) {
        throw new Error(`extension already installed: ${destination}; use --force to update`);
      }
    }

    const backup = fs.existsSync(destination) ? `${destination}.backup-${process.pid}` : null;
    if (backup) fs.renameSync(destination, backup);
    try {
      fs.renameSync(staging, destination);
    } catch (error) {
      if (backup && fs.existsSync(backup) && !fs.existsSync(destination)) {
        fs.renameSync(backup, destination);
      }
      throw error;
    }
    if (backup && fs.existsSync(backup)) fs.rmSync(backup, { recursive: true, force: true });
  } finally {
    if (fs.existsSync(staging)) fs.rmSync(staging, { recursive: true, force: true });
  }

  return {
    action: 'install',
    id: EXTENSION_ID,
    path: destination,
    disabled: disabledState(dataHome),
    note: disabledState(dataHome)
      ? '扩展目录已安装，但 extensions_state.json 中该 ID 被显式禁用。'
      : '扩展目录已安装；重启 KhyAiHub 后生效。',
  };
}

function uninstall(dataHome) {
  const destination = path.join(dataHome, 'extensions', EXTENSION_ID);
  if (!fs.existsSync(destination)) {
    return { action: 'uninstall', id: EXTENSION_ID, path: destination, removed: false };
  }
  assertOwnedDirectory(destination);
  fs.rmSync(destination, { recursive: true, force: true });
  return { action: 'uninstall', id: EXTENSION_ID, path: destination, removed: true };
}

function usage() {
  return [
    '用法:',
    '  node scripts/install-khy.js [--data-home <path>] [--force]',
    '  node scripts/install-khy.js --uninstall [--data-home <path>]',
    '',
    '默认数据家: ../Khyaihub/works/data/khy，可被 KHY_DATA_HOME 覆盖。',
  ].join('\n');
}

function main(argv = process.argv.slice(2)) {
  const options = parseArgs(argv);
  if (options.help) {
    console.log(usage());
    return;
  }
  const dataHome = path.resolve(options.dataHome);
  const result = options.uninstall ? uninstall(dataHome) : install(dataHome, options.force);
  console.log(JSON.stringify(result, null, 2));
}

if (require.main === module) {
  try {
    main();
  } catch (error) {
    console.error(JSON.stringify({ success: false, error: error.message }, null, 2));
    process.exitCode = 1;
  }
}

module.exports = {
  EXTENSION_ID,
  assertOwnedDirectory,
  defaultDataHome,
  install,
  main,
  parseArgs,
  sourceDir,
  uninstall,
};
