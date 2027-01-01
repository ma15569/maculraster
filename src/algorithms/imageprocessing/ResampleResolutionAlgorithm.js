/**
 * ResampleResolutionAlgorithm.js
 * Porting di org.openjump.core.rasterimage.algorithms.imageprocessing.ResampleResolutionAlgorithm
 * Ricampiona un raster a una nuova risoluzione (cellSizeX, cellSizeY).
 */
import { resampleExtension } from './ResampleExtensionAlgorithm.js';

/**
 * @param {import('../../core/RasterGrid.js').RasterGrid} grid
 * @param {number} cellSizeX
 * @param {number} [cellSizeY=cellSizeX]
 * @param {'nearest'|'bilinear'|'bicubic'|'bspline'|'idw'} [method='bilinear']
 * @returns {import('../../core/RasterGrid.js').RasterGrid}
 */
export function resampleResolution(grid, cellSizeX, cellSizeY = cellSizeX, method = 'bilinear') {
  const out = resampleExtension(grid, grid.envelope, { cellSizeX, cellSizeY, method });
  out.name = `${grid.name}_res_${cellSizeX}`;
  return out;
}

export default { resampleResolution };
