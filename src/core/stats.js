/**
 * core/stats.js
 * Modulo unico di statistiche descrittive condiviso da tutta la libreria RasterTools JS.
 * Unifica le funzioni prima duplicate in MathUtils, StatisticsMath, FocalStatistics e ZonalStatistics.
 */

export function sum(arr) {
  let s = 0;
  for (let i = 0; i < arr.length; i++) s += arr[i];
  return s;
}

export function mean(arr) {
  return arr.length === 0 ? NaN : sum(arr) / arr.length;
}

export function minMax(arr) {
  let min = Infinity;
  let max = -Infinity;
  for (let i = 0; i < arr.length; i++) {
    const v = arr[i];
    if (v < min) min = v;
    if (v > max) max = v;
  }
  return { min, max, range: arr.length > 0 ? max - min : NaN };
}

export function median(arr) {
  const n = arr.length;
  if (n === 0) return NaN;
  const s = Array.from(arr).sort((a, b) => a - b);
  const mid = n >> 1;
  return n % 2 === 1 ? s[mid] : 0.5 * (s[mid - 1] + s[mid]);
}

export function mode(arr) {
  if (arr.length === 0) return NaN;
  const freq = new Map();
  let bestVal = arr[0];
  let bestCnt = 0;
  for (let i = 0; i < arr.length; i++) {
    const v = arr[i];
    const c = (freq.get(v) ?? 0) + 1;
    freq.set(v, c);
    if (c > bestCnt) {
      bestCnt = c;
      bestVal = v;
    }
  }
  return bestVal;
}

export function minority(arr) {
  if (arr.length === 0) return NaN;
  const freq = new Map();
  for (let i = 0; i < arr.length; i++) {
    const v = arr[i];
    freq.set(v, (freq.get(v) ?? 0) + 1);
  }
  let bestVal = arr[0];
  let bestCnt = Infinity;
  for (const [val, cnt] of freq.entries()) {
    if (cnt < bestCnt) {
      bestCnt = cnt;
      bestVal = val;
    }
  }
  return bestVal;
}

export function variety(arr) {
  return new Set(arr).size;
}

export function variance(arr, sample = false) {
  const n = arr.length;
  if (n === 0 || (sample && n < 2)) return NaN;
  const m = mean(arr);
  let s = 0;
  for (let i = 0; i < n; i++) {
    const d = arr[i] - m;
    s += d * d;
  }
  return s / (sample ? n - 1 : n);
}

export function stdDev(arr, sample = false) {
  return Math.sqrt(variance(arr, sample));
}

export function covariance(a, b, sample = false) {
  const n = Math.min(a.length, b.length);
  if (n === 0 || (sample && n < 2)) return NaN;
  const ma = mean(a);
  const mb = mean(b);
  let s = 0;
  for (let i = 0; i < n; i++) s += (a[i] - ma) * (b[i] - mb);
  return s / (sample ? n - 1 : n);
}

export function percentile(arr, p) {
  if (arr.length === 0) return NaN;
  const s = Array.from(arr).sort((a, b) => a - b);
  const idx = (Math.max(0, Math.min(100, p)) / 100) * (s.length - 1);
  const lo = Math.floor(idx);
  const hi = Math.ceil(idx);
  return lo === hi ? s[lo] : s[lo] + (s[hi] - s[lo]) * (idx - lo);
}

export function iqr(arr) {
  if (arr.length === 0) return NaN;
  return percentile(arr, 75) - percentile(arr, 25);
}

export function skewness(arr) {
  const n = arr.length;
  if (n < 3) return NaN;
  const m = mean(arr);
  const sd = stdDev(arr, false);
  if (sd < 1e-12) return 0;
  let s = 0;
  for (let i = 0; i < n; i++) s += Math.pow((arr[i] - m) / sd, 3);
  return s / n;
}

export function kurtosis(arr) {
  const n = arr.length;
  if (n < 4) return NaN;
  const m = mean(arr);
  const sd = stdDev(arr, false);
  if (sd < 1e-12) return 0;
  let s = 0;
  for (let i = 0; i < n; i++) s += Math.pow((arr[i] - m) / sd, 4);
  return s / n - 3;
}

/**
 * Calcola un riepilogo completo di statistiche descrittive su un array numerico.
 * @param {number[]|Float32Array|Float64Array} values
 */
export function summarize(values) {
  const n = values.length;
  if (n === 0) {
    return {
      count: 0,
      sum: 0,
      min: null,
      max: null,
      range: null,
      mean: null,
      median: null,
      variance: null,
      stdDev: null,
    };
  }
  const { min, max, range } = minMax(values);
  const v = variance(values, false);
  return {
    count: n,
    sum: sum(values),
    min,
    max,
    range,
    mean: mean(values),
    median: median(values),
    variance: v,
    stdDev: Math.sqrt(v),
  };
}

/**
 * Calcola una singola statistica per nome (usato da FocalStatisticsAlgorithm e strumenti affini).
 */
export function computeStatistic(values, stat) {
  switch (stat) {
    case 'sum': return sum(values);
    case 'min': return minMax(values).min;
    case 'max': return minMax(values).max;
    case 'range': return minMax(values).range;
    case 'median': return median(values);
    case 'iqr': return iqr(values);
    case 'variety': return variety(values);
    case 'majority': return mode(values);
    case 'minority': return minority(values);
    case 'variance': return variance(values, false);
    case 'stdDev': return stdDev(values, false);
    case 'skewness': return values.length < 3 ? 0 : skewness(values);
    case 'kurtosis': return values.length < 4 ? 0 : kurtosis(values);
    case 'mean':
    default: return mean(values);
  }
}

export default {
  sum,
  mean,
  minMax,
  median,
  mode,
  minority,
  variety,
  variance,
  stdDev,
  covariance,
  percentile,
  iqr,
  skewness,
  kurtosis,
  summarize,
  computeStatistic,
};
