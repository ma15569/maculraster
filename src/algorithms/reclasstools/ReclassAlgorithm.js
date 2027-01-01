/**
 * ReclassAlgorithm.js
 * Porting di org.openjump.core.rasterimage.algorithms.reclasstools.ReclassAlgorithm
 * Riclassificazione raster basata su oggetti regola serializzabili `{ min, max, newValue, label, color }`
 * (rimossa la classe separata TableValue.js).
 */
import { RasterGrid } from '../../core/RasterGrid.js';
import { rasterToArray } from '../../utils/RasterUtils.js';
import { splitLines } from '../../utils/StringUtils.js';

function matchesRule(rule, value, includeMin = true, includeMax = true) {
  const lowOk = includeMin ? value >= rule.min : value > rule.min;
  const highOk = includeMax ? value <= rule.max : value < rule.max;
  return lowOk && highOk;
}

/**
 * Applica una tabella di riclassificazione a un RasterGrid.
 * @param {RasterGrid} grid
 * @param {Array<{min:number,max:number,newValue:number,label?:string,color?:string}>} rules
 * @param {object} [options]
 * @param {number} [options.defaultValue=grid.noData] Valore per celle non coperte da regole
 * @param {number} [options.band=0]
 * @returns {RasterGrid}
 */
export function reclassify(grid, rules, { defaultValue = grid.noData, band = 0 } = {}) {
  const out = RasterGrid.like(grid, { name: `${grid.name}_reclass` });
  const src = grid.getBand(band);
  const dst = out.data;

  for (let i = 0; i < src.length; i++) {
    const v = src[i];
    if (grid.isNoData(v)) {
      dst[i] = grid.noData;
      continue;
    }
    let assigned = defaultValue;
    for (let k = 0; k < rules.length; k++) {
      const isLast = k === rules.length - 1;
      if (matchesRule(rules[k], v, true, isLast)) {
        assigned = rules[k].newValue;
        break;
      }
    }
    dst[i] = assigned;
  }
  return out;
}

/**
 * Genera regole ad intervalli uguali.
 * Le palette cromatiche sono opzionali e gestite esternamente dall'applicazione host.
 * @param {RasterGrid} grid
 * @param {number} [classes=5]
 * @param {string[]|null} [colors=null]
 */
export function buildEqualIntervalRules(grid, classes = 5, colors = null) {
  const stats = grid.computeStats();
  const step = (stats.max - stats.min) / classes;
  return Array.from({ length: classes }, (_, i) => {
    const lo = stats.min + i * step;
    const hi = i === classes - 1 ? stats.max : lo + step;
    return {
      min: lo,
      max: hi,
      newValue: i + 1,
      label: `${lo.toFixed(2)} - ${hi.toFixed(2)}`,
      color: Array.isArray(colors) ? (colors[i] ?? null) : null,
    };
  });
}

/**
 * Genera regole per quantili.
 * @param {RasterGrid} grid
 * @param {number} [classes=5]
 * @param {string[]|null} [colors=null]
 */
export function buildQuantileRules(grid, classes = 5, colors = null) {
  const vals = rasterToArray(grid).sort((a, b) => a - b);
  if (vals.length === 0) return [];
  const rules = [];
  for (let i = 0; i < classes; i++) {
    const lo = vals[Math.floor((i / classes) * vals.length)];
    const hi = i === classes - 1 ? vals[vals.length - 1] : vals[Math.floor(((i + 1) / classes) * vals.length)];
    rules.push({
      min: lo,
      max: hi,
      newValue: i + 1,
      label: `${lo.toFixed(2)} - ${hi.toFixed(2)}`,
      color: Array.isArray(colors) ? (colors[i] ?? null) : null,
    });
  }
  return rules;
}

/**
 * Parsing di una tabella di riclassificazione CSV (`min,max,newValue,label,color`).
 */
export function parseReclassCSV(csvText) {
  const rules = [];
  for (const line of splitLines(csvText)) {
    const clean = line.trim();
    if (!clean || clean.startsWith('#')) continue;
    const parts = clean.split(/[,;]/);
    const min = parseFloat(parts[0]);
    const max = parseFloat(parts[1]);
    const newValue = parseFloat(parts[2]);
    if (Number.isFinite(min) && Number.isFinite(max) && Number.isFinite(newValue)) {
      rules.push({
        min,
        max,
        newValue,
        label: parts[3]?.trim() ?? '',
        color: parts[4]?.trim() ?? '#888888',
      });
    }
  }
  return rules;
}

export default { reclassify, buildEqualIntervalRules, buildQuantileRules, parseReclassCSV };
