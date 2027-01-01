/**
 * DrapeAlgorithm.js
 * Porting di org.openjump.core.rasterimage.algorithms.overlaytools.DrapeAlgorithm
 * Assegna la quota Z campionata da un DEM ai vertici di geometrie (punti, linee o poligoni).
 */
import { sampleInterpolated } from '../imageprocessing/ResampleInterpolation.js';

/**
 * @param {import('../../core/RasterGrid.js').RasterGrid} dem
 * @param {Array<{x:number,y:number}>} coords
 * @param {object} [options]
 * @param {'bilinear'|'nearest'|'bicubic'} [options.method='bilinear']
 * @param {number} [options.zOffset=0]
 * @returns {Array<{x:number,y:number,z:number|null}>}
 */
export function drapeCoordinates(dem, coords, { method = 'bilinear', zOffset = 0 } = {}) {
  return coords.map((pt) => {
    const val = sampleInterpolated(dem, pt.x, pt.y, method);
    return {
      ...pt,
      z: dem.isNoData(val) ? null : val + zOffset,
    };
  });
}

export default { drapeCoordinates };
