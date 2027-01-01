/**
 * DataUtils.js
 * Porting di org.openjump.core.rasterimage.utils.DataUtils
 * Ispezione tipi di dato, valori unici, classi e istogrammi per RasterGrid (senza dipendenze cromatiche/UI).
 */

export function countUniqueValues(grid, band = 0, limit = 10000) {
  const buf = grid.getBand(band);
  const map = new Map();
  for (let i = 0; i < buf.length; i++) {
    const v = buf[i];
    if (grid.isNoData(v)) continue;
    map.set(v, (map.get(v) ?? 0) + 1);
    if (map.size > limit) return { count: map.size, overflow: true, map };
  }
  return { count: map.size, overflow: false, map };
}

export function buildHistogram(grid, bins = 64, band = 0) {
  const stats = grid.computeStats(band);
  if (!Number.isFinite(stats.min) || stats.count === 0) {
    return { bins: [], min: NaN, max: NaN, count: 0 };
  }
  const range = stats.max - stats.min || 1;
  const counts = new Array(bins).fill(0);
  const buf = grid.getBand(band);
  for (let i = 0; i < buf.length; i++) {
    const v = buf[i];
    if (grid.isNoData(v)) continue;
    let b = Math.floor(((v - stats.min) / range) * bins);
    if (b >= bins) b = bins - 1;
    if (b < 0) b = 0;
    counts[b]++;
  }
  const step = range / bins;
  const entries = counts.map((count, i) => ({
    index: i,
    min: stats.min + i * step,
    max: stats.min + (i + 1) * step,
    center: stats.min + (i + 0.5) * step,
    count,
    frequency: count / stats.count,
  }));
  return { bins: entries, min: stats.min, max: stats.max, count: stats.count };
}

export function buildClassesTable(grid, band = 0) {
  const { map } = countUniqueValues(grid, band, 256);
  const values = Array.from(map.keys()).sort((a, b) => a - b);
  return values.map((value) => ({
    value,
    count: map.get(value),
  }));
}

export function isBinaryData(grid, band = 0) {
  const { map, overflow } = countUniqueValues(grid, band, 3);
  if (overflow) return false;
  return map.size <= 2;
}

export function doesContainNegativeData(grid, band = 0) {
  const buf = grid.getBand(band);
  for (let i = 0; i < buf.length; i++) {
    const v = buf[i];
    if (!grid.isNoData(v) && v < 0) return true;
  }
  return false;
}

export function doesContainFractionalData(grid, band = 0) {
  const buf = grid.getBand(band);
  for (let i = 0; i < buf.length; i++) {
    const v = buf[i];
    if (!grid.isNoData(v) && Math.abs(v - Math.trunc(v)) > 1e-6) return true;
  }
  return false;
}

export default {
  countUniqueValues,
  buildHistogram,
  buildClassesTable,
  isBinaryData,
  doesContainNegativeData,
  doesContainFractionalData,
};
