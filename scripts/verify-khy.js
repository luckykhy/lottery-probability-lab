'use strict';

const fs = require('node:fs');
const path = require('node:path');

const projectRoot = path.resolve(__dirname, '..');
const extensionParent = path.join(projectRoot, 'extension');
const defaultKhyRoot = path.resolve(projectRoot, '..', 'Khyaihub');
const defaultDataHome = path.join(defaultKhyRoot, 'works', 'data', 'khy');

function parseArgs(argv) {
  const options = {
    khyRoot: defaultKhyRoot,
    dataHome: defaultDataHome,
    installed: false,
    checkAdapter: false,
  };
  for (let index = 0; index < argv.length; index += 1) {
    const token = argv[index];
    if (token === '--khy-root') options.khyRoot = path.resolve(argv[++index]);
    else if (token === '--data-home') options.dataHome = path.resolve(argv[++index]);
    else if (token === '--installed') options.installed = true;
    else if (token === '--check-adapter') options.checkAdapter = true;
    else if (token === '--help') options.help = true;
    else throw new TypeError(`unknown argument: ${token}`);
  }
  return options;
}

function usage() {
  return [
    '用法:',
    '  node scripts/verify-khy.js [--installed] [--check-adapter]',
    '                       [--khy-root <path>] [--data-home <path>]',
    '',
    '默认验证源码扩展；--installed 验证数据家 extensions 下的已安装副本。',
  ].join('\n');
}

function main(argv = process.argv.slice(2)) {
  const options = parseArgs(argv);
  if (options.help) {
    console.log(usage());
    return;
  }
  const backend = path.join(options.khyRoot, 'runtime', 'node', 'backend');
  if (!fs.existsSync(backend)) throw new Error(`KhyAiHub backend not found: ${backend}`);

  if (options.installed) {
    delete process.env.KHY_EXTENSION_PATH;
  } else {
    process.env.KHY_EXTENSION_PATH = extensionParent;
  }
  process.env.KHY_EXTENSION_REPO_ROOT = '0';
  process.env.KHY_DATA_HOME = options.dataHome;
  process.env.KHY_APP_HOME = options.dataHome;

  const roots = require(path.join(backend, 'src', 'services', 'domain', 'extensions', 'extensions', 'extensionRoots'));
  const resolver = require(path.join(backend, 'src', 'services', 'domain', 'extensions', 'plugins', 'pluginContribResolver'));
  const names = ['LotteryAnalyze', 'LotteryOptimize', 'LotterySimulate'];
  const discovered = roots.discover().find((item) => item.id === 'khy-lottery-analysis');
  if (!discovered) throw new Error('extension not discovered');
  const declared = resolver.listDeclaredTools().filter((tool) => names.includes(tool.name));
  if (declared.length !== names.length) throw new Error('not all tools are advertised');

  const outputs = {};
  for (const name of names) {
    if (!resolver.ownsTool(name)) throw new Error(`${name} is not owned`);
    const tool = resolver.activateContributedTool(name);
    if (!tool) throw new Error(`${name} could not be activated`);
    const params =
      name === 'LotteryAnalyze'
        ? {}
        : name === 'LotteryOptimize'
          ? { tickets: 5, candidates: 50, seed: 42 }
          : { tickets: 5, candidates: 50, draws: 20, seed: 42 };
    outputs[name] = tool.execute(params, {});
  }

  let adapterTools = null;
  if (options.checkAdapter) {
    const adapter = require(path.join(backend, 'src', 'services', 'gateway', 'adapters', 'claudeAdapter'));
    const definitions = adapter.__test__.buildDirectToolDefs();
    adapterTools = definitions.filter((definition) => names.includes(definition.name)).map((definition) => definition.name);
    if (adapterTools.length !== names.length) throw new Error(`Claude direct adapter did not advertise all tools: ${adapterTools}`);
  }

  return Promise.all(Object.values(outputs)).then((results) => {
    if (results.some((result) => !result.success)) throw new Error('a tool execution failed');
    console.log(
      JSON.stringify(
        {
          ok: true,
          mode: options.installed ? 'installed' : 'source',
          extensionPath: discovered.dir,
          tools: declared.map((tool) => tool.name),
          adapterTools,
          verifierWritesCore: false,
        },
        null,
        2
      )
    );
  });
}

if (require.main === module) {
  main().catch((error) => {
    console.error(JSON.stringify({ success: false, error: error.message }, null, 2));
    process.exitCode = 1;
  });
}

module.exports = { main, parseArgs };
