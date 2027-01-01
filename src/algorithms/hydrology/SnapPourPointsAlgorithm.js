/**
 * SnapPourPointsAlgorithm.js
 * Estratto da SnapPourPointsPlugIn e SnapPourPointsToDEMPlugIn
 * Sposta i punti di chiusura (pour point) sulla cella con massimo flow accumulation
 * (o minima quota DEM) entro un raggio di ricerca.
 */
import { WorldGridConverter } from '../../converter/WorldGridConverter.js';

/**
 * @param {Array<{x:number,y:number,id?:any}>} points
 * @param {import('../../core/RasterGrid.js').RasterGrid} targetGrid Flow Accumulation o DEM
 * @param {object} [options]
 * @param {number} [options.snapDistance=30] Raggio massimo di ricerca in unità CRS
 * @param {'max'|'min'} [options.mode='max'] 'max' per flow accumulation, 'min' per quota DEM
 */
export function snapPourPoints(points, targetGrid, { snapDistance = 30, mode = 'max' } = {}) {
  const conv = new WorldGridConverter(targetGrid);
  const radC = Math.max(1, Math.ceil(snapDistance / targetGrid.cellSizeX));
  const radR = Math.max(1, Math.ceil(snapDistance / targetGrid.cellSizeY));
  const maxD2 = snapDistance * snapDistance;

  return points.map((pt) => {
    const base = conv.getGridCoordsFromWorldCoords(pt.x, pt.y);
    let bestC = base.col, bestR = base.row;
    let bestVal = mode === 'min' ? Infinity : -Infinity;

    for (let dy = -radR; dy <= radR; dy++) {
      for (let dx = -radC; dx <= radC; dx++) {
        const c = base.col + dx;
        const r = base.row + dy;
        if (!targetGrid.isInGrid(c, r)) continue;
        const w = conv.getWorldCoordsFromGridCoords(c, r);
        const d2 = (w.x - pt.x) ** 2 + (w.y - pt.y) ** 2;
        if (d2 > maxD2) continue;
        const v = targetGrid.getValue(c, r);
        if (targetGrid.isNoData(v)) continue;
        if (mode === 'min' ? v < bestVal : v > bestVal) {
          bestVal = v;
          bestC = c;
          bestR = r;
        }
      }
    }
    const snapped = conv.getWorldCoordsFromGridCoords(bestC, bestR);
    return { ...pt, x: snapped.x, y: snapped.y, originalX: pt.x, originalY: pt.y, value: Number.isFinite(bestVal) ? bestVal : null };
  });
}

export default { snapPourPoints };
