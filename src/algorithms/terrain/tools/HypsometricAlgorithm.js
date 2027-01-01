/**
 * HypsometricAlgorithm.js
 * Porting di org.openjump.core.rasterimage.algorithms.terrain.tools.HypsometricAlgorithm
 * Calcola curva ipsometrica assoluta e adimensionale, integrale ipsometrico,
 * aree 2D/3D e statistiche di quota/pendenza del bacino.
 */
import { computeRealArea } from '../derivates/RealAreaAlgorithm.js';
import { computeSlope } from '../derivates/PrimaryDerivatesAlgorithm.js';

/**
 * @param {import('../../../core/RasterGrid.js').RasterGrid} dem
 * @param {object} [options]
 * @param {number} [options.bins=50]
 */
export function computeHypsometry(dem, { bins = 50 } = {}) {
  const stats = dem.computeStats();
  if (!Number.isFinite(stats.min) || stats.count === 0) {
    throw new Error('DEM privo di celle valide.');
  }
  const range = stats.max - stats.min || 1;
  const counts = new Float64Array(bins);
  const cellArea = Math.abs(dem.cellSizeX * dem.cellSizeY);

  for (let i = 0; i < dem.data.length; i++) {
    const z = dem.data[i];
    if (dem.isNoData(z)) continue;
    let b = Math.floor(((z - stats.min) / range) * bins);
    if (b >= bins) b = bins - 1;
    if (b < 0) b = 0;
    counts[b]++;
  }

  // Cumulativa dall'alto verso il basso (frazione area sopra quota h)
  const curve = [];
  let cumAbove = 0;
  let integral = 0;
  for (let b = bins - 1; b >= 0; b--) {
    cumAbove += counts[b];
    const relArea = cumAbove / stats.count;
    const elev = stats.min + ((b + 0.5) / bins) * range;
    const relElev = (elev - stats.min) / range;
    curve.push({ elevation: elev, relativeElevation: relElev, areaAbove: cumAbove * cellArea, relativeArea: relArea });
    integral += relElev * (counts[b] / stats.count);
  }

  const area = computeRealArea(dem);
  const slopeStats = computeSlope(dem, { units: 'degrees' }).computeStats();

  return {
    minElevation: stats.min,
    maxElevation: stats.max,
    meanElevation: stats.mean,
    elevationRelief: range,
    hypsometricIntegral: integral,
    area2D: area.totalArea2D,
    area3D: area.totalArea3D,
    areaRatio: area.ratio,
    slope: {
      min: slopeStats.min,
      mean: slopeStats.mean,
      max: slopeStats.max,
    },
    curve,
  };
}

export default { computeHypsometry };
