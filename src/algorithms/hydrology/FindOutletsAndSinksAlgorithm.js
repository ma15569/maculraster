/**
 * FindOutletsAndSinksAlgorithm.js
 * Porting di org.openjump.core.rasterimage.algorithms.hydrology.FindOutletsAndSinksAlgorithm
 * Individua celle di chiusura (outlet sul bordo = 2) e depressioni interne (sink = 1).
 */
import { RasterGrid } from '../../core/RasterGrid.js';
import { RasterLayer } from '../../model/RasterLayer.js';

/**
 * @param {RasterGrid} dem
 * @returns {{grid: RasterGrid, sinks: Array<{col:number,row:number,z:number}>, outlets: Array<{col:number,row:number,z:number}>}}
 */
export function findOutletsAndSinks(dem) {
  const layer = new RasterLayer(dem);
  const out = RasterGrid.like(dem, { name: `${dem.name}_outlets_sinks`, fillValue: 0 });
  const sinks = [];
  const outlets = [];

  for (let r = 0; r < layer.rows; r++) {
    for (let c = 0; c < layer.cols; c++) {
      const z = layer.getCellValueAsDouble(c, r);
      if (layer.isNoDataValue(z)) {
        out.setValue(c, r, dem.noData);
        continue;
      }
      if (layer.getDirToNextDownslopeCell(c, r) < 0) {
        if (layer.isABorder(c, r)) {
          out.setValue(c, r, 2);
          outlets.push({ col: c, row: r, z });
        } else {
          out.setValue(c, r, 1);
          sinks.push({ col: c, row: r, z });
        }
      }
    }
  }

  return { grid: out, sinks, outlets };
}

export default { findOutletsAndSinks };
