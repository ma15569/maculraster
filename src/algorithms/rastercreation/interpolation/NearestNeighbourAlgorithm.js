/**
 * NearestNeighbourAlgorithm.js
 * Porting di org.openjump.core.rasterimage.algorithms.rastercreation.interpolation.NearestNeighbourAlgorithm
 * Interpolazione Nearest Neighbor (Voronoi discreto) accelerata da KdTree.
 */
import { RasterGrid } from '../../../core/RasterGrid.js';
import { createSqrEuclidTree } from '../../../structures/KdTree.js';

/**
 * @param {Array<{x:number,y:number,z:number}>} points
 * @param {{minX:number,minY:number,maxX:number,maxY:number}} envelope
 * @param {object} [options]
 * @param {number} [options.cellSize=10]
 * @param {number} [options.maxDistance=Infinity]
 * @returns {RasterGrid}
 */
export function interpolateNearestNeighbour(points, envelope, { cellSize = 10, maxDistance = Infinity } = {}) {
  const out = RasterGrid.fromEnvelope(envelope, cellSize, {
    noData: -9999,
    name: 'nn_interp',
  });
  const width = out.width;
  const height = out.height;

  const tree = createSqrEuclidTree(2);
  for (const p of points) tree.addPoint([p.x, p.y], p.z);
  tree.build();

  const maxD2 = Number.isFinite(maxDistance) ? maxDistance * maxDistance : Infinity;
  for (let r = 0; r < height; r++) {
    const wy = out.envelope.maxY - (r + 0.5) * cellSize;
    for (let c = 0; c < width; c++) {
      const wx = out.envelope.minX + (c + 0.5) * cellSize;
      const nn = tree.nearestNeighbor([wx, wy], 1)[0];
      if (nn && nn.distance <= maxD2) {
        out.data[r * width + c] = nn.value;
      }
    }
  }
  return out;
}

export default { interpolateNearestNeighbour };
