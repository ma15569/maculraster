/**
 * SampleAlgorithm.js
 * Porting di org.openjump.core.rasterimage.algorithms.overlaytools.SampleAlgorithm
 * Campiona valori raster in corrispondenza di un array di punti [{x, y, ...}].
 */
import { sampleInterpolated } from '../imageprocessing/ResampleInterpolation.js';

/**
 * @param {import('../../core/RasterGrid.js').RasterGrid} grid
 * @param {Array<{x:number,y:number}>} points
 * @param {object} [options]
 * @param {'nearest'|'bilinear'|'bicubic'|'bspline'|'idw'} [options.method='nearest']
 * @param {string} [options.fieldName='value']
 * @param {number} [options.band=0]
 * @returns {Array<{x:number,y:number,value:number}>}
 */
export function samplePoints(grid, points, { method = 'nearest', fieldName = 'value', band = 0 } = {}) {
  return points.map((p) => {
    const val = sampleInterpolated(grid, p.x, p.y, method, band);
    return { ...p, [fieldName]: grid.isNoData(val) ? null : val };
  });
}

export default { samplePoints };
