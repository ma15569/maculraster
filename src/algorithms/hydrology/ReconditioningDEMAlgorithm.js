/**
 * ReconditioningDEMAlgorithm.js
 * Porting di org.openjump.core.rasterimage.algorithms.hydrology.ReconditioningDEMAlgorithm
 * Stream burning: incide un reticolo idrografico nel DEM con rampa laterale opzionale.
 */
import { RasterGrid } from '../../core/RasterGrid.js';
import { isSpatiallyConsistentWith } from '../../utils/RasterUtils.js';

/**
 * @param {RasterGrid} dem
 * @param {RasterGrid} streamGrid Raster binario reticolo (valori > 0 = alveo)
 * @param {object} [options]
 * @param {number} [options.dropDepth=5] Incisione verticale in alveo
 * @param {number} [options.smoothDrop=2] Rampa laterale graduale
 * @param {number} [options.bufferCells=2] Larghezza in celle della rampa laterale
 * @returns {RasterGrid}
 */
export function reconditionDEM(dem, streamGrid, { dropDepth = 5, smoothDrop = 2, bufferCells = 2 } = {}) {
  if (!isSpatiallyConsistentWith(dem, streamGrid)) {
    throw new Error('DEM e streamGrid devono avere la stessa estensione e risoluzione.');
  }
  const w = dem.width, h = dem.height;
  const out = dem.clone();
  out.name = `${dem.name}_recond`;

  // Calcola distanza in celle dal reticolo più vicino entro bufferCells
  for (let r = 0; r < h; r++) {
    for (let c = 0; c < w; c++) {
      const idx = r * w + c;
      const z = dem.data[idx];
      if (dem.isNoData(z)) continue;
      const sv = streamGrid.data[idx];
      if (!streamGrid.isNoData(sv) && sv > 0) {
        out.data[idx] = z - dropDepth;
        continue;
      }
      if (bufferCells > 0 && smoothDrop > 0) {
        let minDist = Infinity;
        for (let dy = -bufferCells; dy <= bufferCells; dy++) {
          const rr = r + dy;
          if (rr < 0 || rr >= h) continue;
          for (let dx = -bufferCells; dx <= bufferCells; dx++) {
            const cc = c + dx;
            if (cc < 0 || cc >= w) continue;
            const nsv = streamGrid.data[rr * w + cc];
            if (!streamGrid.isNoData(nsv) && nsv > 0) {
              const d = Math.hypot(dx, dy);
              if (d < minDist) minDist = d;
            }
          }
        }
        if (minDist <= bufferCells) {
          out.data[idx] = z - smoothDrop * (1 - minDist / (bufferCells + 1));
        }
      }
    }
  }
  return out;
}

export default { reconditionDEM };
