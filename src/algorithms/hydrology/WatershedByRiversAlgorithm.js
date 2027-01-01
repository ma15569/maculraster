/**
 * WatershedByRiversAlgorithm.js
 * Porting di org.openjump.core.rasterimage.algorithms.hydrology.WatershedByRiversAlgorithm
 * Refactor A/B: usa `computeDownslopeDirs` e `traverseUpstream` da `hydroCore.js`.
 */
import { RasterGrid } from '../../core/RasterGrid.js';
import { DIR_DX, DIR_DY, DIR_OPPOSITE } from '../../model/RasterLayer.js';
import { computeDownslopeDirs, traverseUpstream } from './hydroCore.js';

/**
 * @param {RasterGrid} dem
 * @param {RasterGrid} streamGrid Reticolo binario (> 0 = canale)
 * @param {object} [options]
 * @param {number} [options.minBasinCells=10]
 * @param {Int8Array|null} [options.flowDirs=null]
 * @returns {{subbasins: RasterGrid, count: number}}
 */
export function watershedsByRivers(dem, streamGrid, { minBasinCells = 10, flowDirs = null } = {}) {
  const dirs = computeDownslopeDirs(dem, { existingDirs: flowDirs });
  const w = dem.width;
  const h = dem.height;
  const labels = RasterGrid.like(dem, { name: `${dem.name}_subbasins`, fillValue: 0 });
  const visited = new Uint8Array(w * h);
  let nextId = 0;
  const seeds = [];

  for (let r = 0; r < h; r++) {
    for (let c = 0; c < w; c++) {
      const idx = r * w + c;
      if (dem.isNoData(dem.data[idx])) {
        labels.data[idx] = dem.noData;
        continue;
      }
      const sv = streamGrid.data[idx];
      if (!streamGrid.isNoData(sv) && sv > 0) {
        const d = dirs[idx];
        const ncOut = d >= 0 ? c + DIR_DX[d] : -1;
        const nrOut = d >= 0 ? r + DIR_DY[d] : -1;
        const endsHere = d < 0 || !dem.isInGrid(ncOut, nrOut) || streamGrid.data[nrOut * w + ncOut] <= 0;

        let inStreams = 0;
        for (let k = 0; k < 8; k++) {
          const nc = c + DIR_DX[k];
          const nr = r + DIR_DY[k];
          if (!dem.isInGrid(nc, nr)) continue;
          const nIdx = nr * w + nc;
          if (streamGrid.data[nIdx] > 0 && dirs[nIdx] === DIR_OPPOSITE[k]) inStreams++;
        }

        if (endsHere || inStreams >= 2) {
          labels.data[idx] = ++nextId;
          seeds.push(idx);
        }
      }
    }
  }

  const sizes = new Map();
  for (const s of seeds) {
    const id = labels.data[s];
    let count = 1;
    traverseUpstream(dem, dirs, [s], (_parent, child) => {
      if (labels.data[child] !== 0) return false;
      labels.data[child] = id;
      count++;
    }, visited);
    sizes.set(id, count);
  }

  let kept = 0;
  for (const cnt of sizes.values()) if (cnt >= minBasinCells) kept++;
  return { subbasins: labels, count: kept || nextId };
}

export default { watershedsByRivers };
