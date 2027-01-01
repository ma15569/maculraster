/**
 * FindMainStreamsAlgorithm.js
 * Porting di org.openjump.core.rasterimage.algorithms.hydrology.FindMainStreamsAlgorithm
 * Refactor A/B: riutilizza `computeDownslopeDirs` (`Int8Array`) da `hydroCore.js`.
 */
import { RasterGrid } from '../../core/RasterGrid.js';
import { WorldGridConverter } from '../../converter/WorldGridConverter.js';
import { DIR_DX, DIR_DY, DIR_OPPOSITE } from '../../model/RasterLayer.js';
import { computeDownslopeDirs } from './hydroCore.js';

/**
 * @param {RasterGrid} dem
 * @param {RasterGrid} flowAccum
 * @param {{x:number,y:number}} outletPoint Coordinate mondo della sezione di chiusura
 * @param {object} [options]
 * @param {Int8Array|null} [options.flowDirs=null]
 * @returns {{streamGrid: RasterGrid, path: Array<{x:number,y:number,col:number,row:number,accum:number}>}}
 */
export function findMainStream(dem, flowAccum, outletPoint, { flowDirs = null } = {}) {
  const dirs = computeDownslopeDirs(dem, { existingDirs: flowDirs });
  const conv = new WorldGridConverter(dem);
  let { col, row } = conv.getGridCoordsFromWorldCoords(outletPoint.x, outletPoint.y);
  const w = dem.width;
  const out = RasterGrid.like(dem, { name: `${dem.name}_main_stream`, fillValue: 0 });
  const path = [];
  const visited = new Set();

  while (dem.isInGrid(col, row)) {
    const idx = row * w + col;
    if (visited.has(idx)) break;
    visited.add(idx);

    const wPt = conv.getWorldCoordsFromGridCoords(col, row);
    path.push({ x: wPt.x, y: wPt.y, col, row, accum: flowAccum.data[idx] });
    out.data[idx] = 1;

    let bestAcc = -Infinity;
    let bestC = -1;
    let bestR = -1;
    for (let d = 0; d < 8; d++) {
      const nc = col + DIR_DX[d];
      const nr = row + DIR_DY[d];
      if (!dem.isInGrid(nc, nr)) continue;
      const nIdx = nr * w + nc;
      if (dirs[nIdx] === DIR_OPPOSITE[d]) {
        const na = flowAccum.data[nIdx];
        if (!flowAccum.isNoData(na) && na > bestAcc) {
          bestAcc = na;
          bestC = nc;
          bestR = nr;
        }
      }
    }
    if (bestC < 0) break;
    col = bestC;
    row = bestR;
  }

  return { streamGrid: out, path };
}

export default { findMainStream };
