/**
 * PrimaryDerivatesAlgorithm.js
 * Porting di org.openjump.core.rasterimage.algorithms.terrain.derivates.PrimaryDerivatesAlgorithm
 * Riutilizza `forEachWindow3x3` da `core/window.js` e `zConvFactor(envelope, crs)`.
 */
import { RasterGrid } from '../../../core/RasterGrid.js';
import { forEachWindow3x3 } from '../../../core/window.js';
import { RAD_TO_DEG } from '../../../utils/MathUtils.js';
import { zConvFactor } from '../../../utils/RasterUtils.js';

/**
 * Calcola la pendenza (Slope).
 * @param {RasterGrid} dem
 * @param {object} [options]
 * @param {'horn'|'unwin'|'evansYoung'|'zevenbergenThorne'|'chu'|'jones'} [options.method='horn']
 * @param {'degrees'|'radians'|'percent'|'ratio'} [options.units='degrees']
 * @returns {RasterGrid}
 */
export function computeSlope(dem, { method = 'horn', units = 'degrees' } = {}) {
  const zFactor = zConvFactor(dem.envelope, dem.crs);
  const out = RasterGrid.like(dem, { name: `${dem.name}_slope` });

  forEachWindow3x3(dem, { zFactor, method }, (_c, _r, idx, p, q) => {
    const ratio = Math.hypot(p, q);
    if (units === 'ratio') out.data[idx] = ratio;
    else if (units === 'percent') out.data[idx] = ratio * 100;
    else if (units === 'radians') out.data[idx] = Math.atan(ratio);
    else out.data[idx] = Math.atan(ratio) * RAD_TO_DEG;
  });
  return out;
}

/**
 * Calcola orientamento (Aspect), Northwardness o Eastwardness.
 * @param {RasterGrid} dem
 * @param {object} [options]
 * @param {'horn'|'unwin'|'evansYoung'|'zevenbergenThorne'|'chu'|'jones'} [options.method='horn']
 * @param {'degrees'|'radians'|'northwardness'|'eastwardness'} [options.output='degrees']
 * @returns {RasterGrid}
 */
export function computeAspect(dem, { method = 'horn', output = 'degrees' } = {}) {
  const zFactor = zConvFactor(dem.envelope, dem.crs);
  const out = RasterGrid.like(dem, { name: `${dem.name}_${output}` });

  forEachWindow3x3(dem, { zFactor, method }, (_c, _r, idx, p, q) => {
    if (p === 0 && q === 0) {
      out.data[idx] = output === 'northwardness' || output === 'eastwardness' ? 0 : -1;
      return;
    }
    let rad = Math.PI / 2 - Math.atan2(q, -p);
    if (rad < 0) rad += 2 * Math.PI;
    if (output === 'radians') out.data[idx] = rad;
    else if (output === 'northwardness') out.data[idx] = Math.cos(rad);
    else if (output === 'eastwardness') out.data[idx] = Math.sin(rad);
    else out.data[idx] = rad * RAD_TO_DEG;
  });
  return out;
}

export default { computeSlope, computeAspect };
