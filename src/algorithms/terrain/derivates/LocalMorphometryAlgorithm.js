/**
 * LocalMorphometryAlgorithm.js
 * Porting di org.openjump.core.rasterimage.algorithms.terrain.derivates.LocalMorphometryAlgorithm
 * Calcola derivate morfometriche locali su finestra quadrica (raggio >= 1) tramite
 * fit polinomiale ai minimi quadrati z = a*x^2 + b*y^2 + c*x*y + d*x + e*y + f
 * usando `core/matrix.js` al posto di `Jama.Matrix`.
 *
 * Output supportati: slope, aspect, planCurv, profileCurv, tangentialCurv, meanCurv,
 * gaussianCurv, minCurv, maxCurv, ringCurv, unsphericity, rotor, accumulationCurv.
 */
import { RasterGrid } from '../../../core/RasterGrid.js';
import { solveLeastSquares } from '../../../core/matrix.js';
import { RAD_TO_DEG } from '../../../utils/MathUtils.js';
import { zConvFactor } from '../../../utils/RasterUtils.js';

/**
 * Calcola un parametro morfometrico locale.
 * @param {RasterGrid} dem
 * @param {object} [options]
 * @param {'slope'|'aspect'|'planCurv'|'profileCurv'|'tangentialCurv'|'meanCurv'|'gaussianCurv'|'minCurv'|'maxCurv'|'ringCurv'|'unsphericity'|'rotor'|'accumulationCurv'} [options.parameter='planCurv']
 * @param {number} [options.radius=1]
 * @returns {RasterGrid}
 */
export function computeLocalMorphometry(dem, { parameter = 'planCurv', radius = 1 } = {}) {
  const w = dem.width, h = dem.height;
  const csX = dem.cellSizeX, csY = dem.cellSizeY;
  const zf = zConvFactor(dem.envelope, dem.crs);
  const out = RasterGrid.like(dem, { name: `${dem.name}_${parameter}` });

  for (let r = radius; r < h - radius; r++) {
    for (let c = radius; c < w - radius; c++) {
      if (dem.isNoData(dem.getValue(c, r))) continue;
      const F = [];
      const zVals = [];
      for (let dy = -radius; dy <= radius; dy++) {
        for (let dx = -radius; dx <= radius; dx++) {
          const z = dem.getValue(c + dx, r + dy);
          if (dem.isNoData(z)) continue;
          const x = dx * csX;
          const y = -dy * csY;
          F.push([x * x, y * y, x * y, x, y, 1]);
          zVals.push(z * zf);
        }
      }
      if (F.length < 6) continue;
      const coeffs = solveLeastSquares(F, zVals);
      if (!coeffs) continue;

      const [a, b, cc, d, e] = coeffs;
      const r2 = 2 * a; // z_xx
      const t2 = 2 * b; // z_yy
      const s = cc;     // z_xy
      const p = d;      // z_x
      const q = e;      // z_y

      const G = p * p + q * q;
      const K = 1 + G;
      let val = dem.noData;

      switch (parameter) {
        case 'slope':
          val = Math.atan(Math.sqrt(G)) * RAD_TO_DEG;
          break;
        case 'aspect': {
          let asp = Math.PI / 2 - Math.atan2(q, -p);
          if (asp < 0) asp += 2 * Math.PI;
          val = G < 1e-12 ? -1 : asp * RAD_TO_DEG;
          break;
        }
        case 'profileCurv':
          val = G < 1e-12 ? 0 : -(r2 * p * p + 2 * s * p * q + t2 * q * q) / (G * Math.pow(K, 1.5));
          break;
        case 'planCurv':
          val = G < 1e-12 ? 0 : -(r2 * q * q - 2 * s * p * q + t2 * p * p) / Math.pow(G, 1.5);
          break;
        case 'tangentialCurv':
          val = G < 1e-12 ? 0 : -(r2 * q * q - 2 * s * p * q + t2 * p * p) / (G * Math.sqrt(K));
          break;
        case 'meanCurv':
          val = -((1 + q * q) * r2 - 2 * p * q * s + (1 + p * p) * t2) / (2 * Math.pow(K, 1.5));
          break;
        case 'gaussianCurv':
          val = (r2 * t2 - s * s) / (K * K);
          break;
        case 'maxCurv': {
          const H = -((1 + q * q) * r2 - 2 * p * q * s + (1 + p * p) * t2) / (2 * Math.pow(K, 1.5));
          const Kg = (r2 * t2 - s * s) / (K * K);
          val = H + Math.sqrt(Math.max(0, H * H - Kg));
          break;
        }
        case 'minCurv': {
          const H = -((1 + q * q) * r2 - 2 * p * q * s + (1 + p * p) * t2) / (2 * Math.pow(K, 1.5));
          const Kg = (r2 * t2 - s * s) / (K * K);
          val = H - Math.sqrt(Math.max(0, H * H - Kg));
          break;
        }
        case 'unsphericity': {
          const H = -((1 + q * q) * r2 - 2 * p * q * s + (1 + p * p) * t2) / (2 * Math.pow(K, 1.5));
          const Kg = (r2 * t2 - s * s) / (K * K);
          val = Math.sqrt(Math.max(0, H * H - Kg));
          break;
        }
        case 'rotor':
          val = G < 1e-12 ? 0 : ((p * p - q * q) * s - p * q * (r2 - t2)) / Math.pow(G, 1.5);
          break;
        case 'ringCurv':
          val = G < 1e-12 ? 0 : Math.pow(((p * p - q * q) * s - p * q * (r2 - t2)), 2) / (Math.pow(G, 3) * K);
          break;
        case 'accumulationCurv': {
          const kh = G < 1e-12 ? 0 : -(r2 * q * q - 2 * s * p * q + t2 * p * p) / Math.pow(G, 1.5);
          const kv = G < 1e-12 ? 0 : -(r2 * p * p + 2 * s * p * q + t2 * q * q) / (G * Math.pow(K, 1.5));
          val = kh * kv;
          break;
        }
        default:
          throw new Error(`Parametro morfometrico non supportato: ${parameter}`);
      }
      out.data[r * w + c] = Number.isFinite(val) ? val : dem.noData;
    }
  }
  return out;
}

export default { computeLocalMorphometry };
