/**
 * LandformClassificationAlgorithm.js
 * Porting di org.openjump.core.rasterimage.algorithms.terrain.landformclassification.LandformClassificationAlgorithm
 * Classificazioni morfometriche delle forme del rilievo:
 *  - Wood (1996): 6 classi (Pit, Channel, Pass, Ridge, Peak, Plane)
 *  - Herrington & Pellegrini (2000)
 *  - Dikau (1989): 9 classi da curvature plan/profile
 *  - Pennock (1987): 7 classi da slope, plan e profile curvature
 */
import { RasterGrid } from '../../../core/RasterGrid.js';
import { computeLocalMorphometry } from '../derivates/LocalMorphometryAlgorithm.js';

export function classifyWood1996(dem, { radius = 1, slopeTol = 1.0, curvTol = 0.001 } = {}) {
  const slope = computeLocalMorphometry(dem, { parameter: 'slope', radius });
  const maxC = computeLocalMorphometry(dem, { parameter: 'maxCurv', radius });
  const minC = computeLocalMorphometry(dem, { parameter: 'minCurv', radius });
  const plan = computeLocalMorphometry(dem, { parameter: 'planCurv', radius });
  const out = RasterGrid.like(dem, { name: `${dem.name}_wood` });

  // Codici: 1=Pit, 2=Channel, 3=Pass, 4=Ridge, 5=Peak, 6=Plane
  for (let i = 0; i < dem.data.length; i++) {
    const s = slope.data[i];
    if (slope.isNoData(s)) continue;
    const mx = maxC.data[i];
    const mn = minC.data[i];
    const pl = plan.data[i];
    let cls = 6;
    if (s > slopeTol) {
      if (pl > curvTol) cls = 4;      // Ridge
      else if (pl < -curvTol) cls = 2; // Channel
      else cls = 6;                    // Plane
    } else {
      if (mx > curvTol && mn > curvTol) cls = 5;       // Peak
      else if (mx > curvTol && mn < -curvTol) cls = 3; // Pass
      else if (mx < -curvTol && mn < -curvTol) cls = 1;// Pit
      else if (mx > curvTol) cls = 4;                  // Ridge
      else if (mn < -curvTol) cls = 2;                 // Channel
      else cls = 6;                                    // Plane
    }
    out.data[i] = cls;
  }
  return out;
}

export function classifyDikau1989(dem, { radius = 1, curvTol = 0.0001 } = {}) {
  const plan = computeLocalMorphometry(dem, { parameter: 'planCurv', radius });
  const prof = computeLocalMorphometry(dem, { parameter: 'profileCurv', radius });
  const out = RasterGrid.like(dem, { name: `${dem.name}_dikau` });

  // 9 classi: combinazione 3x3 segno(plan) x segno(profile)
  for (let i = 0; i < dem.data.length; i++) {
    const pl = plan.data[i];
    const pr = prof.data[i];
    if (plan.isNoData(pl) || prof.isNoData(pr)) continue;
    const sp = pl > curvTol ? 2 : pl < -curvTol ? 0 : 1;
    const sq = pr > curvTol ? 2 : pr < -curvTol ? 0 : 1;
    out.data[i] = sq * 3 + sp + 1;
  }
  return out;
}

export function classifyPennock1987(dem, { radius = 1, slopeTol = 3.0, planTol = 0.1, profTol = 0.1 } = {}) {
  const slope = computeLocalMorphometry(dem, { parameter: 'slope', radius });
  const plan = computeLocalMorphometry(dem, { parameter: 'planCurv', radius });
  const prof = computeLocalMorphometry(dem, { parameter: 'profileCurv', radius });
  const out = RasterGrid.like(dem, { name: `${dem.name}_pennock` });

  // 1=Divergent Shoulder, 2=Convergent Shoulder, 3=Divergent Backslope,
  // 4=Convergent Backslope, 5=Divergent Footslope, 6=Convergent Footslope, 7=Level
  for (let i = 0; i < dem.data.length; i++) {
    const s = slope.data[i];
    const pl = plan.data[i];
    const pr = prof.data[i];
    if (slope.isNoData(s) || plan.isNoData(pl) || prof.isNoData(pr)) continue;
    if (s <= slopeTol) { out.data[i] = 7; continue; }
    const div = pl >= planTol;
    const conv = pl <= -planTol;
    if (pr >= profTol) out.data[i] = div ? 1 : conv ? 2 : 1;
    else if (pr <= -profTol) out.data[i] = div ? 5 : conv ? 6 : 5;
    else out.data[i] = div ? 3 : conv ? 4 : 3;
  }
  return out;
}

export function classifyHerrington2000(dem, options = {}) {
  // Estende la classificazione geometrica di Wood usando soglia di curvatura scalata
  return classifyWood1996(dem, {
    radius: options.radius ?? 2,
    slopeTol: options.slopeTol ?? 2.0,
    curvTol: options.curvTol ?? 0.0005,
  });
}

/**
 * Classificazione topografica basata su confronto dei profili cardinali/diagonali (Lindsay modificato):
 * 1=Channel, 2=Pit, 3=Plane, 4=Ridge, 5=Peak. (Accorpato da ModLindsayAlgorithm.js)
 */
export function classifyModLindsay(dem, { radius = 1, threshold = 0.0 } = {}) {
  const w = dem.width;
  const h = dem.height;
  const out = RasterGrid.like(dem, { name: `${dem.name}_lindsay` });
  const pairs = [
    [[-radius, 0], [radius, 0]],
    [[0, -radius], [0, radius]],
    [[-radius, -radius], [radius, radius]],
    [[-radius, radius], [radius, -radius]],
  ];

  for (let r = radius; r < h - radius; r++) {
    for (let c = radius; c < w - radius; c++) {
      const z0 = dem.getValue(c, r);
      if (dem.isNoData(z0)) continue;
      let higherPairs = 0;
      let lowerPairs = 0;
      let valid = 0;

      for (const [[dx1, dy1], [dx2, dy2]] of pairs) {
        const z1 = dem.getValue(c + dx1, r + dy1);
        const z2 = dem.getValue(c + dx2, r + dy2);
        if (dem.isNoData(z1) || dem.isNoData(z2)) continue;
        valid++;
        if (z0 > z1 + threshold && z0 > z2 + threshold) higherPairs++;
        else if (z0 < z1 - threshold && z0 < z2 - threshold) lowerPairs++;
      }
      if (valid === 0) continue;

      if (lowerPairs >= 4) out.data[r * w + c] = 2;       // Pit
      else if (lowerPairs >= 2) out.data[r * w + c] = 1;  // Channel
      else if (higherPairs >= 4) out.data[r * w + c] = 5; // Peak
      else if (higherPairs >= 2) out.data[r * w + c] = 4; // Ridge
      else out.data[r * w + c] = 3;                       // Plane
    }
  }
  return out;
}

/**
 * Entry point unificato per le classificazioni delle forme del rilievo.
 * Metodi consigliati in UI base: 'wood'. Preset avanzati: 'dikau', 'pennock', 'herrington', 'lindsay'.
 * @param {RasterGrid} dem
 * @param {'wood'|'dikau'|'pennock'|'herrington'|'lindsay'} [method='wood']
 * @param {object} [options]
 * @returns {RasterGrid}
 */
export function classifyLandform(dem, method = 'wood', options = {}) {
  switch (method.toLowerCase()) {
    case 'dikau': return classifyDikau1989(dem, options);
    case 'pennock': return classifyPennock1987(dem, options);
    case 'herrington': return classifyHerrington2000(dem, options);
    case 'lindsay': return classifyModLindsay(dem, options);
    case 'wood':
    default: return classifyWood1996(dem, options);
  }
}

export default {
  classifyLandform,
  classifyWood1996,
  classifyDikau1989,
  classifyPennock1987,
  classifyHerrington2000,
  classifyModLindsay,
};
