/**
 * SmoothAlgorithm.js
 * Porting di org.openjump.core.rasterimage.algorithms.imageprocessing.SmoothAlgorithm
 * Filtri di smoothing: Gaussiano separabile, media mobile e piano ai minimi quadrati.
 */
import { RasterGrid } from '../../core/RasterGrid.js';
import { gaussianBlur2D } from './GaussianBlur.js';

/**
 * Applica smoothing gaussiano a un RasterGrid.
 * @param {RasterGrid} grid
 * @param {object} [options]
 * @param {number} [options.sigma=1.5]
 * @param {number} [options.band=0]
 * @returns {RasterGrid}
 */
export function gaussianSmooth(grid, { sigma = 1.5, band = 0 } = {}) {
  const blurred = gaussianBlur2D(grid.getBand(band), grid.width, grid.height, sigma, sigma, grid.noData);
  return RasterGrid.like(grid, { data: blurred, name: `${grid.name}_gauss` });
}

/**
 * Smoothing tramite piano ai minimi quadrati su finestra quadrata (2*radius+1) x (2*radius+1).
 * @param {RasterGrid} grid
 * @param {object} [options]
 * @param {number} [options.radius=1]
 * @param {number} [options.band=0]
 * @returns {RasterGrid}
 */
export function leastSquaresSmooth(grid, { radius = 1, band = 0 } = {}) {
  const out = RasterGrid.like(grid, { name: `${grid.name}_ls_smooth` });
  const w = grid.width;
  const h = grid.height;
  const src = grid.getBand(band);
  const dst = out.data;

  for (let r = 0; r < h; r++) {
    for (let c = 0; c < w; c++) {
      const center = src[r * w + c];
      if (grid.isNoData(center)) {
        dst[r * w + c] = grid.noData;
        continue;
      }
      let n = 0, sx = 0, sy = 0, sxx = 0, syy = 0, sxy = 0, sz = 0, sxz = 0, syz = 0;
      for (let dy = -radius; dy <= radius; dy++) {
        const rr = r + dy;
        if (rr < 0 || rr >= h) continue;
        for (let dx = -radius; dx <= radius; dx++) {
          const cc = c + dx;
          if (cc < 0 || cc >= w) continue;
          const z = src[rr * w + cc];
          if (grid.isNoData(z)) continue;
          n++;
          sx += dx; sy += dy;
          sxx += dx * dx; syy += dy * dy; sxy += dx * dy;
          sz += z; sxz += dx * z; syz += dy * z;
        }
      }
      if (n < 3) {
        dst[r * w + c] = center;
        continue;
      }
      // Il valore al centro del piano fittato z = a + bx + cy è semplicemente `a`.
      const det =
        n * (sxx * syy - sxy * sxy) -
        sx * (sx * syy - sxy * sy) +
        sy * (sx * sxy - sxx * sy);
      if (Math.abs(det) < 1e-12) {
        dst[r * w + c] = sz / n;
      } else {
        const numA =
          sz * (sxx * syy - sxy * sxy) -
          sx * (sxz * syy - sxy * syz) +
          sy * (sxz * sxy - sxx * syz);
        dst[r * w + c] = numA / det;
      }
    }
  }
  return out;
}

/**
 * Filtro a media mobile su finestra (2*radius+1) x (2*radius+1).
 */
export function meanSmooth(grid, { radius = 1, band = 0 } = {}) {
  const out = RasterGrid.like(grid, { name: `${grid.name}_mean_smooth` });
  const w = grid.width;
  const h = grid.height;
  const src = grid.getBand(band);
  for (let r = 0; r < h; r++) {
    for (let c = 0; c < w; c++) {
      if (grid.isNoData(src[r * w + c])) continue;
      let sum = 0, cnt = 0;
      for (let dy = -radius; dy <= radius; dy++) {
        const rr = r + dy;
        if (rr < 0 || rr >= h) continue;
        for (let dx = -radius; dx <= radius; dx++) {
          const cc = c + dx;
          if (cc < 0 || cc >= w) continue;
          const v = src[rr * w + cc];
          if (!grid.isNoData(v)) { sum += v; cnt++; }
        }
      }
      out.data[r * w + c] = cnt > 0 ? sum / cnt : grid.noData;
    }
  }
  return out;
}

export default { gaussianSmooth, leastSquaresSmooth, meanSmooth };
