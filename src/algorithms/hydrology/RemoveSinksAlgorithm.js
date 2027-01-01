/**
 * RemoveSinksAlgorithm.js
 * Porting di org.openjump.core.rasterimage.algorithms.hydrology.RemoveSinksAlgorithm
 * Rimozione depressioni tramite Priority-Flood (Barnes et al. / Lindsay 2016) con epsilon minimo
 * per garantire deflusso monotono verso il bordo del DEM.
 *
 * FIX rispetto al sorgente Java:
 * Sostituito `zN != Double.NaN` (sempre vero) con `!Number.isNaN(zN)` / `!dem.isNoData(zN)`.
 */
import { RasterGrid } from '../../core/RasterGrid.js';
import { MinHeap } from '../../model/HydroCell.js';
import { PriorityGridCell } from '../../model/PriorityGridCell.js';
import { BooleanBitArray2D } from '../../structures/BooleanBitArray2D.js';
import { DIR_DX, DIR_DY } from '../../model/RasterLayer.js';

/**
 * Riempie depressioni e aree piatte in un DEM.
 * @param {RasterGrid} dem
 * @param {object} [options]
 * @param {number} [options.minSlope=0.0001] Incremento minimo di quota tra celle adiacenti riempite
 * @param {boolean} [options.fillSinglePits=true] Pre-rimozione veloce dei singoli pit isolati
 * @returns {RasterGrid}
 */
export function removeSinks(dem, { minSlope = 0.0001, fillSinglePits = true } = {}) {
  const w = dem.width;
  const h = dem.height;
  const out = dem.clone();
  out.name = `${dem.name}_filled`;
  const data = out.data;

  // Passo 1 opzionale: riempimento rapido single-cell pits
  if (fillSinglePits) {
    for (let r = 1; r < h - 1; r++) {
      for (let c = 1; c < w - 1; c++) {
        const z = data[r * w + c];
        if (out.isNoData(z)) continue;
        let minN = Infinity;
        let allHigher = true;
        for (let d = 0; d < 8; d++) {
          const nz = data[(r + DIR_DY[d]) * w + (c + DIR_DX[d])];
          if (out.isNoData(nz)) continue;
          if (nz <= z) { allHigher = false; break; }
          if (nz < minN) minN = nz;
        }
        if (allHigher && Number.isFinite(minN)) {
          data[r * w + c] = minN + minSlope;
        }
      }
    }
  }

  // Passo 2: Priority-Flood con MinHeap e BooleanBitArray2D
  const closed = new BooleanBitArray2D(h, w);
  const open = new MinHeap();
  const plainQueue = [];
  let flatIdx = 0;

  // Inserisce tutte le celle di bordo o adiacenti a NoData
  for (let r = 0; r < h; r++) {
    for (let c = 0; c < w; c++) {
      const z = data[r * w + c];
      if (out.isNoData(z)) {
        closed.setValue(r, c, true);
        continue;
      }
      let isBorder = r === 0 || c === 0 || r === h - 1 || c === w - 1;
      if (!isBorder) {
        for (let d = 0; d < 8; d++) {
          if (out.isNoData(data[(r + DIR_DY[d]) * w + (c + DIR_DX[d])])) {
            isBorder = true;
            break;
          }
        }
      }
      if (isBorder) {
        closed.setValue(r, c, true);
        open.push(new PriorityGridCell(r, c, z, 0, flatIdx++));
      }
    }
  }

  while (plainQueue.length > 0 || !open.isEmpty()) {
    const cell = plainQueue.length > 0 ? plainQueue.shift() : open.pop();
    const cz = data[cell.row * w + cell.col];

    for (let d = 0; d < 8; d++) {
      const nc = cell.col + DIR_DX[d];
      const nr = cell.row + DIR_DY[d];
      if (nc < 0 || nc >= w || nr < 0 || nr >= h) continue;
      if (closed.getValue(nr, nc)) continue;
      closed.setValue(nr, nc, true);

      const nIdx = nr * w + nc;
      const nz = data[nIdx];
      if (out.isNoData(nz)) continue;

      if (nz <= cz) {
        const raised = cz + minSlope;
        data[nIdx] = raised;
        plainQueue.push(new PriorityGridCell(nr, nc, raised, 0, flatIdx++));
      } else {
        open.push(new PriorityGridCell(nr, nc, nz, 0, flatIdx++));
      }
    }
  }

  return out;
}

export default { removeSinks };
