/**
 * CropToValidDataAlgorithm.js
 * Porting di org.openjump.core.rasterimage.algorithms.imageprocessing.CropToValidDataAlgorithm
 * Ritaglia il raster all'estensione minima che contiene celle valide (non NoData).
 */
import { RasterGrid } from '../../core/RasterGrid.js';

/**
 * @param {RasterGrid} grid
 * @param {number} [band=0]
 * @returns {RasterGrid}
 */
export function cropToValidData(grid, band = 0) {
  const w = grid.width;
  const h = grid.height;
  const buf = grid.getBand(band);
  let minCol = w, maxCol = -1, minRow = h, maxRow = -1;

  for (let r = 0; r < h; r++) {
    for (let c = 0; c < w; c++) {
      if (!grid.isNoData(buf[r * w + c])) {
        if (c < minCol) minCol = c;
        if (c > maxCol) maxCol = c;
        if (r < minRow) minRow = r;
        if (r > maxRow) maxRow = r;
      }
    }
  }

  if (maxCol < minCol || maxRow < minRow) {
    throw new Error('Il raster non contiene celle valide da ritagliare.');
  }

  const newW = maxCol - minCol + 1;
  const newH = maxRow - minRow + 1;
  const bandData = grid.bandData
    ? grid.bandData.map((b) => cropBuffer(b, w, minCol, minRow, newW, newH))
    : null;
  const data = bandData ? bandData[0] : cropBuffer(grid.data, w, minCol, minRow, newW, newH);

  const env = grid.envelope;
  const newEnv = {
    minX: env.minX + minCol * grid.cellSizeX,
    maxX: env.minX + (maxCol + 1) * grid.cellSizeX,
    maxY: env.maxY - minRow * grid.cellSizeY,
    minY: env.maxY - (maxRow + 1) * grid.cellSizeY,
  };

  return new RasterGrid({
    width: newW,
    height: newH,
    data,
    bandData,
    bands: grid.bands,
    envelope: newEnv,
    noData: grid.noData,
    name: `${grid.name}_cropped`,
    crs: grid.crs,
    dataType: grid.dataType,
  });
}

function cropBuffer(src, srcW, minCol, minRow, newW, newH) {
  const dst = new src.constructor(newW * newH);
  for (let r = 0; r < newH; r++) {
    const srcOff = (minRow + r) * srcW + minCol;
    const dstOff = r * newW;
    dst.set(src.subarray(srcOff, srcOff + newW), dstOff);
  }
  return dst;
}

export default { cropToValidData };
