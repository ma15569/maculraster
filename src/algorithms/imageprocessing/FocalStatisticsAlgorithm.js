/**
 * FocalStatisticsAlgorithm.js
 * Porting di org.openjump.core.rasterimage.algorithms.imageprocessing.FocalStatisticsAlgorithm
 * Calcola 14 statistiche locali riutilizzando `core/stats.js`.
 */
import { RasterGrid } from '../../core/RasterGrid.js';
import { computeStatistic } from '../../core/stats.js';

/**
 * @param {RasterGrid} grid
 * @param {object} [options]
 * @param {'mean'|'median'|'min'|'max'|'range'|'sum'|'stdDev'|'variance'|'majority'|'minority'|'variety'|'skewness'|'kurtosis'|'iqr'} [options.statistic='mean']
 * @param {number} [options.radius=1]
 * @param {'square'|'circle'} [options.shape='square']
 * @param {number} [options.band=0]
 * @returns {RasterGrid}
 */
export function focalStatistics(grid, { statistic = 'mean', radius = 1, shape = 'square', band = 0 } = {}) {
  const w = grid.width;
  const h = grid.height;
  const src = grid.getBand(band);
  const out = RasterGrid.like(grid, { name: `${grid.name}_focal_${statistic}` });
  const dst = out.data;

  const offsets = [];
  const r2 = radius * radius;
  for (let dy = -radius; dy <= radius; dy++) {
    for (let dx = -radius; dx <= radius; dx++) {
      if (shape === 'circle' && dx * dx + dy * dy > r2) continue;
      offsets.push([dx, dy]);
    }
  }

  for (let r = 0; r < h; r++) {
    for (let c = 0; c < w; c++) {
      if (grid.isNoData(src[r * w + c])) {
        dst[r * w + c] = grid.noData;
        continue;
      }
      const vals = [];
      for (let k = 0; k < offsets.length; k++) {
        const cc = c + offsets[k][0];
        const rr = r + offsets[k][1];
        if (cc < 0 || cc >= w || rr < 0 || rr >= h) continue;
        const v = src[rr * w + cc];
        if (!grid.isNoData(v)) vals.push(v);
      }
      dst[r * w + c] = vals.length > 0 ? computeStatistic(vals, statistic) : grid.noData;
    }
  }
  return out;
}

export default { focalStatistics };
