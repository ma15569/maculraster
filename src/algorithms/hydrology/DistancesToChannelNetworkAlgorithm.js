/**
 * DistancesToChannelNetworkAlgorithm.js
 * Porting di org.openjump.core.rasterimage.algorithms.hydrology.DistancesToChanelNetworkAlgorithm
 * Refactor A/B: usa `computeDownslopeDirs` e `traverseUpstream` da `hydroCore.js`.
 */
import { RasterGrid } from '../../core/RasterGrid.js';
import { computeDownslopeDirs, traverseUpstream } from './hydroCore.js';

/**
 * @param {RasterGrid} dem
 * @param {RasterGrid} streamGrid Reticolo binario (> 0 = alveo)
 * @param {object} [options]
 * @param {Int8Array|null} [options.flowDirs=null]
 * @returns {{horizontal: RasterGrid, vertical: RasterGrid, slope: RasterGrid}}
 */
export function distancesToChannelNetwork(dem, streamGrid, { flowDirs = null } = {}) {
  const dirs = computeDownslopeDirs(dem, { existingDirs: flowDirs });
  const total = dem.width * dem.height;
  const horizontal = RasterGrid.like(dem, { name: `${dem.name}_hdist_stream` });
  const vertical = RasterGrid.like(dem, { name: `${dem.name}_vdist_stream` });
  const slope = RasterGrid.like(dem, { name: `${dem.name}_sdist_stream` });
  const seeds = [];

  for (let i = 0; i < total; i++) {
    if (dem.isNoData(dem.data[i])) continue;
    if (!streamGrid.isNoData(streamGrid.data[i]) && streamGrid.data[i] > 0) {
      horizontal.data[i] = 0;
      vertical.data[i] = 0;
      slope.data[i] = 0;
      seeds.push(i);
    }
  }

  traverseUpstream(dem, dirs, seeds, (parent, child, _dir, hd) => {
    const dz = dem.data[child] - dem.data[parent];
    horizontal.data[child] = horizontal.data[parent] + hd;
    vertical.data[child] = vertical.data[parent] + dz;
    slope.data[child] = slope.data[parent] + Math.hypot(hd, dz);
  });

  return { horizontal, vertical, slope };
}

export default { distancesToChannelNetwork };
