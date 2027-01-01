/**
 * ZonalStatisticsAlgorithm.js
 * Porting di org.openjump.core.rasterimage.algorithms.overlaytools.ZonalStatisticsAlgorithm
 * Riutilizza `summarize` dal modulo unico `core/stats.js`.
 */
import { summarize } from '../../core/stats.js';
import { isSpatiallyConsistentWith, clipRasterToPolygon } from '../../utils/RasterUtils.js';

/**
 * Statistiche zonali basate su un raster delle zone.
 * @param {import('../../core/RasterGrid.js').RasterGrid} valueGrid
 * @param {import('../../core/RasterGrid.js').RasterGrid} zoneGrid
 */
export function zonalStatisticsByRaster(valueGrid, zoneGrid) {
  if (!isSpatiallyConsistentWith(valueGrid, zoneGrid)) {
    throw new Error('Raster valori e raster zone devono essere spazialmente coerenti.');
  }
  const buckets = new Map();
  for (let i = 0; i < valueGrid.data.length; i++) {
    const z = zoneGrid.data[i];
    const v = valueGrid.data[i];
    if (zoneGrid.isNoData(z) || valueGrid.isNoData(v)) continue;
    if (!buckets.has(z)) buckets.set(z, []);
    buckets.get(z).push(v);
  }
  return Array.from(buckets.entries())
    .sort((a, b) => a[0] - b[0])
    .map(([zone, values]) => ({ zone, ...summarize(values) }));
}

/**
 * Statistiche zonali basate su poligoni vettoriali [{ id, polygon }].
 */
export function zonalStatisticsByPolygons(valueGrid, zones) {
  return zones.map(({ id, polygon }) => {
    const clipped = clipRasterToPolygon(valueGrid, polygon, false);
    const values = [];
    for (let i = 0; i < clipped.data.length; i++) {
      const v = clipped.data[i];
      if (!clipped.isNoData(v)) values.push(v);
    }
    return { zone: id, ...summarize(values) };
  });
}

export default { zonalStatisticsByRaster, zonalStatisticsByPolygons };
