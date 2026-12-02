'use strict';

const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const { spawn } = require('node:child_process');

const projectRoot = path.resolve(__dirname, '..');
const extensionRoot = path.join(projectRoot, 'extension', 'khy-lottery-analysis');
const sourceRoot = path.join(extensionRoot, 'src');
const templatePath = path.join(projectRoot, 'gui', 'template.html');
const defaultOutputDir = path.join(projectRoot, 'dist');
const outputFileName = '彩票中奖概率算法提高.html';
const moduleIds = [
  'src/combin.math.js',
  'src/ssq.rules.js',
  'src/random.js',
  'src/analyze.js',
  'src/optimize.js',
  'src/simulate.js',
  'src/api.js',
];

function normalizePosix(value) {
  const parts = [];
  for (const part of value.split('/')) {
    if (!part || part === '.') continue;
    if (part === '..') {
      if (parts.length === 0) throw new Error(`path escapes source root: ${value}`);
      parts.pop();
    } else {
      parts.push(part);
    }
  }
  return parts.join('/');
}

function resolveModule(fromId, request) {
  if (!request.startsWith('./') && !request.startsWith('../')) {
    throw new Error(`only relative require is supported: ${fromId} -> ${request}`);
  }
  const directory = fromId.slice(0, fromId.lastIndexOf('/') + 1);
  let resolved = normalizePosix(directory + request);
  if (!resolved.endsWith('.js')) resolved += '.js';
  if (!moduleIds.includes(resolved)) {
    throw new Error(`require target is outside the bundled module set: ${fromId} -> ${request}`);
  }
  return resolved;
}

function collectDependencies(id, source) {
  const dependencies = {};
  const pattern = /require\(\s*['"]([^'"]+)['"]\s*\)/g;
  for (const match of source.matchAll(pattern)) {
    dependencies[match[1]] = resolveModule(id, match[1]);
  }
  return dependencies;
}

function createBundle() {
  const sources = new Map();
  const dependencies = new Map();
  for (const id of moduleIds) {
    const source = fs.readFileSync(path.join(extensionRoot, id), 'utf8');
    sources.set(id, source);
    dependencies.set(id, collectDependencies(id, source));
  }

  const factories = moduleIds
    .map((id) => {
      const deps = dependencies.get(id);
      return `${JSON.stringify(id)}: {
        deps: ${JSON.stringify(deps)},
        factory: function (module, exports, require) {
${sources.get(id)}
        }
      }`;
    })
    .join(',\n');

  return `'use strict';
const __lotteryModules = {
${factories}
};
const __lotteryCache = Object.create(null);
function __lotteryLoad(id) {
  if (__lotteryCache[id]) return __lotteryCache[id].exports;
  const record = __lotteryModules[id];
  if (!record) throw new Error('Unknown bundled module: ' + id);
  const module = { exports: {} };
  __lotteryCache[id] = module;
  const localRequire = function (request) {
    const target = record.deps[request];
    if (!target) throw new Error('Unresolved bundled require: ' + id + ' -> ' + request);
    return __lotteryLoad(target);
  };
  record.factory(module, module.exports, localRequire);
  return module.exports;
}
globalThis.LotteryCore = __lotteryLoad('src/api.js');
`;
}

function escapeForInlineScript(value) {
  return value.replace(/<\/script/gi, '<\\/script');
}

function buildGui(options = {}) {
  const outputDir = path.resolve(options.outputDir || defaultOutputDir);
  const template = fs.readFileSync(templatePath, 'utf8');
  const mainPlaceholder = '__LOTTERY_MAIN_BUNDLE__';
  const workerPlaceholder = '__LOTTERY_WORKER_BUNDLE__';
  for (const placeholder of [mainPlaceholder, workerPlaceholder]) {
    const count = template.split(placeholder).length - 1;
    if (count !== 1) throw new Error(`template placeholder ${placeholder} must appear exactly once`);
  }
  const bundle = escapeForInlineScript(createBundle());
  const html = template
    .replace(mainPlaceholder, () => bundle)
    .replace(workerPlaceholder, () => bundle);
  if (html.includes('__LOTTERY_MAIN_BUNDLE__') || html.includes('__LOTTERY_WORKER_BUNDLE__')) {
    throw new Error('template contains unresolved bundle placeholders');
  }
  fs.mkdirSync(outputDir, { recursive: true });
  const outputPath = path.join(outputDir, outputFileName);
  fs.writeFileSync(outputPath, html, 'utf8');
  const bytes = Buffer.byteLength(html, 'utf8');
  return {
    outputPath,
    bytes,
    sha256: crypto.createHash('sha256').update(html, 'utf8').digest('hex'),
  };
}

function openOutput(outputPath) {
  const command = process.platform === 'win32' ? 'explorer.exe' : process.platform === 'darwin' ? 'open' : 'xdg-open';
  const child = spawn(command, [outputPath], { detached: true, stdio: 'ignore' });
  child.on('error', () => {
    console.error(`Built successfully, but could not open ${outputPath}`);
  });
  child.unref();
}

function parseArgs(argv) {
  const options = { open: false };
  for (const token of argv) {
    if (token === '--open') options.open = true;
    else if (token === '--help') options.help = true;
    else throw new TypeError(`unknown argument: ${token}`);
  }
  return options;
}

function main(argv = process.argv.slice(2)) {
  const options = parseArgs(argv);
  if (options.help) {
    console.log('Usage: node scripts/build-gui.js [--open]');
    return;
  }
  const result = buildGui();
  console.log(JSON.stringify(result, null, 2));
  if (options.open) openOutput(result.outputPath);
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
  buildGui,
  createBundle,
  defaultOutputDir,
  escapeForInlineScript,
  main,
  moduleIds,
  outputFileName,
  parseArgs,
  resolveModule,
};
