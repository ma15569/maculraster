/**
 * IDWInterpolationAlgorithm.js
 * Porting di org.openjump.core.rasterimage.algorithms.rastercreation.interpolation.IDWInterpolationAlgorithm
 * Interpolazione Inverse Distance Weighting con accelerazione KdTree.
 */
import { RasterGrid } from '../../../core/RasterGrid.js';
import { createSqrEuclidTree } from '../../../structures/KdTree.js';

/**
 * @param {Array<{x:number,y:number,z:number}>} points
 * @param {{minX:number,minY:number,maxX:number,maxY:number}} envelope
 * @param {object} [options]
 * @param {number} [options.cellSize=10]
 * @param {number} [options.power=2]
 * @param {number} [options.maxNeighbors=12]
 * @param {number} [options.radius=Infinity]
 * @param {number} [options.smoothing=0]
 * @returns {RasterGrid}
 */
export function interpolateIDW(points, envelope, {
  cellSize = 10,
  power = 2,
  maxNeighbors = 12,
  radius = Infinity,
  smoothing = 0,
} = {}) {
  const out = RasterGrid.fromEnvelope(envelope, cellSize, {
    noData: -9999,
    name: 'idw_interp',
  });
  const width = out.width;
  const height = out.height;

  const tree = createSqrEuclidTree(2);
  for (const p of points) tree.addPoint([p.x, p.y], p.z);
  tree.build();

  const useRadius = Number.isFinite(radius);
  for (let r = 0; r < height; r++) {
    const wy = out.envelope.maxY - (r + 0.5) * cellSize;
    for (let c = 0; c < width; c++) {
      const wx = out.envelope.minX + (c + 0.5) * cellSize;
      const neighbors = useRadius
        ? tree.neighborsWithinRange([wx, wy], radius).sort((a, b) => a.distance - b.distance).slice(0, maxNeighbors)
        : tree.nearestNeighbor([wx, wy], maxNeighbors).map((n) => ({ ...n, distance: Math.sqrt(n.distance) }));

      if (neighbors.length === 0) continue;
      let num = 0, den = 0;
      let exact = null;
      for (const n of neighbors) {
        const d = Math.sqrt(n.distance * n.distance + smoothing * smoothing);
        if (d < 1e-12) { exact = n.value; break; }
        const w = 1 / Math.pow(d, power);
        num += w * n.value;
        den += w;
      }
      out.data[r * width + c] = exact !== null ? exact : (den > 0 ? num / den : out.noData);
    }
  }
  return out;
}

export default { interpolateIDW };
