/**
 * MosaicAlgorithm.js
 * Porting di org.openjump.core.rasterimage.algorithms.overlaytools.MosaicAlgorithm
 * Unisce più RasterGrid in un unico mosaico gestendo le sovrapposizioni.
 */
import { RasterGrid } from '../../core/RasterGrid.js';
import { unionEnvelopes } from '../../utils/RasterUtils.js';
import { sampleInterpolated } from '../imageprocessing/ResampleInterpolation.js';

/**
 * @param {RasterGrid[]} grids
 * @param {object} [options]
 * @param {'first'|'last'|'mean'|'min'|'max'} [options.overlap='mean']
 * @param {'nearest'|'bilinear'} [options.resampleMethod='nearest']
 * @param {number} [options.cellSizeX]
 * @param {number} [options.cellSizeY]
 * @returns {RasterGrid}
 */
export function mosaicRasters(grids, options = {}) {
  if (!grids || grids.length === 0) throw new Error('Fornire almeno un raster.');
  const overlap = options.overlap ?? 'mean';
  const resampleMethod = options.resampleMethod ?? 'nearest';
  const env = unionEnvelopes(grids);
  const csX = options.cellSizeX ?? Math.min(...grids.map((g) => g.cellSizeX));
  const csY = options.cellSizeY ?? Math.min(...grids.map((g) => g.cellSizeY));
  const noData = grids[0].noData;
  const out = RasterGrid.fromEnvelope(env, csX, {
    cellSizeY: csY,
    noData,
    name: 'mosaic',
    crs: grids[0].crs,
  });
  const width = out.width;
  const height = out.height;

  const counts = overlap === 'mean' ? new Uint16Array(width * height) : null;

  for (let r = 0; r < height; r++) {
    const wy = out.envelope.maxY - (r + 0.5) * csY;
    for (let c = 0; c < width; c++) {
      const wx = out.envelope.minX + (c + 0.5) * csX;
      const idx = r * width + c;
      let acc = noData;
      let cnt = 0;

      for (let k = 0; k < grids.length; k++) {
        const g = grids[k];
        if (wx < g.envelope.minX || wx > g.envelope.maxX || wy < g.envelope.minY || wy > g.envelope.maxY) continue;
        const v = sampleInterpolated(g, wx, wy, resampleMethod);
        if (g.isNoData(v)) continue;

        if (cnt === 0) {
          acc = v;
          cnt = 1;
        } else if (overlap === 'first') {
          break;
        } else if (overlap === 'last') {
          acc = v;
          cnt++;
        } else if (overlap === 'min') {
          if (v < acc) acc = v;
          cnt++;
        } else if (overlap === 'max') {
          if (v > acc) acc = v;
          cnt++;
        } else {
          acc += v;
          cnt++;
        }
      }

      if (cnt > 0) {
        out.data[idx] = overlap === 'mean' ? acc / cnt : acc;
        if (counts) counts[idx] = cnt;
      }
    }
  }
  return out;
}

export default { mosaicRasters };
