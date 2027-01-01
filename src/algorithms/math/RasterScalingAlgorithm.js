/**
 * RasterScalingAlgorithm.js
 * Porting di org.openjump.core.rasterimage.algorithms.math.RasterScalingAlgorithm
 * Metodi: standardize (Z-score), normalize (min-max), maxAbsolute, log, robust, boxCox, yeoJohnson.
 */
import { RasterGrid } from '../../core/RasterGrid.js';
import { rasterToArray } from '../../utils/RasterUtils.js';

/**
 * @param {RasterGrid} grid
 * @param {'standardize'|'normalize'|'maxAbsolute'|'log'|'robust'|'boxCox'|'yeoJohnson'} method
 * @param {object} [options]
 * @param {number} [options.newMin=0]
 * @param {number} [options.newMax=1]
 * @param {number} [options.lambda=0.5]
 * @param {number} [options.band=0]
 * @returns {RasterGrid}
 */
export function scaleRaster(grid, method = 'normalize', { newMin = 0, newMax = 1, lambda = 0.5, band = 0 } = {}) {
  const src = grid.getBand(band);
  const out = RasterGrid.like(grid, { name: `${grid.name}_${method}` });
  const dst = out.data;
  const stats = grid.computeStats(band);

  let median = 0, iqr = 1;
  if (method === 'robust') {
    const sorted = rasterToArray(grid, band).sort((a, b) => a - b);
    const n = sorted.length;
    if (n > 0) {
      median = sorted[n >> 1];
      const q1 = sorted[Math.floor((n - 1) * 0.25)];
      const q3 = sorted[Math.floor((n - 1) * 0.75)];
      iqr = q3 - q1 || 1;
    }
  }

  const range = stats.max - stats.min || 1;
  const absMax = Math.max(Math.abs(stats.min), Math.abs(stats.max)) || 1;
  const sd = stats.stdDev || 1;

  for (let i = 0; i < src.length; i++) {
    const v = src[i];
    if (grid.isNoData(v)) { dst[i] = grid.noData; continue; }

    let res;
    switch (method) {
      case 'standardize':
        res = (v - stats.mean) / sd;
        break;
      case 'normalize':
        res = newMin + ((v - stats.min) / range) * (newMax - newMin);
        break;
      case 'maxAbsolute':
        res = v / absMax;
        break;
      case 'log':
        res = v <= 0 ? NaN : Math.log(v);
        break;
      case 'robust':
        res = (v - median) / iqr;
        break;
      case 'boxCox':
        if (v <= 0) res = NaN;
        else res = Math.abs(lambda) < 1e-8 ? Math.log(v) : (Math.pow(v, lambda) - 1) / lambda;
        break;
      case 'yeoJohnson':
        if (v >= 0) {
          res = Math.abs(lambda) < 1e-8 ? Math.log1p(v) : (Math.pow(v + 1, lambda) - 1) / lambda;
        } else {
          const ml = 2 - lambda;
          res = Math.abs(ml) < 1e-8 ? -Math.log1p(-v) : -((Math.pow(-v + 1, ml) - 1) / ml);
        }
        break;
      default:
        throw new Error(`Metodo di scaling non supportato: ${method}`);
    }
    dst[i] = Number.isFinite(res) ? res : grid.noData;
  }
  return out;
}

export default { scaleRaster };
