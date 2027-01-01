/**
 * MathUtils.js
 * Porting di org.openjump.core.rasterimage.utils.MathUtils
 * Costanti di conversione unità, funzioni statistiche, kernel, azimuth e funzione erf.
 */
import { sum, mean, variance, stdDev } from '../core/stats.js';

export const M_TO_CM = 100.0;
export const M_TO_MM = 1000.0;
export const M_TO_KM = 0.001;
export const M_TO_FEET = 3.280839895013123;
export const M_TO_YARD = 1.0936132983377078;
export const M_TO_MILE = 0.000621371192237334;
export const SQM_TO_SQKM = 1e-6;
export const SQM_TO_HA = 1e-4;
export const SQM_TO_ACRE = 0.0002471053814671653;
export const RAD_TO_DEG = 180.0 / Math.PI;
export const DEG_TO_RAD = Math.PI / 180.0;
export const SQRT2 = Math.SQRT2;

export function toDegrees(rad) {
  return rad * RAD_TO_DEG;
}

export function toRadians(deg) {
  return deg * DEG_TO_RAD;
}

export function roundTo(value, decimals = 2) {
  if (!Number.isFinite(value)) return value;
  const f = Math.pow(10, decimals);
  return Math.round(value * f) / f;
}

/**
 * Converte numero double in stringa formattata.
 */
export function d2s(value, decimals = 4) {
  if (!Number.isFinite(value)) return 'NaN';
  return Number(value.toFixed(decimals)).toString();
}

/**
 * Funzione errore Gaussiana erf(x) (approssimazione Abramowitz-Stegun 7.1.26).
 * @param {number} x
 * @returns {number}
 */
export function erf(x) {
  const sign = x >= 0 ? 1 : -1;
  const ax = Math.abs(x);
  const a1 = 0.254829592;
  const a2 = -0.284496736;
  const a3 = 1.421413741;
  const a4 = -1.453152027;
  const a5 = 1.061405429;
  const p = 0.3275911;
  const t = 1.0 / (1.0 + p * ax);
  const y = 1.0 - (((((a5 * t + a4) * t + a3) * t + a2) * t + a1) * t) * Math.exp(-ax * ax);
  return sign * y;
}

/**
 * Calcola l'azimut geografico (0=Nord, 90=Est, 180=Sud, 270=Ovest) in gradi tra due punti.
 */
export function azimuth(x1, y1, x2, y2) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  if (dx === 0 && dy === 0) return -1;
  let deg = Math.atan2(dx, dy) * RAD_TO_DEG;
  if (deg < 0) deg += 360;
  return deg;
}

/**
 * Distanza euclidea 2D.
 */
export function distance2D(x1, y1, x2, y2) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  return Math.sqrt(dx * dx + dy * dy);
}

/**
 * Distanza euclidea 3D.
 */
export function distance3D(x1, y1, z1, x2, y2, z2) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const dz = z2 - z1;
  return Math.sqrt(dx * dx + dy * dy + dz * dz);
}

/**
 * Valore di un kernel di stima della densità (KDE).
 * @param {number} u Distanza normalizzata |d / bandwidth|
 * @param {'gaussian'|'epanechnikov'|'quartic'|'triweight'|'triangular'|'uniform'|'cosine'|'silverman'} type
 */
export function kernelValue(u, type = 'quartic') {
  const au = Math.abs(u);
  switch (type.toLowerCase()) {
    case 'uniform':
      return au <= 1 ? 0.5 : 0;
    case 'triangular':
      return au <= 1 ? 1 - au : 0;
    case 'epanechnikov':
      return au <= 1 ? 0.75 * (1 - u * u) : 0;
    case 'quartic':
    case 'biweight':
      return au <= 1 ? (15 / 16) * Math.pow(1 - u * u, 2) : 0;
    case 'triweight':
      return au <= 1 ? (35 / 32) * Math.pow(1 - u * u, 3) : 0;
    case 'cosine':
      return au <= 1 ? (Math.PI / 4) * Math.cos((Math.PI / 2) * u) : 0;
    case 'gaussian':
      return (1 / Math.sqrt(2 * Math.PI)) * Math.exp(-0.5 * u * u);
    case 'silverman':
      return 0.5 * Math.exp(-au / SQRT2) * Math.sin(au / SQRT2 + Math.PI / 4);
    default:
      return au <= 1 ? (3 / Math.PI) * Math.pow(1 - u * u, 2) : 0;
  }
}

/**
 * Fattore di conversione lunghezza da metri.
 */
export function metersConversionFactor(unit = 'm') {
  switch (unit.toLowerCase()) {
    case 'cm': return M_TO_CM;
    case 'mm': return M_TO_MM;
    case 'km': return M_TO_KM;
    case 'ft':
    case 'feet': return M_TO_FEET;
    case 'yd':
    case 'yard': return M_TO_YARD;
    case 'mi':
    case 'mile': return M_TO_MILE;
    case 'm':
    default: return 1.0;
  }
}

export { sum, mean, variance, stdDev };

export function fit(value, min, max) {
  if (value < min) return min;
  if (value > max) return max;
  return value;
}

export const MathUtils = {
  M_TO_CM,
  M_TO_MM,
  M_TO_KM,
  M_TO_FEET,
  M_TO_YARD,
  M_TO_MILE,
  SQM_TO_SQKM,
  SQM_TO_HA,
  SQM_TO_ACRE,
  RAD_TO_DEG,
  DEG_TO_RAD,
  SQRT2,
  toDegrees,
  toRadians,
  roundTo,
  d2s,
  erf,
  azimuth,
  distance2D,
  distance3D,
  kernelValue,
  metersConversionFactor,
  sum,
  mean,
  variance,
  stdDev,
  fit,
};

export default MathUtils;
