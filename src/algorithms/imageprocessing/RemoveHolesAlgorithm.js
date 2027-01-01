/**
 * RemoveHolesAlgorithm.js
 * Porting di org.openjump.core.rasterimage.algorithms.imageprocessing.RemoveHolesAlgorithm
 * Riempie le celle NoData interne (buchi) tramite media iterativa dai vicini o interpolazione IDW locale.
 */
import { RasterGrid } from '../../core/RasterGrid.js';

/**
 * @param {RasterGrid} grid
 * @param {object} [options]
 * @param {number} [options.maxIterations=50]
 * @param {'iterative'|'idw'} [options.method='iterative']
 * @param {number} [options.searchRadius=5]
 * @param {number} [options.band=0]
 * @returns {RasterGrid}
 */
export function removeHoles(grid, { maxIterations = 50, method = 'iterative', searchRadius = 5, band = 0 } = {}) {
  const w = grid.width;
  const h = grid.height;
  const out = grid.clone();
  const data = out.getBand(band);

  if (method === 'idw') {
    const src = grid.getBand(band);
    for (let r = 0; r < h; r++) {
      for (let c = 0; c < w; c++) {
        if (!grid.isNoData(src[r * w + c])) continue;
        let num = 0, den = 0;
        for (let dy = -searchRadius; dy <= searchRadius; dy++) {
          const rr = r + dy;
          if (rr < 0 || rr >= h) continue;
          for (let dx = -searchRadius; dx <= searchRadius; dx++) {
            const cc = c + dx;
            if (cc < 0 || cc >= w) continue;
            const d2 = dx * dx + dy * dy;
            if (d2 === 0 || d2 > searchRadius * searchRadius) continue;
            const v = src[rr * w + cc];
            if (!grid.isNoData(v)) {
              const wt = 1 / d2;
              num += wt * v;
              den += wt;
            }
          }
        }
        if (den > 0) data[r * w + c] = num / den;
      }
    }
    out.name = `${grid.name}_noholes`;
    return out;
  }

  // Metodo iterativo 8-vicini con doppio buffer
  const next = data.slice();
  for (let iter = 0; iter < maxIterations; iter++) {
    let filled = 0;
    for (let r = 0; r < h; r++) {
      for (let c = 0; c < w; c++) {
        const idx = r * w + c;
        if (!out.isNoData(data[idx])) {
          next[idx] = data[idx];
          continue;
        }
        let sum = 0, wSum = 0;
        for (let dy = -1; dy <= 1; dy++) {
          const rr = r + dy;
          if (rr < 0 || rr >= h) continue;
          for (let dx = -1; dx <= 1; dx++) {
            if (dx === 0 && dy === 0) continue;
            const cc = c + dx;
            if (cc < 0 || cc >= w) continue;
            const v = data[rr * w + cc];
            if (!out.isNoData(v)) {
              const wt = (dx === 0 || dy === 0) ? 1 : 0.70710678;
              sum += wt * v;
              wSum += wt;
            }
          }
        }
        if (wSum > 0) {
          next[idx] = sum / wSum;
          filled++;
        }
      }
    }
    data.set(next);
    if (filled === 0) break;
  }
  out.name = `${grid.name}_noholes`;
  return out;
}

export default { removeHoles };
