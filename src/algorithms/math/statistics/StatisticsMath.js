/**
 * StatisticsMath.js
 * Porting di org.openjump.core.rasterimage.algorithms.math.statistics.StatisticsMath
 * Re-export unificato dal modulo condiviso `core/stats.js` (zero duplicazioni).
 */
export {
  mean,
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
  sum,
  minMax,
  summarize,
  computeStatistic,
} from '../../../core/stats.js';

export { default } from '../../../core/stats.js';
