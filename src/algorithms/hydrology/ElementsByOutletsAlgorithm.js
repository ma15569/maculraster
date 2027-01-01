/**
 * ElementsByOutletsAlgorithm.js
 * Porting di org.openjump.core.rasterimage.algorithms.hydrology.ElementsByOutletsAlgorithm
 * Refactor A/B: usa `computeDownslopeDirs` e `traverseUpstream` da `hydroCore.js`.
 */
import { RasterGrid } from '../../core/RasterGrid.js';
import { WorldGridConverter } from '../../converter/WorldGridConverter.js';
import { computeDownslopeDirs, traverseUpstream } from './hydroCore.js';

/**
 * @param {RasterGrid} dem
 * @param {Array<{x:number,y:number,id?:number}>} outlets
 * @param {'watershed'|'dem'} [outputMode='watershed']
 * @param {object} [options]
 * @param {Int8Array|null} [options.flowDirs=null]
 * @returns {RasterGrid}
 */
export function extractByOutlets(dem, outlets, outputMode = 'watershed', { flowDirs = null } = {}) {
  const dirs = computeDownslopeDirs(dem, { existingDirs: flowDirs });
  const conv = new WorldGridConverter(dem);
  const w = dem.width;
  const out = RasterGrid.like(dem, { name: `${dem.name}_by_outlets` });
  const visited = new Uint8Array(w * dem.height);

  outlets.forEach((pt, i) => {
    const id = pt.id ?? i + 1;
    const { col, row } = conv.getGridCoordsFromWorldCoords(pt.x, pt.y);
    if (!dem.isInGrid(col, row) || dem.isNoData(dem.getValue(col, row))) return;
    const startIdx = row * w + col;
    out.data[startIdx] = outputMode === 'dem' ? dem.data[startIdx] : id;

    traverseUpstream(dem, dirs, [startIdx], (_parent, child) => {
      out.data[child] = outputMode === 'dem' ? dem.data[child] : id;
    }, visited);
  });

  return out;
}

export default { extractByOutlets };
