/**
 * IsochronesUtils.js
 * Porting di org.openjump.core.rasterimage.algorithms.hydrology.IsochronesUtils
 * Equazioni empiriche del Tempo di Corrivazione (Tc, in ore):
 * Giandotti, Pasini, Kirpich, Johnstone & Cross, Kerby, California Culvert Practice,
 * Chow, Watt & Chow, FAA, Velez2011, Lindsey, Upland, Sheridan, KPWC, DPW.
 */
export function timeOfConcentration(equation, { areaKm2, lengthKm, avgElevM = 0, minElevM = 0, maxElevM = 0, slope = 0.01, cRunoff = 0.5, roughness = 0.1 }) {
  const A = Math.max(1e-6, areaKm2);
  const L = Math.max(1e-6, lengthKm);
  const Lm = L * 1000;
  const dH = Math.max(0.1, maxElevM - minElevM);
  const hAvg = Math.max(0.1, avgElevM - minElevM);
  const S = Math.max(1e-5, slope);

  switch (equation.toLowerCase()) {
    case 'giandotti':
      return (4 * Math.sqrt(A) + 1.5 * L) / (0.8 * Math.sqrt(hAvg));
    case 'pasini':
      return (0.108 * Math.pow(A * L, 1 / 3)) / Math.sqrt(S);
    case 'kirpich':
      return (0.0195 * Math.pow(Lm, 0.77) * Math.pow(S, -0.385)) / 60;
    case 'johnstone':
      return 0.49 * Math.sqrt(L / S);
    case 'kerby':
      return (1.44 * Math.pow((Lm * roughness) / Math.sqrt(S), 0.467)) / 60;
    case 'california':
      return Math.pow((0.871 * L * L * L) / dH, 0.385);
    case 'chow':
      return 0.8773 * Math.pow(L / Math.sqrt(S), 0.64);
    case 'wattchow':
      return 0.0014 * Math.pow(L / Math.sqrt(S), 0.79) * 60;
    case 'faa':
      return (1.8 * (1.1 - cRunoff) * Math.sqrt(L * 3280.84) / Math.pow(S * 100, 1 / 3)) / 60;
    case 'velez2011':
      return 0.87 * Math.pow(A, 0.35);
    case 'lindsey':
      return (0.072 * Math.pow(L * Lm, 0.5)) / Math.pow(S, 0.385);
    case 'dpw':
      return 0.14 * Math.pow(A, 0.4);
    case 'sheridan':
      return 2.2 * Math.pow(L, 0.92);
    case 'kpwc':
      return 0.000325 * Math.pow(Lm, 0.77) * Math.pow(S, -0.385) * 60;
    case 'upland':
    default:
      return L / (3.6 * Math.max(0.2, Math.sqrt(S) * 2.5));
  }
}

export const TC_EQUATIONS = [
  'giandotti', 'pasini', 'kirpich', 'johnstone', 'kerby', 'california',
  'chow', 'wattchow', 'faa', 'velez2011', 'lindsey', 'dpw', 'sheridan', 'kpwc', 'upland',
];

export default { timeOfConcentration, TC_EQUATIONS };
