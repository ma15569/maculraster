/**
 * GaussianBlur.js
 * Estratto matematico puro da externalLibs/ij/plugin/filter/GaussianBlur.java
 * Rimossa ogni dipendenza da ImageJ (FloatProcessor, ThreadUtil, Roi).
 * Usato esclusivamente da SmoothAlgorithm.js.
 */

/**
 * Costruisce un kernel Gaussiano 1D normalizzato.
 * @param {number} sigma Deviazione standard in celle
 * @param {number} [accuracy=0.002]
 * @returns {Float64Array}
 */
export function makeGaussianKernel1D(sigma, accuracy = 0.002) {
  const s = Math.max(0.01, sigma);
  let kRadius = Math.ceil(s * Math.sqrt(-2 * Math.log(accuracy))) + 1;
  kRadius = Math.max(1, Math.min(kRadius, 128));
  const kernel = new Float64Array(kRadius);
  let sum = 1.0;
  kernel[0] = 1.0;
  for (let i = 1; i < kRadius; i++) {
    const v = Math.exp((-0.5 * i * i) / (s * s));
    kernel[i] = v;
    sum += 2.0 * v;
  }
  for (let i = 0; i < kRadius; i++) kernel[i] /= sum;
  return kernel;
}

/**
 * Applica un filtro Gaussiano separabile 2D (passata orizzontale + verticale) rispettando NoData.
 * @param {Float32Array|Float64Array} data Buffer input
 * @param {number} width
 * @param {number} height
 * @param {number} sigmaX
 * @param {number} [sigmaY=sigmaX]
 * @param {number} [noData=-9999]
 * @returns {Float32Array}
 */
export function gaussianBlur2D(data, width, height, sigmaX, sigmaY = sigmaX, noData = -9999) {
  const isND = (v) => v === noData || Number.isNaN(v) || !Number.isFinite(v);
  const kx = makeGaussianKernel1D(sigmaX);
  const ky = makeGaussianKernel1D(sigmaY);
  const rx = kx.length - 1;
  const ry = ky.length - 1;

  const temp = new Float32Array(width * height);
  temp.fill(noData);

  // Passata orizzontale
  for (let r = 0; r < height; r++) {
    const off = r * width;
    for (let c = 0; c < width; c++) {
      const center = data[off + c];
      if (isND(center)) continue;
      let sum = center * kx[0];
      let wSum = kx[0];
      for (let k = 1; k <= rx; k++) {
        const cl = c - k;
        const cr = c + k;
        if (cl >= 0) {
          const v = data[off + cl];
          if (!isND(v)) { sum += v * kx[k]; wSum += kx[k]; }
        }
        if (cr < width) {
          const v = data[off + cr];
          if (!isND(v)) { sum += v * kx[k]; wSum += kx[k]; }
        }
      }
      temp[off + c] = wSum > 0 ? sum / wSum : noData;
    }
  }

  const out = new Float32Array(width * height);
  out.fill(noData);

  // Passata verticale
  for (let c = 0; c < width; c++) {
    for (let r = 0; r < height; r++) {
      const center = temp[r * width + c];
      if (isND(center)) continue;
      let sum = center * ky[0];
      let wSum = ky[0];
      for (let k = 1; k <= ry; k++) {
        const ru = r - k;
        const rd = r + k;
        if (ru >= 0) {
          const v = temp[ru * width + c];
          if (!isND(v)) { sum += v * ky[k]; wSum += ky[k]; }
        }
        if (rd < height) {
          const v = temp[rd * width + c];
          if (!isND(v)) { sum += v * ky[k]; wSum += ky[k]; }
        }
      }
      out[r * width + c] = wSum > 0 ? sum / wSum : noData;
    }
  }
  return out;
}

export default { makeGaussianKernel1D, gaussianBlur2D };
