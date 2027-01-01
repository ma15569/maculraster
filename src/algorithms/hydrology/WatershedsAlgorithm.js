/**
 * WatershedsAlgorithm.js
 * Porting di org.openjump.core.rasterimage.algorithms.hydrology.WatershedsAlgorithm
 * Refactor A/B: usa `computeDownslopeDirs` e `traverseUpstream` da `hydroCore.js`.
 */
import { RasterGrid } from '../../core/RasterGrid.js';
import { computeDownslopeDirs, traverseUpstream } from './hydroCore.js';

/**
 * @param {RasterGrid} dem DEM idrologicamente corretto
 * @param {object} [options]
 * @param {Int8Array|null} [options.flowDirs=null] Mappa direzioni precalcolata (opzionale)
 * @returns {{watersheds: RasterGrid, basinCount: number}}
 */
export function computeWatersheds(dem, { flowDirs = null } = {}) {
  const w = dem.width;
  const h = dem.height;
  const dirs = computeDownslopeDirs(dem, { existingDirs: flowDirs });
  const out = RasterGrid.like(dem, { name: `${dem.name}_watersheds`, fillValue: 0 });
  const visited = new Uint8Array(w * h);
  let basinId = 0;

  for (let i = 0; i < w * h; i++) {
    if (dem.isNoData(dem.data[i])) {
      out.data[i] = dem.noData;
      continue;
    }
    if (dirs[i] < 0) {
      basinId++;
      out.data[i] = basinId;
      traverseUpstream(dem, dirs, [i], (_parent, child) => {
        out.data[child] = basinId;
      }, visited);
    }
  }
  return { watersheds: out, basinCount: basinId };
}

export default { computeWatersheds };
