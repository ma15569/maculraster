/**
 * ResampleExtensionAlgorithm.js
 * Porting di org.openjump.core.rasterimage.algorithms.imageprocessing.ResampleExtensionAlgorithm
 * Ricampiona un raster su una nuova estensione spaziale mantenendo la risoluzione target.
 */
import { RasterGrid } from '../../core/RasterGrid.js';
import { sampleInterpolated } from './ResampleInterpolation.js';

/**
 * @param {RasterGrid} grid
 * @param {{minX:number,minY:number,maxX:number,maxY:number}} targetEnvelope
 * @param {object} [options]
 * @param {number} [options.cellSizeX]
 * @param {number} [options.cellSizeY]
 * @param {'nearest'|'bilinear'|'bicubic'|'bspline'|'idw'} [options.method='bilinear']
 * @returns {RasterGrid}
 */
export function resampleExtension(grid, targetEnvelope, options = {}) {
  const csX = options.cellSizeX ?? grid.cellSizeX;
  const csY = options.cellSizeY ?? grid.cellSizeY;
  const method = options.method ?? 'bilinear';

  const out = RasterGrid.fromEnvelope(targetEnvelope, csX, {
    cellSizeY: csY,
    noData: grid.noData,
    name: `${grid.name}_ext`,
    crs: grid.crs,
  });
  const newW = out.width;
  const newH = out.height;
  const outEnv = out.envelope;

  for (let r = 0; r < newH; r++) {
    const wy = outEnv.maxY - (r + 0.5) * csY;
    for (let c = 0; c < newW; c++) {
      const wx = outEnv.minX + (c + 0.5) * csX;
      out.data[r * newW + c] = sampleInterpolated(grid, wx, wy, method);
    }
  }
  return out;
}

export default { resampleExtension };
