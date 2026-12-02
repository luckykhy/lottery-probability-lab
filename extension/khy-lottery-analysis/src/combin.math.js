'use strict';

function gcd(a, b) {
  let x = a < 0n ? -a : a;
  let y = b < 0n ? -b : b;
  while (y !== 0n) {
    [x, y] = [y, x % y];
  }
  return x;
}

function choose(n, k) {
  if (!Number.isInteger(n) || n < 0) {
    throw new TypeError('n must be a non-negative integer');
  }
  if (!Number.isInteger(k) || k < 0 || k > n) return 0n;
  const m = Math.min(k, n - k);
  let result = 1n;
  for (let i = 1; i <= m; i += 1) {
    result = (result * BigInt(n - m + i)) / BigInt(i);
  }
  return result;
}

function rational(numerator, denominator = 1n) {
  let n = BigInt(numerator);
  const d = BigInt(denominator);
  if (d === 0n) throw new RangeError('denominator must not be zero');
  if (d < 0n) {
    n = -n;
    return rational(n, -d);
  }
  if (n === 0n) return { numerator: 0n, denominator: 1n };
  const divisor = gcd(n, d);
  return { numerator: n / divisor, denominator: d / divisor };
}

function addRational(a, b) {
  return rational(a.numerator * b.denominator + b.numerator * a.denominator, a.denominator * b.denominator);
}

function subtractRational(a, b) {
  return rational(a.numerator * b.denominator - b.numerator * a.denominator, a.denominator * b.denominator);
}

function multiplyRational(a, b) {
  return rational(a.numerator * b.numerator, a.denominator * b.denominator);
}

function divideRational(a, b) {
  if (b.numerator === 0n) throw new RangeError('divisor must not be zero');
  return rational(a.numerator * b.denominator, a.denominator * b.numerator);
}

function rationalToNumber(value) {
  return Number(value.numerator) / Number(value.denominator);
}

function rationalToString(value) {
  return `${value.numerator}/${value.denominator}`;
}

function rankCombination(combination) {
  if (!Array.isArray(combination)) {
    throw new TypeError('combination must be an array');
  }
  if (combination.length === 0) return 0;
  let rank = 0;
  for (let i = 0; i < combination.length; i += 1) {
    rank += Number(choose(combination[i], i + 1));
  }
  return rank;
}

function* combinations(values, k) {
  if (!Number.isInteger(k) || k < 0 || k > values.length) {
    throw new RangeError('k must be between 0 and values.length');
  }
  const current = [];
  function* visit(start, remaining) {
    if (remaining === 0) {
      yield current.slice();
      return;
    }
    for (let i = start; i <= values.length - remaining; i += 1) {
      current.push(values[i]);
      yield* visit(i + 1, remaining - 1);
      current.pop();
    }
  }
  yield* visit(0, k);
}

module.exports = {
  addRational,
  choose,
  combinations,
  divideRational,
  gcd,
  multiplyRational,
  rankCombination,
  rational,
  rationalToNumber,
  rationalToString,
  subtractRational,
};
