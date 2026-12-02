'use strict';

const { analyzeSsq, optimizePortfolio, simulatePortfolio, SSQ_RULES } = require('./src/api');

function guard(handler) {
  return async function executed(params) {
    try {
      return await handler(params || {});
    } catch (error) {
      return { success: false, error: error.message };
    }
  };
}

const tools = [
  {
    name: 'LotteryAnalyze',
    execute: guard((params) => analyzeSsq(params)),
    prompt() {
      return '精确计算双色球各奖级组合数、概率、总中奖概率和期望收益。奖金单位为元，未提供时使用明确标注的假设值。不预测开奖，不构成购彩建议。';
    },
  },
  {
    name: 'LotteryOptimize',
    execute: guard((params) => optimizePortfolio(params)),
    prompt() {
      return '在固定注数预算下，用贪心集合覆盖优化指定目标事件的不同开奖结果覆盖，减少重复覆盖。只改善声明目标事件的组合概率，不改变单注概率或头奖概率，不保证全局最优。';
    },
  },
  {
    name: 'LotterySimulate',
    execute: guard((params) => simulatePortfolio(params)),
    prompt() {
      return '用固定种子的蒙特卡洛模拟对照随机组合与优化组合的目标命中率、置信区间和投入产出。模拟是有限样本观察，不是证明，也不构成购彩建议。';
    },
  },
];

module.exports = {
  tools,
  disclaimer: SSQ_RULES.disclaimer,
};
