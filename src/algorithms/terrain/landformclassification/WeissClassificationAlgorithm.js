/**
 * WeissClassificationAlgorithm.js
 * Porting di org.openjump.core.rasterimage.algorithms.terrain.landformclassification.WeissClassificationAlgorithm
 * Classificazione TPI di Weiss (2001):
 *  - 6 classi di posizione di versante (Slope Position)
 *  - 10 classi di forme del rilievo (Landform Classification da piccolo e grande raggio TPI)
 */
import { RasterGrid } from '../../../core/RasterGrid.js';
import { topographicPositionIndex } from '../indices/TopographicIndicesAlgorithm.js';
import { computeSlope } from '../derivates/PrimaryDerivatesAlgorithm.js';

function standardize(grid) {
  const st = grid.computeStats();
  const sd = st.stdDev || 1;
  const out = RasterGrid.like(grid, { name: `${grid.name}_z` });
  for (let i = 0; i < grid.data.length; i++) {
    const v = grid.data[i];
    if (!grid.isNoData(v)) out.data[i] = (v - st.mean) / sd;
  }
  return out;
}

/**
 * 6 classi Slope Position di Weiss (2001).
 */
export function classifyWeiss6(dem, { radius = 3, flatSlopeDeg = 5 } = {}) {
  const tpiZ = standardize(topographicPositionIndex(dem, radius));
  const slope = computeSlope(dem, { units: 'degrees' });
  const out = RasterGrid.like(dem, { name: `${dem.name}_weiss6` });

  // 1=Valley, 2=Lower Slope, 3=Flat Slope, 4=Middle Slope, 5=Upper Slope, 6=Ridge
  for (let i = 0; i < dem.data.length; i++) {
    const t = tpiZ.data[i];
    const s = slope.data[i];
    if (tpiZ.isNoData(t) || slope.isNoData(s)) continue;
    if (t > 1.0) out.data[i] = 6;
    else if (t > 0.5) out.data[i] = 5;
    else if (t >= -0.5) out.data[i] = s <= flatSlopeDeg ? 3 : 4;
    else if (t >= -1.0) out.data[i] = 2;
    else out.data[i] = 1;
  }
  return out;
}

/**
 * 10 classi Landform di Weiss (2001) con TPI a piccola e grande scala.
 */
export function classifyWeiss10(dem, { smallRadius = 2, largeRadius = 8, flatSlopeDeg = 5 } = {}) {
  const sZ = standardize(topographicPositionIndex(dem, smallRadius));
  const lZ = standardize(topographicPositionIndex(dem, largeRadius));
  const slope = computeSlope(dem, { units: 'degrees' });
  const out = RasterGrid.like(dem, { name: `${dem.name}_weiss10` });

  for (let i = 0; i < dem.data.length; i++) {
    const st = sZ.data[i];
    const lt = lZ.data[i];
    const sl = slope.data[i];
    if (sZ.isNoData(st) || lZ.isNoData(lt) || slope.isNoData(sl)) continue;

    if (st <= -1 && lt <= -1) out.data[i] = 1;            // Canyon / incised stream
    else if (st <= -1 && lt > -1 && lt < 1) out.data[i] = 2; // Midslope drainage
    else if (st <= -1 && lt >= 1) out.data[i] = 3;        // Upland drainage
    else if (st > -1 && st < 1 && lt <= -1) out.data[i] = 4; // U-shaped valley
    else if (st > -1 && st < 1 && lt > -1 && lt < 1) {
      out.data[i] = sl <= flatSlopeDeg ? 5 : 6;           // 5=Plain, 6=Open slope
    } else if (st > -1 && st < 1 && lt >= 1) out.data[i] = 7; // Upper slope / mesa
    else if (st >= 1 && lt <= -1) out.data[i] = 8;        // Local ridge in valley
    else if (st >= 1 && lt > -1 && lt < 1) out.data[i] = 9; // Midslope ridge
    else out.data[i] = 10;                                // Mountain top / high ridge
  }
  return out;
}

export default { classifyWeiss6, classifyWeiss10 };
