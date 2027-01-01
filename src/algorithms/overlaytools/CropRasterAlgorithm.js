/**
 * CropRasterAlgorithm.js
 * Porting di org.openjump.core.rasterimage.algorithms.overlaytools.CropRasterAlgorithm
 * Modalità: clip (maschera e ritaglia al bounding box), extract (maschera interna), erase (maschera esterna).
 */
import { RasterGrid } from '../../core/RasterGrid.js';
import { clipRasterToPolygon } from '../../utils/RasterUtils.js';
import { cropToValidData } from '../imageprocessing/CropToValidDataAlgorithm.js';

/**
 * @param {RasterGrid} grid
 * @param {Array<{x:number,y:number}>|{outer:Array,holes?:Array[]}} polygon
 * @param {'clip'|'extract'|'erase'} [mode='clip']
 * @returns {RasterGrid}
 */
export function cropRaster(grid, polygon, mode = 'clip') {
  const masked = clipRasterToPolygon(grid, polygon, mode === 'erase');
  if (mode === 'clip') {
    const cropped = cropToValidData(masked);
    cropped.name = `${grid.name}_clip`;
    return cropped;
  }
  masked.name = `${grid.name}_${mode}`;
  return masked;
}

export default { cropRaster };
