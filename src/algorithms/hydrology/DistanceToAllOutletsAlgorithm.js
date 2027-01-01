/**
 * DistanceToAllOutletsAlgorithm.js
 * Porting di org.openjump.core.rasterimage.algorithms.hydrology.DistanceToAllOutletsAlgorithm
 * Refactor A/B: unifica `computeFlowDistance(dem, outlets, options)` usato sia per singolo
 * outlet che per tutti gli outlet, delegando il BFS a `hydroCore.traverseUpstream`.
 */
import { RasterGrid } from '../../core/RasterGrid.js';
import { WorldGridConverter } from '../../converter/WorldGridConverter.js';
import { computeDownslopeDirs, traverseUpstream } from './hydroCore.js';

/**
 * Calcola la distanza idrografica a monte verso uno o più outlet (se `outlets` è null usa tutti gli outlet/sink).
 * @param {RasterGrid} dem
 * @param {Array<{x:number,y:number}>|null} [outlets=null]
 * @param {object} [options]
 * @param {Int8Array|null} [options.flowDirs=null]
 * @returns {RasterGrid}
 */
export function computeFlowDistance(dem, outlets = null, { flowDirs = null } = {}) {
  const dirs = computeDownslopeDirs(dem, { existingDirs: flowDirs });
  const w = dem.width;
  const out = RasterGrid.like(dem, {
    name: outlets ? `${dem.name}_dist_outlet` : `${dem.name}_dist_all_outlets`,
  });

  const seeds = [];
  if (outlets && outlets.length > 0) {
    const conv = new WorldGridConverter(dem);
    for (const pt of outlets) {
      const { col, row } = conv.getGridCoordsFromWorldCoords(pt.x, pt.y);
      if (dem.isInGrid(col, row) && !dem.isNoData(dem.getValue(col, row))) {
        const idx = row * w + col;
        out.data[idx] = 0;
        seeds.push(idx);
      }
    }
  } else {
    for (let i = 0; i < w * dem.height; i++) {
      if (!dem.isNoData(dem.data[i]) && dirs[i] < 0) {
        out.data[i] = 0;
        seeds.push(i);
      }
    }
  }

  traverseUpstream(dem, dirs, seeds, (parent, child, _dir, stepDist) => {
    out.data[child] = out.data[parent] + stepDist;
  });

  return out;
}

/**
 * @param {RasterGrid} dem
 * @param {object} [options]
 * @returns {RasterGrid} Distanza idrografica in unità planimetriche CRS
 */
export function distanceToAllOutlets(dem, options = {}) {
  return computeFlowDistance(dem, null, options);
}

export default { computeFlowDistance, distanceToAllOutlets };
