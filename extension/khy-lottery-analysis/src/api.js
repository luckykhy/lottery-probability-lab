'use strict';

const { analyzeSsq, DEFAULT_PRIZES_YUAN } = require('./analyze');
const { optimizePortfolio } = require('./optimize');
const { simulatePortfolio } = require('./simulate');
const { SSQ_RULES } = require('./ssq.rules');

module.exports = {
  analyzeSsq,
  DEFAULT_PRIZES_YUAN,
  optimizePortfolio,
  simulatePortfolio,
  SSQ_RULES,
};
