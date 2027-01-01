/**
 * DataOverlayAlgorithm.js
 * Porting di org.openjump.core.rasterimage.algorithms.overlaytools.DataOverlayAlgorithm
 * Sovrapposizione statistica multi-raster cella per cella: max, min, mean, sum, stdDev, count.
 */
import { RasterGrid } from '../../core/RasterGrid.js';
import { areSpatiallyConsistent } from '../../utils/RasterUtils.js';

/**
 * @param {RasterGrid[]} grids
 * @param {'max'|'min'|'mean'|'sum'|'stdDev'|'count'} [method='mean']
 * @returns {RasterGrid}
 */
export function overlayRasters(grids, method = 'mean') {
  if (!grids || grids.length === 0) throw new Error('Fornire almeno un raster.');
  if (!areSpatiallyConsistent(grids)) {
    throw new Error('Tutti i raster devono avere stessa estensione e risoluzione.');
  }
  const ref = grids[0];
  const out = RasterGrid.like(ref, { name: `overlay_${method}` });
  const total = ref.width * ref.height;

  for (let i = 0; i < total; i++) {
    let min = Infinity, max = -Infinity, sum = 0, sumSq = 0, cnt = 0;
    for (let k = 0; k < grids.length; k++) {
      const v = grids[k].data[i];
      if (grids[k].isNoData(v)) continue;
      if (v < min) min = v;
      if (v > max) max = v;
      sum += v;
      sumSq += v * v;
      cnt++;
    }
    if (cnt === 0) {
      out.data[i] = ref.noData;
      continue;
    }
    switch (method) {
      case 'min': out.data[i] = min; break;
      case 'max': out.data[i] = max; break;
      case 'sum': out.data[i] = sum; break;
      case 'count': out.data[i] = cnt; break;
      case 'stdDev': {
        const m = sum / cnt;
        out.data[i] = Math.sqrt(Math.max(0, sumSq / cnt - m * m));
        break;
      }
      case 'mean':
      default:
        out.data[i] = sum / cnt;
        break;
    }
  }
  return out;
}

export default { overlayRasters };
