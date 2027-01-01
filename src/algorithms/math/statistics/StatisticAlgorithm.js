/**
 * StatisticAlgorithm.js
 * Porting di org.openjump.core.rasterimage.algorithms.math.statistics.StatisticAlgorithm
 * Algoritmi: Kappa Index, Cross Tabulation, Kolmogorov-Smirnov Normality, Crispness Index,
 * Paired/Unpaired t-Test, Correlazioni (Pearson, Spearman, Kendall).
 *
 * FIX rispetto al Java originale:
 * - Separati correttamente `crossTabulation` e `pairedTTest` (nel Java erano invertiti).
 * - Corretto il calcolo di `imageAverage = imageTotal / imageN` in `crispnessIndex`.
 */
import { isSpatiallyConsistentWith } from '../../../utils/RasterUtils.js';
import { mean, variance, stdDev } from './StatisticsMath.js';
import { betai, pearson, spearman, kendallTau } from './StatisticsCoefficients.js';

function collectPairs(gridA, gridB) {
  if (!isSpatiallyConsistentWith(gridA, gridB)) {
    throw new Error('I raster di input devono avere la stessa estensione e risoluzione.');
  }
  const a = [], b = [];
  for (let i = 0; i < gridA.data.length; i++) {
    const va = gridA.data[i];
    const vb = gridB.data[i];
    if (!gridA.isNoData(va) && !gridB.isNoData(vb)) {
      a.push(va);
      b.push(vb);
    }
  }
  return { a, b };
}

export function crossTabulation(gridA, gridB) {
  const { a, b } = collectPairs(gridA, gridB);
  const classesA = Array.from(new Set(a)).sort((x, y) => x - y);
  const classesB = Array.from(new Set(b)).sort((x, y) => x - y);
  const idxA = new Map(classesA.map((v, i) => [v, i]));
  const idxB = new Map(classesB.map((v, i) => [v, i]));
  const matrix = Array.from({ length: classesA.length }, () => new Array(classesB.length).fill(0));
  for (let i = 0; i < a.length; i++) {
    matrix[idxA.get(a[i])][idxB.get(b[i])]++;
  }
  return { classesA, classesB, matrix, total: a.length };
}

export function kappaIndex(gridA, gridB) {
  const { classesA, classesB, matrix, total } = crossTabulation(gridA, gridB);
  const all = Array.from(new Set([...classesA, ...classesB])).sort((x, y) => x - y);
  const idxA = new Map(classesA.map((v, i) => [v, i]));
  const idxB = new Map(classesB.map((v, i) => [v, i]));
  let po = 0, pe = 0;
  for (const cls of all) {
    const r = idxA.get(cls);
    const c = idxB.get(cls);
    if (r !== undefined && c !== undefined) po += matrix[r][c];
    const rowSum = r !== undefined ? matrix[r].reduce((s, v) => s + v, 0) : 0;
    const colSum = c !== undefined ? matrix.reduce((s, row) => s + row[c], 0) : 0;
    pe += (rowSum / total) * (colSum / total);
  }
  const Po = total > 0 ? po / total : 0;
  const kappa = 1 - pe !== 0 ? (Po - pe) / (1 - pe) : 1;
  return { kappa, overallAccuracy: Po, expectedAgreement: pe, total };
}

export function pairedTTest(gridA, gridB) {
  const { a, b } = collectPairs(gridA, gridB);
  const n = a.length;
  if (n < 2) throw new Error('Servono almeno 2 coppie valide per il test t.');
  const diffs = a.map((v, i) => v - b[i]);
  const meanDiff = mean(diffs);
  const sdDiff = stdDev(diffs, true);
  const se = sdDiff / Math.sqrt(n);
  const t = se !== 0 ? meanDiff / se : 0;
  const df = n - 1;
  const pValue = betai(0.5 * df, 0.5, df / (df + t * t));
  return { n, df, meanDiff, sdDiff, tStatistic: t, pValue };
}

export function unpairedTTest(gridA, gridB) {
  const a = [], b = [];
  for (const v of gridA.data) if (!gridA.isNoData(v)) a.push(v);
  for (const v of gridB.data) if (!gridB.isNoData(v)) b.push(v);
  const na = a.length, nb = b.length;
  const ma = mean(a), mb = mean(b);
  const va = variance(a, true), vb = variance(b, true);
  const se = Math.sqrt(va / na + vb / nb);
  const t = se !== 0 ? (ma - mb) / se : 0;
  const num = Math.pow(va / na + vb / nb, 2);
  const den = Math.pow(va / na, 2) / (na - 1) + Math.pow(vb / nb, 2) / (nb - 1);
  const df = den !== 0 ? num / den : na + nb - 2;
  const pValue = betai(0.5 * df, 0.5, df / (df + t * t));
  return { na, nb, meanA: ma, meanB: mb, varA: va, varB: vb, df, tStatistic: t, pValue };
}

export function crispnessIndex(grid) {
  let imageTotal = 0;
  let imageN = 0;
  for (const v of grid.data) {
    if (!grid.isNoData(v)) { imageTotal += v; imageN++; }
  }
  if (imageN === 0) return { crispness: NaN, mean: NaN };
  const imageAverage = imageTotal / imageN; // FIX: mancava nel sorgente Java
  let s = 0;
  for (const v of grid.data) {
    if (!grid.isNoData(v)) s += Math.abs(v - imageAverage);
  }
  return { crispness: s / imageN, mean: imageAverage, count: imageN };
}

export function correlationAnalysis(gridA, gridB) {
  const { a, b } = collectPairs(gridA, gridB);
  const r = pearson(a, b);
  return {
    n: a.length,
    pearson: r,
    r2: r * r,
    spearman: spearman(a, b),
    kendallTau: a.length <= 2000 ? kendallTau(a, b) : NaN,
  };
}

export default {
  crossTabulation,
  kappaIndex,
  pairedTTest,
  unpairedTTest,
  crispnessIndex,
  correlationAnalysis,
};
