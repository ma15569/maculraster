/**
 * WeightedLayersAlgorithm.js
 * Porting di org.openjump.core.rasterimage.algorithms.overlaytools.WeightedLayersAlgorithm
 * Supporta: weightedSum e weightedOverlay (normalizzato su scala [scaleMin..scaleMax]).
 *
 * FIX rispetto al sorgente Java:
 * Nel Java originale `weightedOverlay` ometteva `- min` nella normalizzazione `(value - min) / range`.
 */
import { RasterGrid } from '../../core/RasterGrid.js';
import { areSpatiallyConsistent } from '../../utils/RasterUtils.js';

/**
 * @param {Array<{grid: RasterGrid, weight: number}>} layers
 * @param {object} [options]
 * @param {'sum'|'overlay'} [options.mode='sum']
 * @param {number} [options.scaleMin=1]
 * @param {number} [options.scaleMax=10]
 * @returns {RasterGrid}
 */
export function weightedLayers(layers, { mode = 'sum', scaleMin = 1, scaleMax = 10 } = {}) {
  if (!layers || layers.length === 0) throw new Error('Fornire almeno un layer pesato.');
  const grids = layers.map((l) => l.grid);
  if (!areSpatiallyConsistent(grids)) {
    throw new Error('Tutti i raster devono avere stessa estensione e risoluzione.');
  }

  const ref = grids[0];
  const out = RasterGrid.like(ref, { name: `weighted_${mode}` });
  const total = ref.width * ref.height;
  const stats = mode === 'overlay' ? grids.map((g) => g.computeStats()) : null;
  const weightSum = layers.reduce((s, l) => s + l.weight, 0) || 1;

  for (let i = 0; i < total; i++) {
    let anyND = false;
    let acc = 0;
    for (let k = 0; k < layers.length; k++) {
      const { grid, weight } = layers[k];
      const raw = grid.data[i];
      if (grid.isNoData(raw)) {
        anyND = true;
        break;
      }
      if (mode === 'overlay') {
        const st = stats[k];
        const range = st.max - st.min || 1;
        const norm = scaleMin + ((raw - st.min) / range) * (scaleMax - scaleMin); // FIX: aggiunto `- st.min`
        acc += norm * (weight / weightSum);
      } else {
        acc += raw * weight;
      }
    }
    out.data[i] = anyND ? ref.noData : acc;
  }
  return out;
}

export default { weightedLayers };
