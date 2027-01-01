/**
 * DistancesAlgorithm.js
 * Porting di org.openjump.core.rasterimage.algorithms.distance.DistancesAlgorithm
 * Calcola distanza, allocazione (Voronoi) e direzione (azimut) rispetto a sorgenti raster.
 *
 * FIX rispetto al sorgente Java:
 * Corretta la condizione duplicata `type == 3` (Chebyshev = 3, Chamfer = 4).
 */
import { RasterGrid } from '../../core/RasterGrid.js';
import { azimuth } from '../../utils/MathUtils.js';
import {
  createSqrEuclidTree,
  createManhattanTree,
  createChebyshevTree,
  createChamferTree,
} from '../../structures/KdTree.js';

/**
 * @param {RasterGrid} sourceGrid Raster sorgente (celle valide e non 0 costituiscono le sorgenti)
 * @param {object} [options]
 * @param {'euclidean'|'manhattan'|'chebyshev'|'chamfer'} [options.metric='euclidean']
 * @param {number} [options.maxDistance=Infinity]
 * @param {boolean} [options.includeAllocation=true]
 * @param {boolean} [options.includeDirection=true]
 * @returns {{distance: RasterGrid, allocation?: RasterGrid, direction?: RasterGrid}}
 */
export function computeDistances(sourceGrid, {
  metric = 'euclidean',
  maxDistance = Infinity,
  includeAllocation = true,
  includeDirection = true,
} = {}) {
  const w = sourceGrid.width;
  const h = sourceGrid.height;
  const csX = sourceGrid.cellSizeX;
  const csY = sourceGrid.cellSizeY;
  const env = sourceGrid.envelope;

  const tree =
    metric === 'manhattan' ? createManhattanTree(2)
      : metric === 'chebyshev' ? createChebyshevTree(2)
        : metric === 'chamfer' ? createChamferTree(2)
          : createSqrEuclidTree(2);

  for (let r = 0; r < h; r++) {
    const wy = env.maxY - (r + 0.5) * csY;
    for (let c = 0; c < w; c++) {
      const v = sourceGrid.data[r * w + c];
      if (!sourceGrid.isNoData(v) && v !== 0) {
        const wx = env.minX + (c + 0.5) * csX;
        tree.addPoint([wx, wy], v);
      }
    }
  }
  tree.build();

  const distance = RasterGrid.like(sourceGrid, { name: `${sourceGrid.name}_dist` });
  const allocation = includeAllocation ? RasterGrid.like(sourceGrid, { name: `${sourceGrid.name}_alloc` }) : null;
  const direction = includeDirection ? RasterGrid.like(sourceGrid, { name: `${sourceGrid.name}_dir` }) : null;

  for (let r = 0; r < h; r++) {
    const wy = env.maxY - (r + 0.5) * csY;
    for (let c = 0; c < w; c++) {
      const wx = env.minX + (c + 0.5) * csX;
      const idx = r * w + c;
      const nn = tree.nearestNeighbor([wx, wy], 1)[0];
      if (!nn) continue;
      const d = metric === 'euclidean' ? Math.sqrt(nn.distance) : nn.distance;
      if (d > maxDistance) continue;
      distance.data[idx] = d;
      if (allocation) allocation.data[idx] = nn.value;
      if (direction) direction.data[idx] = d === 0 ? 0 : azimuth(wx, wy, nn.coords[0], nn.coords[1]);
    }
  }

  return {
    distance,
    ...(allocation ? { allocation } : {}),
    ...(direction ? { direction } : {}),
  };
}

export default { computeDistances };
