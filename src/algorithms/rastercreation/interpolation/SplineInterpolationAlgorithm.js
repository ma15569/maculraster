/**
 * SplineInterpolationAlgorithm.js
 * Porting di org.openjump.core.rasterimage.algorithms.rastercreation.interpolation.SplineInterpolationAlgorithm
 * Thin-Plate Spline (TPS) con risoluzione lineare tramite eliminazione di Gauss.
 */
import { RasterGrid } from '../../../core/RasterGrid.js';
import { solveLinearSystem } from '../../../core/matrix.js';

function tpsKernel(r2, tension = 0) {
  if (r2 <= 1e-12) return tension;
  return r2 * Math.log(Math.sqrt(r2));
}

/**
 * @param {Array<{x:number,y:number,z:number}>} points Campione punti (consigliato eseguire in Web Worker; default maxPoints = 500)
 * @param {{minX:number,minY:number,maxX:number,maxY:number}} envelope
 * @param {object} [options]
 * @param {number} [options.cellSize=10]
 * @param {number} [options.regularization=0.01] Parametro di regolarizzazione (smoothing)
 * @param {number} [options.maxPoints=500] Soglia di sicurezza contro blocchi sul main thread (complessità O(n³))
 * @returns {RasterGrid}
 */
export function interpolateTPS(points, envelope, { cellSize = 10, regularization = 0.01, maxPoints = 500 } = {}) {
  const n = points.length;
  if (n < 3) throw new Error('Servono almeno 3 punti per Thin-Plate Spline.');
  if (n > maxPoints) {
    throw new Error(
      `TPS riceve ${n} punti (limite di sicurezza ${maxPoints}, complessità O(n³)). ` +
      'Usa IDW o Delaunay per campioni più grandi oppure aumenta maxPoints in un Web Worker.'
    );
  }

  const m = n + 3;
  const A = Array.from({ length: m }, () => new Array(m).fill(0));
  const b = new Array(m).fill(0);

  for (let i = 0; i < n; i++) {
    for (let j = i; j < n; j++) {
      const dx = points[i].x - points[j].x;
      const dy = points[i].y - points[j].y;
      const val = i === j ? regularization : tpsKernel(dx * dx + dy * dy);
      A[i][j] = val;
      A[j][i] = val;
    }
    A[i][n] = 1;
    A[i][n + 1] = points[i].x;
    A[i][n + 2] = points[i].y;
    A[n][i] = 1;
    A[n + 1][i] = points[i].x;
    A[n + 2][i] = points[i].y;
    b[i] = points[i].z;
  }

  const coeffs = solveLinearSystem(A, b);
  if (!coeffs) throw new Error('Sistema TPS singolare: verificare presenza di punti duplicati o collineari.');

  const out = RasterGrid.fromEnvelope(envelope, cellSize, {
    noData: -9999,
    name: 'tps_interp',
  });
  const width = out.width;
  const height = out.height;

  const c0 = coeffs[n];
  const c1 = coeffs[n + 1];
  const c2 = coeffs[n + 2];

  for (let r = 0; r < height; r++) {
    const wy = out.envelope.maxY - (r + 0.5) * cellSize;
    for (let col = 0; col < width; col++) {
      const wx = out.envelope.minX + (col + 0.5) * cellSize;
      let z = c0 + c1 * wx + c2 * wy;
      for (let i = 0; i < n; i++) {
        const dx = wx - points[i].x;
        const dy = wy - points[i].y;
        z += coeffs[i] * tpsKernel(dx * dx + dy * dy);
      }
      out.data[r * width + col] = z;
    }
  }
  return out;
}

export default { interpolateTPS };
