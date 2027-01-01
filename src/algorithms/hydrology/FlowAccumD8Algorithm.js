/**
 * FlowAccumD8Algorithm.js
 * Porting di org.openjump.core.rasterimage.algorithms.hydrology.FlowAccumD8Algorithm
 * Refactor A/B: riutilizza `computeDownslopeDirs` (`Int8Array`) senza istanziare `RasterLayer`.
 */
import { RasterGrid } from '../../core/RasterGrid.js';
import { DIR_DX, DIR_DY } from '../../model/RasterLayer.js';
import { computeDownslopeDirs } from './hydroCore.js';

/**
 * @param {RasterGrid} dem
 * @param {object} [options]
 * @param {'CEL'|'TCA'|'SCA'} [options.mode='CEL']
 * @param {RasterGrid|null} [options.weightGrid=null]
 * @param {Int8Array|null} [options.flowDirs=null]
 * @returns {RasterGrid}
 */
export function computeFlowAccumD8(dem, { mode = 'CEL', weightGrid = null, flowDirs = null } = {}) {
  const w = dem.width;
  const h = dem.height;
  const total = w * h;
  const downDir = computeDownslopeDirs(dem, { existingDirs: flowDirs });
  const out = RasterGrid.like(dem, { name: `${dem.name}_facc_${mode}`, fillValue: 0 });
  const inDegree = new Int16Array(total);
  const acc = new Float64Array(total);

  for (let i = 0; i < total; i++) {
    if (dem.isNoData(dem.data[i])) {
      out.data[i] = dem.noData;
      continue;
    }
    acc[i] = weightGrid ? Math.max(0, weightGrid.data[i]) : 1.0;
    const d = downDir[i];
    if (d >= 0) {
      const c = i % w;
      const r = (i - c) / w;
      const nc = c + DIR_DX[d];
      const nr = r + DIR_DY[d];
      if (dem.isInGrid(nc, nr)) inDegree[nr * w + nc]++;
    }
  }

  const queue = [];
  for (let i = 0; i < total; i++) {
    if (!dem.isNoData(dem.data[i]) && inDegree[i] === 0) queue.push(i);
  }

  let head = 0;
  while (head < queue.length) {
    const idx = queue[head++];
    const d = downDir[idx];
    if (d < 0) continue;
    const c = idx % w;
    const r = (idx - c) / w;
    const nc = c + DIR_DX[d];
    const nr = r + DIR_DY[d];
    if (!dem.isInGrid(nc, nr)) continue;
    const nIdx = nr * w + nc;
    if (dem.isNoData(dem.data[nIdx])) continue;
    acc[nIdx] += acc[idx];
    inDegree[nIdx]--;
    if (inDegree[nIdx] === 0) queue.push(nIdx);
  }

  const cellArea = Math.abs(dem.cellSizeX * dem.cellSizeY);
  const cs = Math.max(1e-6, Math.abs(dem.cellSizeX || dem.cellSizeY));
  for (let i = 0; i < total; i++) {
    if (dem.isNoData(dem.data[i])) continue;
    if (mode === 'TCA') out.data[i] = acc[i] * cellArea;
    else if (mode === 'SCA') out.data[i] = (acc[i] * cellArea) / cs;
    else out.data[i] = acc[i];
  }

  return out;
}

export default { computeFlowAccumD8 };
