/**
 * RasterAlgebraAlgorithm.js
 * Porting di org.openjump.core.rasterimage.algorithms.math.RasterAlgebraAlgorithm
 * Valuta un'espressione algebrica cella per cella su un dizionario di RasterGrid
 * utilizzando ExpressionParser sicuro (senza JEP e senza eval/new Function).
 */
import { RasterGrid } from '../../core/RasterGrid.js';
import { isSpatiallyConsistentWith } from '../../utils/RasterUtils.js';
import { compileExpression } from './ExpressionParser.js';

/**
 * @param {string} expression Es. "(A - B) / (A + B)" o "if(DEM > 500, 1, 0)"
 * @param {Record<string, RasterGrid>} layersMap Mappa nome_variabile -> RasterGrid
 * @param {object} [options]
 * @param {number} [options.noData=-9999]
 * @param {string} [options.outputName='raster_calc']
 * @returns {RasterGrid}
 */
export function evaluateRasterAlgebra(expression, layersMap, { noData = -9999, outputName = 'raster_calc' } = {}) {
  const names = Object.keys(layersMap);
  if (names.length === 0) throw new Error('Nessun raster fornito a evaluateRasterAlgebra.');

  const ref = layersMap[names[0]];
  for (let i = 1; i < names.length; i++) {
    if (!isSpatiallyConsistentWith(ref, layersMap[names[i]])) {
      throw new Error(`Il layer "${names[i]}" non è spazialmente coerente con "${names[0]}".`);
    }
  }

  const compiled = compileExpression(expression);
  const out = RasterGrid.like(ref, { noData, name: outputName });
  const dst = out.data;
  const total = ref.width * ref.height;
  const vars = {};

  for (let i = 0; i < total; i++) {
    let anyND = false;
    for (let k = 0; k < compiled.variables.length; k++) {
      const varName = compiled.variables[k];
      const g = layersMap[varName];
      if (!g) throw new Error(`Variabile "${varName}" non trovata tra i layer forniti.`);
      const val = g.data[i];
      if (g.isNoData(val)) {
        anyND = true;
        break;
      }
      vars[varName] = val;
    }
    if (anyND) {
      dst[i] = noData;
    } else {
      const res = compiled.evaluate(vars);
      dst[i] = Number.isFinite(res) ? res : noData;
    }
  }

  return out;
}

export default { evaluateRasterAlgebra };
