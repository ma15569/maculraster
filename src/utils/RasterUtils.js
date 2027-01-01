/**
 * RasterUtils.js
 * Porting di org.openjump.core.rasterimage.utils.RasterUtils
 *
 * FIX rispetto al Java originale:
 * `isSpatiallyConsistentWith` confronta ora le coordinate numeriche degli inviluppi
 * con una tolleranza epsilon invece del confronto tra riferimenti oggetto.
 */
import { RasterGrid } from '../core/RasterGrid.js';
import { WorldGridConverter } from '../converter/WorldGridConverter.js';
import { pointInPolygon } from './VectorUtils.js';
import { isBinaryData, doesContainNegativeData, doesContainFractionalData, countUniqueValues } from './DataUtils.js';

export function isGeographicByEnvelope(envelope) {
  return (
    envelope.minX >= -180.5 &&
    envelope.maxX <= 180.5 &&
    envelope.minY >= -90.5 &&
    envelope.maxY <= 90.5 &&
    envelope.maxX - envelope.minX <= 360.5 &&
    envelope.maxY - envelope.minY <= 180.5
  );
}

const GEOGRAPHIC_CRS = /^EPSG:(4326|4269|4258|4140|4617)$/i;
const WEB_MERCATOR_CRS = /^EPSG:3857$/i;

export function isWebMercatorCrs(crs = null) {
  return Boolean(crs && WEB_MERCATOR_CRS.test(String(crs).trim()));
}

export function isGeographicCrs(envelope, crs = null) {
  if (crs) {
    const clean = String(crs).trim();
    if (WEB_MERCATOR_CRS.test(clean)) return false;
    return GEOGRAPHIC_CRS.test(clean);
  }
  return isGeographicByEnvelope(envelope);
}

/**
 * Calcola il fattore di conversione verticale (Z-factor) rispetto al sistema di riferimento.
 * - Se `crs` è fornito e geografico (es. EPSG:4326): converte gradi in metri.
 * - Se `crs` è Web Mercator (EPSG:3857): corregge il fattore di scala Mercatore con cos(lat).
 * - Se `crs` è fornito e proiettato metrico (es. EPSG:32632): restituisce 1.0 (evita falsi positivi su DEM piccoli vicini a 0,0).
 * - Se `crs` è null/assente: fallback euristico sull'inviluppo.
 * @param {{minX:number,minY:number,maxX:number,maxY:number}} envelope
 * @param {string|null} [crs=null]
 */
export function zConvFactor(envelope, crs = null) {
  if (isWebMercatorCrs(crs)) {
    const midY = (envelope.minY + envelope.maxY) * 0.5;
    const latRad = 2 * Math.atan(Math.exp(midY / 6378137)) - Math.PI / 2;
    return Math.max(1e-6, Math.cos(latRad));
  }
  if (!isGeographicCrs(envelope, crs)) {
    return 1.0;
  }

  const midLatRad = ((envelope.minY + envelope.maxY) * 0.5) * (Math.PI / 180);
  const metersPerDeg = 111320 * Math.cos(midLatRad);
  return metersPerDeg > 1e-6 ? 1.0 / metersPerDeg : 1.0;
}

export function isSpatiallyConsistentWith(gridA, gridB, eps = 1e-6) {
  if (gridA.width !== gridB.width || gridA.height !== gridB.height) return false;
  return (
    Math.abs(gridA.envelope.minX - gridB.envelope.minX) <= eps &&
    Math.abs(gridA.envelope.minY - gridB.envelope.minY) <= eps &&
    Math.abs(gridA.envelope.maxX - gridB.envelope.maxX) <= eps &&
    Math.abs(gridA.envelope.maxY - gridB.envelope.maxY) <= eps
  );
}

export function areSpatiallyConsistent(grids, eps = 1e-6) {
  if (!grids || grids.length <= 1) return true;
  const ref = grids[0];
  for (let i = 1; i < grids.length; i++) {
    if (!isSpatiallyConsistentWith(ref, grids[i], eps)) return false;
  }
  return true;
}

export function rasterToArray(grid, band = 0) {
  const buf = grid.getBand(band);
  const vals = [];
  for (let i = 0; i < buf.length; i++) {
    const v = buf[i];
    if (!grid.isNoData(v)) vals.push(v);
  }
  return vals;
}

export function rasterToUniqueValues(grid, band = 0, limit = 10000) {
  const { map } = countUniqueValues(grid, band, limit);
  return Array.from(map.keys()).sort((a, b) => a - b);
}

export function isBinaryRaster(grid, band = 0) {
  return isBinaryData(grid, band);
}

export function isCategoricalRaster(grid, band = 0, maxClasses = 32) {
  if (doesContainFractionalData(grid, band)) return false;
  const { count, overflow } = countUniqueValues(grid, band, maxClasses);
  return !overflow && count <= maxClasses;
}

/**
 * Ritaglia o maschera un raster rispetto a un poligono { outer, holes? } o array di punti.
 * @param {RasterGrid} grid
 * @param {Array<{x:number,y:number}>|{outer:Array,holes?:Array[]}} polygon
 * @param {boolean} [invert=false] Se true, mantiene le celle esterne (erase)
 * @returns {RasterGrid}
 */
export function clipRasterToPolygon(grid, polygon, invert = false) {
  const out = RasterGrid.like(grid, { name: `${grid.name}_clipped` });
  const conv = new WorldGridConverter(grid);
  for (let r = 0; r < grid.height; r++) {
    for (let c = 0; c < grid.width; c++) {
      const { x, y } = conv.getWorldCoordsFromGridCoords(c, r);
      const inside = pointInPolygon(x, y, polygon);
      const keep = invert ? !inside : inside;
      out.setValue(c, r, keep ? grid.getValue(c, r) : grid.noData);
    }
  }
  return out;
}

/**
 * Calcola l'inviluppo di intersezione tra più RasterGrid.
 */
export function intersectEnvelopes(grids) {
  let minX = -Infinity, minY = -Infinity, maxX = Infinity, maxY = Infinity;
  for (const g of grids) {
    if (g.envelope.minX > minX) minX = g.envelope.minX;
    if (g.envelope.minY > minY) minY = g.envelope.minY;
    if (g.envelope.maxX < maxX) maxX = g.envelope.maxX;
    if (g.envelope.maxY < maxY) maxY = g.envelope.maxY;
  }
  if (minX >= maxX || minY >= maxY) return null;
  return { minX, minY, maxX, maxY };
}

/**
 * Calcola l'inviluppo di unione tra più RasterGrid.
 */
export function unionEnvelopes(grids) {
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const g of grids) {
    if (g.envelope.minX < minX) minX = g.envelope.minX;
    if (g.envelope.minY < minY) minY = g.envelope.minY;
    if (g.envelope.maxX > maxX) maxX = g.envelope.maxX;
    if (g.envelope.maxY > maxY) maxY = g.envelope.maxY;
  }
  return { minX, minY, maxX, maxY };
}

export { doesContainNegativeData, doesContainFractionalData };

export default {
  isGeographicByEnvelope,
  isWebMercatorCrs,
  isGeographicCrs,
  zConvFactor,
  isSpatiallyConsistentWith,
  areSpatiallyConsistent,
  rasterToArray,
  rasterToUniqueValues,
  isBinaryRaster,
  isCategoricalRaster,
  clipRasterToPolygon,
  intersectEnvelopes,
  unionEnvelopes,
  doesContainNegativeData,
  doesContainFractionalData,
};
