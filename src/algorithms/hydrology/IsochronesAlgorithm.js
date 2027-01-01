/**
 * IsochronesAlgorithm.js
 * Porting di org.openjump.core.rasterimage.algorithms.hydrology.IsochronesAlgorithm
 * Calcola le zone isocrone (tempo di corrivazione in ore / classi) a partire dal DEM di bacino.
 */
import { RasterGrid } from '../../core/RasterGrid.js';
import { distanceToAllOutlets } from './DistanceToAllOutletsAlgorithm.js';
import { distanceToOutlet } from './DistanceToOutletAlgorithm.js';
import { timeOfConcentration } from './IsochronesUtils.js';

/**
 * @param {RasterGrid} dem
 * @param {object} [options]
 * @param {{x:number,y:number}|null} [options.outlet=null] Se omesso usa tutti gli outlet
 * @param {string} [options.equation='giandotti']
 * @param {number} [options.classes=5] Numero di fasce isocrone
 * @returns {{timeGrid: RasterGrid, isochrones: RasterGrid, tcHours: number}}
 */
export function computeIsochrones(dem, { outlet = null, equation = 'giandotti', classes = 5 } = {}) {
  const distGrid = outlet ? distanceToOutlet(dem, outlet) : distanceToAllOutlets(dem);
  const dStats = distGrid.computeStats();
  const zStats = dem.computeStats();
  const areaKm2 = (zStats.count * Math.abs(dem.cellSizeX * dem.cellSizeY)) / 1e6;
  const maxLengthKm = Math.max(0.001, dStats.max / 1000);
  const slope = (zStats.max - zStats.min) / Math.max(1, dStats.max);

  const tcHours = timeOfConcentration(equation, {
    areaKm2,
    lengthKm: maxLengthKm,
    avgElevM: zStats.mean,
    minElevM: zStats.min,
    maxElevM: zStats.max,
    slope,
  });

  const timeGrid = RasterGrid.like(dem, { name: `${dem.name}_tc_hours` });
  const isochrones = RasterGrid.like(dem, { name: `${dem.name}_isochrones` });
  const stepH = tcHours / Math.max(1, classes);

  for (let i = 0; i < distGrid.data.length; i++) {
    const d = distGrid.data[i];
    if (distGrid.isNoData(d)) continue;
    const t = (d / Math.max(1e-6, dStats.max)) * tcHours;
    timeGrid.data[i] = t;
    isochrones.data[i] = Math.min(classes, Math.max(1, Math.ceil(t / stepH)));
  }

  return { timeGrid, isochrones, tcHours };
}

export default { computeIsochrones };
