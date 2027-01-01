/**
 * HydrologicIndicesAlgorithm.js
 * Porting di org.openjump.core.rasterimage.algorithms.hydrology.HydrologicIndicesAlgorithm
 * Calcola TWI (Topographic Wetness Index), SPI (Stream Power Index) e fattore LS (RUSLE).
 */
import { computeFlowAccumD8 } from './FlowAccumD8Algorithm.js';
import { computeSlope } from '../terrain/derivates/PrimaryDerivatesAlgorithm.js';
import {
  topographicWetnessIndex,
  streamPowerIndex,
  lsFactor,
} from '../terrain/indices/TopographicIndicesAlgorithm.js';

/**
 * Calcola gli indici idrologici direttamente a partire dal DEM (riempiendo implicitamente se richiesto).
 * @param {import('../../core/RasterGrid.js').RasterGrid} dem
 * @param {object} [options]
 * @param {'twi'|'spi'|'ls'|'all'} [options.index='all']
 * @returns {object}
 */
export function computeHydrologicIndices(dem, { index = 'all' } = {}) {
  const sca = computeFlowAccumD8(dem, { mode: 'SCA' });
  const slopeDeg = computeSlope(dem, { units: 'degrees' });

  if (index === 'twi') return { twi: topographicWetnessIndex(sca, slopeDeg) };
  if (index === 'spi') return { spi: streamPowerIndex(sca, slopeDeg) };
  if (index === 'ls') return { ls: lsFactor(sca, slopeDeg) };

  return {
    sca,
    slope: slopeDeg,
    twi: topographicWetnessIndex(sca, slopeDeg),
    spi: streamPowerIndex(sca, slopeDeg),
    ls: lsFactor(sca, slopeDeg),
  };
}

export default { computeHydrologicIndices };
