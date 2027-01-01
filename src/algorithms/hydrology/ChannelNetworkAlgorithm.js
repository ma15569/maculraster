/**
 * ChannelNetworkAlgorithm.js
 * Porting di org.openjump.core.rasterimage.algorithms.hydrology.ChannelNetworkAlgorithm
 * Refactor A/B: riutilizza `computeDownslopeDirs` (`Int8Array`) da `hydroCore.js`.
 */
import { RasterGrid } from '../../core/RasterGrid.js';
import { WorldGridConverter } from '../../converter/WorldGridConverter.js';
import { DIR_DX, DIR_DY, DIR_OPPOSITE } from '../../model/RasterLayer.js';
import { computeDownslopeDirs } from './hydroCore.js';

/**
 * @param {RasterGrid} dem
 * @param {RasterGrid} initGrid Flow accumulation o griglia sorgente
 * @param {object} [options]
 * @param {number} [options.threshold=100] Soglia minima di initGrid per iniziare un canale
 * @param {Int8Array|null} [options.flowDirs=null]
 * @returns {{streamGrid: RasterGrid, orderGrid: RasterGrid, lines: Array<Array<{x:number,y:number,order:number}>>}}
 */
export function extractChannelNetwork(dem, initGrid, { threshold = 100, flowDirs = null } = {}) {
  const dirs = computeDownslopeDirs(dem, { existingDirs: flowDirs });
  const conv = new WorldGridConverter(dem);
  const w = dem.width;
  const h = dem.height;
  const streamGrid = RasterGrid.like(dem, { name: `${dem.name}_streams`, fillValue: 0 });
  const orderGrid = RasterGrid.like(dem, { name: `${dem.name}_strahler`, fillValue: 0 });

  const heads = [];
  for (let r = 0; r < h; r++) {
    for (let c = 0; c < w; c++) {
      const idx = r * w + c;
      if (dem.isNoData(dem.data[idx])) {
        streamGrid.data[idx] = dem.noData;
        orderGrid.data[idx] = dem.noData;
        continue;
      }
      const val = initGrid.data[idx];
      if (!initGrid.isNoData(val) && val >= threshold) {
        let hasUpstreamStream = false;
        for (let d = 0; d < 8; d++) {
          const nc = c + DIR_DX[d];
          const nr = r + DIR_DY[d];
          if (!dem.isInGrid(nc, nr)) continue;
          const nIdx = nr * w + nc;
          if (dirs[nIdx] === DIR_OPPOSITE[d]) {
            const nv = initGrid.data[nIdx];
            if (!initGrid.isNoData(nv) && nv >= threshold) {
              hasUpstreamStream = true;
              break;
            }
          }
        }
        if (!hasUpstreamStream) heads.push({ c, r });
      }
    }
  }

  const lines = [];
  for (const head of heads) {
    let c = head.c;
    let r = head.r;
    const line = [];
    const seen = new Set();
    while (dem.isInGrid(c, r)) {
      const idx = r * w + c;
      if (seen.has(idx)) break;
      seen.add(idx);
      const pt = conv.getWorldCoordsFromGridCoords(c, r);
      line.push({ x: pt.x, y: pt.y, col: c, row: r, order: 1 });
      streamGrid.data[idx] = 1;
      const d = dirs[idx];
      if (d < 0) break;
      c += DIR_DX[d];
      r += DIR_DY[d];
    }
    if (line.length > 1) lines.push(line);
  }

  const inCount = new Int16Array(w * h);
  for (let r = 0; r < h; r++) {
    for (let c = 0; c < w; c++) {
      const idx = r * w + c;
      if (streamGrid.data[idx] !== 1) continue;
      const d = dirs[idx];
      if (d >= 0) {
        const nc = c + DIR_DX[d];
        const nr = r + DIR_DY[d];
        if (dem.isInGrid(nc, nr) && streamGrid.data[nr * w + nc] === 1) {
          inCount[nr * w + nc]++;
        }
      }
    }
  }

  const maxOrd = new Int16Array(w * h);
  const maxCnt = new Int16Array(w * h);
  const q = [];
  for (let i = 0; i < w * h; i++) {
    if (streamGrid.data[i] === 1 && inCount[i] === 0) {
      orderGrid.data[i] = 1;
      q.push(i);
    }
  }
  let qh = 0;
  while (qh < q.length) {
    const idx = q[qh++];
    const c = idx % w;
    const r = (idx - c) / w;
    const ord = orderGrid.data[idx];
    const d = dirs[idx];
    if (d < 0) continue;
    const nc = c + DIR_DX[d];
    const nr = r + DIR_DY[d];
    if (!dem.isInGrid(nc, nr)) continue;
    const nIdx = nr * w + nc;
    if (streamGrid.data[nIdx] !== 1) continue;
    if (ord > maxOrd[nIdx]) { maxOrd[nIdx] = ord; maxCnt[nIdx] = 1; }
    else if (ord === maxOrd[nIdx]) { maxCnt[nIdx]++; }
    inCount[nIdx]--;
    if (inCount[nIdx] === 0) {
      orderGrid.data[nIdx] = maxCnt[nIdx] >= 2 ? maxOrd[nIdx] + 1 : maxOrd[nIdx];
      q.push(nIdx);
    }
  }

  for (const line of lines) {
    for (const pt of line) {
      pt.order = orderGrid.getValue(pt.col, pt.row);
    }
  }

  return { streamGrid, orderGrid, lines };
}

export default { extractChannelNetwork };
