/**
 * CreateColourCompositeAlgorithm.js
 * Porting di org.openjump.core.rasterimage.algorithms.imageprocessing.CreateColourCompositeAlgorithm
 * Combina 3 bande raster (R, G, B) in un unico RasterGrid multibanda (normalizzato 0..255 o raw).
 */
import { RasterGrid } from '../../core/RasterGrid.js';
import { isSpatiallyConsistentWith } from '../../utils/RasterUtils.js';

/**
 * @param {RasterGrid} redGrid
 * @param {RasterGrid} greenGrid
 * @param {RasterGrid} blueGrid
 * @param {object} [options]
 * @param {'none'|'linear'|'percentile'} [options.stretch='linear']
 * @param {boolean} [options.asUint8=false]
 * @returns {RasterGrid}
 */
export function createColourComposite(redGrid, greenGrid, blueGrid, { stretch = 'linear', asUint8 = false } = {}) {
  if (!isSpatiallyConsistentWith(redGrid, greenGrid) || !isSpatiallyConsistentWith(redGrid, blueGrid)) {
    throw new Error('Le bande R, G, B devono condividere la stessa estensione e risoluzione.');
  }

  const normalizeBand = (grid) => {
    const src = grid.getBand(0);
    const out = asUint8 ? new Uint8Array(src.length) : new Float32Array(src.length);
    if (stretch === 'none') {
      out.set(src);
      return out;
    }
    const stats = grid.computeStats(0);
    const range = stats.max - stats.min || 1;
    for (let i = 0; i < src.length; i++) {
      const v = src[i];
      if (grid.isNoData(v)) {
        out[i] = asUint8 ? 0 : grid.noData;
      } else {
        const scaled = ((v - stats.min) / range) * 255;
        out[i] = Math.max(0, Math.min(255, asUint8 ? Math.round(scaled) : scaled));
      }
    }
    return out;
  };

  const r = normalizeBand(redGrid);
  const g = normalizeBand(greenGrid);
  const b = normalizeBand(blueGrid);

  return new RasterGrid({
    width: redGrid.width,
    height: redGrid.height,
    bandData: [r, g, b],
    bands: 3,
    envelope: { ...redGrid.envelope },
    noData: asUint8 ? 0 : redGrid.noData,
    name: `${redGrid.name}_rgb`,
    crs: redGrid.crs,
    dataType: asUint8 ? 'uint8' : 'float32',
  });
}

export default { createColourComposite };
