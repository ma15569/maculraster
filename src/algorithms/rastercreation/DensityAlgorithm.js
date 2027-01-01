/**
 * DensityAlgorithm.js
 * Porting di org.openjump.core.rasterimage.algorithms.rastercreation.DensityAlgorithm
 * Stima della densità spaziale (Point Density e Kernel Density Estimation con vari kernel).
 */
import { RasterGrid } from '../../core/RasterGrid.js';
import { kernelValue } from '../../utils/MathUtils.js';

/**
 * @param {Array<{x:number,y:number,weight?:number}>} points
 * @param {{minX:number,minY:number,maxX:number,maxY:number}} envelope
 * @param {object} [options]
 * @param {number} [options.cellSize=10]
 * @param {number} [options.radius=50]
 * @param {'kernel'|'point'} [options.mode='kernel']
 * @param {'quartic'|'gaussian'|'epanechnikov'|'triangular'|'uniform'|'triweight'|'cosine'|'silverman'} [options.kernel='quartic']
 * @returns {RasterGrid}
 */
export function computeDensity(points, envelope, {
  cellSize = 10,
  radius = 50,
  mode = 'kernel',
  kernel = 'quartic',
} = {}) {
  const out = RasterGrid.fromEnvelope(envelope, cellSize, {
    noData: -9999,
    fillValue: 0,
    name: `density_${mode}`,
  });
  const width = out.width;
  const height = out.height;

  const area = Math.PI * radius * radius;
  const r2 = radius * radius;

  for (let r = 0; r < height; r++) {
    const cy = out.envelope.maxY - (r + 0.5) * cellSize;
    for (let c = 0; c < width; c++) {
      const cx = out.envelope.minX + (c + 0.5) * cellSize;
      let val = 0;
      for (let i = 0; i < points.length; i++) {
        const p = points[i];
        const dx = cx - p.x;
        const dy = cy - p.y;
        const d2 = dx * dx + dy * dy;
        if (d2 > r2) continue;
        const w = p.weight ?? 1;
        if (mode === 'point') {
          val += w / area;
        } else {
          const u = Math.sqrt(d2) / radius;
          val += (w * kernelValue(u, kernel)) / area;
        }
      }
      out.data[r * width + c] = val;
    }
  }
  return out;
}

export default { computeDensity };
