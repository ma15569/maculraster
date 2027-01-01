/**
 * HillShadeAlgorithm.js
 * Porting di org.openjump.core.rasterimage.algorithms.lightning.HillShadeAlgorithm
 * Riutilizza `forEachWindow3x3` da `core/window.js` (zero duplicazione Horn 3x3) e `zConvFactor(envelope, crs)`.
 */
import { RasterGrid } from '../../core/RasterGrid.js';
import { forEachWindow3x3 } from '../../core/window.js';
import { DEG_TO_RAD } from '../../utils/MathUtils.js';
import { zConvFactor } from '../../utils/RasterUtils.js';

/**
 * @param {RasterGrid} dem
 * @param {object} [options]
 * @param {number} [options.azimuth=315] Azimut luce in gradi (0 = Nord, senso orario)
 * @param {number} [options.altitude=45] Elevazione luce sopra l'orizzonte in gradi
 * @param {number} [options.exaggeration=1] Fattore di esagerazione verticale
 * @returns {RasterGrid} Valori 0..255
 */
export function computeHillShade(dem, { azimuth = 315, altitude = 45, exaggeration = 1 } = {}) {
  const zFactor = zConvFactor(dem.envelope, dem.crs) * exaggeration;
  const out = RasterGrid.like(dem, { name: `${dem.name}_hillshade`, noData: -1 });

  const zenithRad = (90 - altitude) * DEG_TO_RAD;
  const azimuthMathRad = (360 - azimuth + 90) * DEG_TO_RAD;
  const cosZ = Math.cos(zenithRad);
  const sinZ = Math.sin(zenithRad);

  forEachWindow3x3(dem, { zFactor, method: 'horn' }, (_c, _r, idx, dzdx, dzdy) => {
    const slopeRad = Math.atan(Math.hypot(dzdx, dzdy));
    let aspectRad = Math.atan2(dzdy, -dzdx);
    if (aspectRad < 0) aspectRad += 2 * Math.PI;
    const shade = 255 * (cosZ * Math.cos(slopeRad) + sinZ * Math.sin(slopeRad) * Math.cos(azimuthMathRad - aspectRad));
    out.data[idx] = Math.max(0, Math.min(255, Math.round(shade)));
  });

  return out;
}

export default { computeHillShade };
