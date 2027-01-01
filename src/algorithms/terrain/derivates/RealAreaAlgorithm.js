/**
 * RealAreaAlgorithm.js
 * Estratto da org.openjump.core.rasterimage.plugin.terrain.derivates.RealAreaPlugIn
 * Calcola la superficie 3D reale di ogni cella (Area2D / cos(slope)) e l'area totale.
 */
import { RasterGrid } from '../../../core/RasterGrid.js';
import { computeSlope } from './PrimaryDerivatesAlgorithm.js';

/**
 * @param {RasterGrid} dem
 * @returns {{realAreaGrid: RasterGrid, totalArea2D: number, totalArea3D: number, ratio: number}}
 */
export function computeRealArea(dem) {
  const slopeRad = computeSlope(dem, { method: 'horn', units: 'radians' });
  const out = RasterGrid.like(dem, { name: `${dem.name}_real_area` });
  const cellArea2D = Math.abs(dem.cellSizeX * dem.cellSizeY);
  let totalArea2D = 0;
  let totalArea3D = 0;

  for (let i = 0; i < dem.data.length; i++) {
    const s = slopeRad.data[i];
    if (slopeRad.isNoData(s)) continue;
    const cosS = Math.max(1e-6, Math.cos(s));
    const a3d = cellArea2D / cosS;
    out.data[i] = a3d;
    totalArea2D += cellArea2D;
    totalArea3D += a3d;
  }

  return {
    realAreaGrid: out,
    totalArea2D,
    totalArea3D,
    ratio: totalArea2D > 0 ? totalArea3D / totalArea2D : 1,
  };
}

export default { computeRealArea };
