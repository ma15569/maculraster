/**
 * CostAnalysisAlgorithm.js
 * Porting di org.openjump.core.rasterimage.algorithms.distance.CostAnalysisAlgorithm
 * Calcolo di superficie di costo accumulato (isotropo e anisotropo) con algoritmo Dijkstra (MinHeap),
 * back-link di direzione e allocazione sorgenti.
 */
import { RasterGrid } from '../../core/RasterGrid.js';
import { MinHeap } from '../../model/HydroCell.js';
import { DIR_DX, DIR_DY, DIR_ARCGIS, DIR_OPPOSITE } from '../../model/RasterLayer.js';
import { isSpatiallyConsistentWith } from '../../utils/RasterUtils.js';

/**
 * @param {RasterGrid} sourceGrid Celle sorgente (valore valido != 0)
 * @param {RasterGrid} costGrid Costo unitario di attraversamento (>= 0)
 * @param {object} [options]
 * @param {number} [options.maxCost=Infinity]
 * @param {RasterGrid|null} [options.demGrid=null] Se fornito, applica costo anisotropo pesato da pendenza
 * @returns {{accumulatedCost: RasterGrid, backLink: RasterGrid, allocation: RasterGrid}}
 */
export function computeCostAnalysis(sourceGrid, costGrid, { maxCost = Infinity, demGrid = null } = {}) {
  if (!isSpatiallyConsistentWith(sourceGrid, costGrid)) {
    throw new Error('sourceGrid e costGrid devono essere spazialmente coerenti.');
  }
  const w = sourceGrid.width;
  const h = sourceGrid.height;
  const csX = sourceGrid.cellSizeX;
  const csY = sourceGrid.cellSizeY;
  const diag = Math.hypot(csX, csY);
  const stepDist = [csX, diag, csY, diag, csX, diag, csY, diag];

  const acc = RasterGrid.like(sourceGrid, { name: 'cost_distance', fillValue: Infinity });
  const backLink = RasterGrid.like(sourceGrid, { name: 'cost_backlink', fillValue: sourceGrid.noData });
  const allocation = RasterGrid.like(sourceGrid, { name: 'cost_allocation', fillValue: sourceGrid.noData });
  const visited = new Uint8Array(w * h);

  const heap = new MinHeap((a, b) => a.cost - b.cost);

  for (let r = 0; r < h; r++) {
    for (let c = 0; c < w; c++) {
      const idx = r * w + c;
      const sv = sourceGrid.data[idx];
      if (!sourceGrid.isNoData(sv) && sv !== 0 && !costGrid.isNoData(costGrid.data[idx])) {
        acc.data[idx] = 0;
        backLink.data[idx] = 0;
        allocation.data[idx] = sv;
        heap.push({ col: c, row: r, cost: 0 });
      }
    }
  }

  while (!heap.isEmpty()) {
    const cur = heap.pop();
    const cIdx = cur.row * w + cur.col;
    if (visited[cIdx]) continue;
    visited[cIdx] = 1;
    if (cur.cost > maxCost) continue;

    const cCost = costGrid.data[cIdx];
    const cElev = demGrid ? demGrid.data[cIdx] : 0;

    for (let d = 0; d < 8; d++) {
      const nc = cur.col + DIR_DX[d];
      const nr = cur.row + DIR_DY[d];
      if (nc < 0 || nc >= w || nr < 0 || nr >= h) continue;
      const nIdx = nr * w + nc;
      if (visited[nIdx]) continue;
      const nCost = costGrid.data[nIdx];
      if (costGrid.isNoData(nCost) || nCost < 0) continue;

      let dist = stepDist[d];
      let slopeFactor = 1.0;
      if (demGrid) {
        const nElev = demGrid.data[nIdx];
        if (!demGrid.isNoData(cElev) && !demGrid.isNoData(nElev)) {
          const dz = nElev - cElev;
          dist = Math.hypot(dist, dz);
          slopeFactor = 1.0 + Math.max(0, dz / stepDist[d]);
        }
      }

      const edgeCost = 0.5 * (cCost + nCost) * dist * slopeFactor;
      const newCost = cur.cost + edgeCost;
      if (newCost < acc.data[nIdx] && newCost <= maxCost) {
        acc.data[nIdx] = newCost;
        backLink.data[nIdx] = DIR_ARCGIS[DIR_OPPOSITE[d]];
        allocation.data[nIdx] = allocation.data[cIdx];
        heap.push({ col: nc, row: nr, cost: newCost });
      }
    }
  }

  for (let i = 0; i < acc.data.length; i++) {
    if (!Number.isFinite(acc.data[i])) acc.data[i] = sourceGrid.noData;
  }

  return { accumulatedCost: acc, backLink, allocation };
}

export default { computeCostAnalysis };
