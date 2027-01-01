/**
 * CostPathwayAlgorithm.js
 * Porting di org.openjump.core.rasterimage.algorithms.distance.CostPathwayAlgorithm
 * Traccia il percorso di costo minimo (Least Cost Path) dal punto di partenza seguendo la superficie
 * di costo accumulato o il raster di back-link (supporto 8 vicini / discesa di gradiente).
 */
import { RasterGrid } from '../../core/RasterGrid.js';
import { WorldGridConverter } from '../../converter/WorldGridConverter.js';
import { DIR_DX, DIR_DY } from '../../model/RasterLayer.js';

/**
 * @param {RasterGrid} accumulatedCostGrid Superficie prodotta da computeCostAnalysis
 * @param {Array<{x:number,y:number}>} destinationPoints Coordinate mondo di partenza verso la sorgente
 * @returns {{pathRaster: RasterGrid, paths: Array<Array<{x:number,y:number,cost:number}>>}}
 */
export function computeCostPathway(accumulatedCostGrid, destinationPoints) {
  const w = accumulatedCostGrid.width;
  const h = accumulatedCostGrid.height;
  const conv = new WorldGridConverter(accumulatedCostGrid);
  const pathRaster = RasterGrid.like(accumulatedCostGrid, { name: 'least_cost_path', fillValue: 0 });
  const paths = [];

  for (const pt of destinationPoints) {
    let { col, row } = conv.getGridCoordsFromWorldCoords(pt.x, pt.y);
    if (!accumulatedCostGrid.isInGrid(col, row)) continue;

    const line = [];
    const visited = new Set();
    let steps = 0;
    const maxSteps = w * h;

    while (steps++ < maxSteps) {
      const idx = row * w + col;
      if (visited.has(idx)) break;
      visited.add(idx);

      const curCost = accumulatedCostGrid.data[idx];
      if (accumulatedCostGrid.isNoData(curCost)) break;

      const world = conv.getWorldCoordsFromGridCoords(col, row);
      line.push({ x: world.x, y: world.y, cost: curCost });
      pathRaster.data[idx] = 1;
      if (curCost === 0) break;

      let bestCost = curCost;
      let bestC = -1, bestR = -1;
      for (let d = 0; d < 8; d++) {
        const nc = col + DIR_DX[d];
        const nr = row + DIR_DY[d];
        if (!accumulatedCostGrid.isInGrid(nc, nr)) continue;
        const nCost = accumulatedCostGrid.data[nr * w + nc];
        if (accumulatedCostGrid.isNoData(nCost)) continue;
        if (nCost < bestCost) {
          bestCost = nCost;
          bestC = nc;
          bestR = nr;
        }
      }
      if (bestC < 0) break;
      col = bestC;
      row = bestR;
    }
    paths.push(line);
  }

  return { pathRaster, paths };
}

export default { computeCostPathway };
