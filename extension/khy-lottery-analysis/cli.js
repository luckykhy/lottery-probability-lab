'use strict';

const { analyzeSsq, optimizePortfolio, simulatePortfolio } = require('./src/api');

function parseArgs(argv) {
  const args = { _: [] };
  for (let index = 0; index < argv.length; index += 1) {
    const token = argv[index];
    if (!token.startsWith('--')) {
      args._.push(token);
      continue;
    }
    const key = token.slice(2);
    const next = argv[index + 1];
    if (next === undefined || next.startsWith('--')) {
      args[key] = true;
    } else {
      args[key] = next;
      index += 1;
    }
  }
  return args;
}

function numberArg(value, name) {
  if (value === undefined) return undefined;
  const parsed = Number(value);
  if (!Number.isInteger(parsed)) throw new TypeError(`${name} must be an integer`);
  return parsed;
}

function jsonArg(value, name) {
  if (value === undefined) return undefined;
  if (typeof value !== 'string') throw new TypeError(`${name} must be JSON text`);
  return JSON.parse(value);
}

function usage() {
  return [
    '用法:',
    '  node cli.js analyze [--prizes \'{"1":5000000,"2":200000}\']',
    '  node cli.js optimize [--tickets 100] [--candidates 5000] [--seed 20261202]',
    '                       [--target-red 3] [--target-blue 1|0|any]',
    '  node cli.js simulate [--tickets 100] [--candidates 5000] [--draws 20000]',
    '                       [--seed 20261202] [--target-red 3] [--target-blue 1|0|any]',
    '',
    '所有命令输出 JSON。奖金单位为元，默认值是显式假设，不代表官方当期奖金。',
  ].join('\n');
}

async function main(argv = process.argv.slice(2)) {
  const args = parseArgs(argv);
  const command = args._[0];
  if (!command || command === 'help' || args.help) {
    console.log(usage());
    return;
  }

  let result;
  if (command === 'analyze') {
    result = analyzeSsq({ prizes: jsonArg(args.prizes, '--prizes') });
  } else if (command === 'optimize' || command === 'simulate') {
    const options = {
      tickets: numberArg(args.tickets, '--tickets'),
      candidates: numberArg(args.candidates, '--candidates'),
      seed: numberArg(args.seed, '--seed'),
      targetRed: numberArg(args['target-red'], '--target-red'),
      targetBlue:
        args['target-blue'] === undefined
          ? undefined
          : args['target-blue'] === 'any'
            ? null
            : numberArg(args['target-blue'], '--target-blue'),
      prizes: jsonArg(args.prizes, '--prizes'),
    };
    result =
      command === 'optimize' ? optimizePortfolio(options) : simulatePortfolio({ ...options, draws: numberArg(args.draws, '--draws') });
  } else {
    throw new Error(`未知命令: ${command}`);
  }

  console.log(JSON.stringify(result, null, 2));
}

if (require.main === module) {
  main().catch((error) => {
    console.error(JSON.stringify({ success: false, error: error.message }, null, 2));
    process.exitCode = 1;
  });
}

module.exports = { main, parseArgs, usage };
