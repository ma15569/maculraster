/**
 * DistanceToOutletAlgorithm.js
 * Porting di org.openjump.core.rasterimage.algorithms.hydrology.DistanceToOutletAlgorithm
 * Refactor A/B: wrapper leggero su `computeFlowDistance` unificato in `DistanceToAllOutletsAlgorithm.js`.
 */
import { computeFlowDistance } from './DistanceToAllOutletsAlgorithm.js';

/**
 * @param {import('../../core/RasterGrid.js').RasterGrid} dem
 * @param {{x:number,y:number}} outletPoint
 * @param {object} [options]
 * @returns {import('../../core/RasterGrid.js').RasterGrid}
 */
export function distanceToOutlet(dem, outletPoint, options = {}) {
  return computeFlowDistance(dem, [outletPoint], options);
}

export default { distanceToOutlet };
