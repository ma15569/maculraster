/**
 * DelaunayTriangulationAlgorithm.js
 * Porting di org.openjump.core.rasterimage.algorithms.rastercreation.interpolation.DelaunayTriangulationAlgorithm
 * Rasterizza una triangolazione TIN con interpolazione lineare (baricentrica), min, max, media o NN.
 */
import { RasterGrid } from '../../../core/RasterGrid.js';
import { triangulateDelaunay, barycentricCoords } from './DelaunayTriangulationUtils.js';

/**
 * @param {Array<{x:number,y:number,z:number}>} points
 * @param {{minX:number,minY:number,maxX:number,maxY:number}} envelope
 * @param {object} [options]
 * @param {number} [options.cellSize=10]
 * @param {'linear'|'nearest'|'min'|'max'|'mean'} [options.method='linear']
 * @returns {RasterGrid}
 */
export function interpolateDelaunay(points, envelope, { cellSize = 10, method = 'linear' } = {}) {
  const out = RasterGrid.fromEnvelope(envelope, cellSize, {
    noData: -9999,
    name: `tin_${method}`,
  });
  const width = out.width;
  const height = out.height;

  const tris = triangulateDelaunay(points);
  const env = out.envelope;

  for (const t of tris) {
    const a = points[t.a];
    const b = points[t.b];
    const c = points[t.c];

    const minCol = Math.max(0, Math.floor((Math.min(a.x, b.x, c.x) - env.minX) / cellSize));
    const maxCol = Math.min(width - 1, Math.ceil((Math.max(a.x, b.x, c.x) - env.minX) / cellSize));
    const minRow = Math.max(0, Math.floor((env.maxY - Math.max(a.y, b.y, c.y)) / cellSize));
    const maxRow = Math.min(height - 1, Math.ceil((env.maxY - Math.min(a.y, b.y, c.y)) / cellSize));

    for (let r = minRow; r <= maxRow; r++) {
      const wy = env.maxY - (r + 0.5) * cellSize;
      for (let col = minCol; col <= maxCol; col++) {
        const wx = env.minX + (col + 0.5) * cellSize;
        const bc = barycentricCoords(wx, wy, a, b, c);
        if (!bc || bc.u < -1e-6 || bc.v < -1e-6 || bc.w < -1e-6) continue;

        let z;
        switch (method) {
          case 'min': z = Math.min(a.z, b.z, c.z); break;
          case 'max': z = Math.max(a.z, b.z, c.z); break;
          case 'mean': z = (a.z + b.z + c.z) / 3; break;
          case 'nearest': {
            const da = (wx - a.x) ** 2 + (wy - a.y) ** 2;
            const db = (wx - b.x) ** 2 + (wy - b.y) ** 2;
            const dc = (wx - c.x) ** 2 + (wy - c.y) ** 2;
            z = da <= db && da <= dc ? a.z : db <= dc ? b.z : c.z;
            break;
          }
          case 'linear':
          default:
            z = bc.u * a.z + bc.v * b.z + bc.w * c.z;
            break;
        }
        out.data[r * width + col] = z;
      }
    }
  }
  return out;
}

export default { interpolateDelaunay };
