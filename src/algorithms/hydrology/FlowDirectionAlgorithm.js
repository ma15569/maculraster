/**
 * FlowDirectionAlgorithm.js
 * Porting di org.openjump.core.rasterimage.algorithms.hydrology.FlowDirectionAlgorithm
 * Codifiche supportate: 'qgis' (Tarboton 1..8), 'arcgis' (1..128), 'degree' (0..359), 'openklem' (0..7).
 */
import { RasterGrid } from '../../core/RasterGrid.js';
import { RasterLayer } from '../../model/RasterLayer.js';

/**
 * @param {RasterGrid} dem DEM idrologicamente corretto (privo di sink)
 * @param {object} [options]
 * @param {'qgis'|'arcgis'|'degree'|'openklem'} [options.scheme='qgis']
 * @param {'D8'|'RHO8'} [options.method='D8']
 * @returns {RasterGrid}
 */
export function computeFlowDirection(dem, { scheme = 'qgis', method = 'D8' } = {}) {
  const layer = new RasterLayer(dem, { hydroMethod: method });
  const out = RasterGrid.like(dem, { name: `${dem.name}_fdir_${scheme}` });

  for (let r = 0; r < layer.rows; r++) {
    for (let c = 0; c < layer.cols; c++) {
      let v;
      switch (scheme) {
        case 'arcgis': v = layer.getDirectionArcGIS(c, r); break;
        case 'degree': v = layer.getDirectionDegree(c, r); break;
        case 'openklem': v = layer.getDirectionOpenKLEM(c, r); break;
        case 'qgis':
        default: v = layer.getDirection(c, r); break;
      }
      out.setValue(c, r, v);
    }
  }
  return out;
}

export default { computeFlowDirection };
