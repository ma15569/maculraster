/**
 * TopographicIndicesAlgorithm.js
 * Porting di org.openjump.core.rasterimage.algorithms.terrain.indices.TopographicIndicesAlgorithm
 * Indici morfometrici e topografici:
 * TPI, TRI, Roughness, Elevation-Relief Ratio (ERR), Convergence Index, Positive/Negative Openness,
 * TWI, SPI, LS-factor, STI, RSP.
 *
 * FIX rispetto al sorgente Java:
 * Nel Java `TopographicIndicesPlugIn` mappava il caso 4 (TRI) su `topographicPositionIndex`.
 * Qui `tri` richiama correttamente `topographicRuggednessIndex`.
 */
import { RasterGrid } from '../../../core/RasterGrid.js';
import { DEG_TO_RAD, RAD_TO_DEG } from '../../../utils/MathUtils.js';
import { DIR_DX, DIR_DY } from '../../../model/RasterLayer.js';

export function topographicPositionIndex(dem, radius = 1) {
  const w = dem.width, h = dem.height;
  const out = RasterGrid.like(dem, { name: `${dem.name}_tpi` });
  for (let r = radius; r < h - radius; r++) {
    for (let c = radius; c < w - radius; c++) {
      const z0 = dem.getValue(c, r);
      if (dem.isNoData(z0)) continue;
      let sum = 0, cnt = 0;
      for (let dy = -radius; dy <= radius; dy++) {
        for (let dx = -radius; dx <= radius; dx++) {
          if (dx === 0 && dy === 0) continue;
          const v = dem.getValue(c + dx, r + dy);
          if (!dem.isNoData(v)) { sum += v; cnt++; }
        }
      }
      if (cnt > 0) out.data[r * w + c] = z0 - sum / cnt;
    }
  }
  return out;
}

export function topographicRuggednessIndex(dem) {
  const w = dem.width, h = dem.height;
  const out = RasterGrid.like(dem, { name: `${dem.name}_tri` });
  for (let r = 1; r < h - 1; r++) {
    for (let c = 1; c < w - 1; c++) {
      const z0 = dem.getValue(c, r);
      if (dem.isNoData(z0)) continue;
      let sumSq = 0, cnt = 0;
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          if (dx === 0 && dy === 0) continue;
          const v = dem.getValue(c + dx, r + dy);
          if (!dem.isNoData(v)) {
            const d = v - z0;
            sumSq += d * d;
            cnt++;
          }
        }
      }
      if (cnt > 0) out.data[r * w + c] = Math.sqrt(sumSq);
    }
  }
  return out;
}

export function roughness(dem, radius = 1) {
  const w = dem.width, h = dem.height;
  const out = RasterGrid.like(dem, { name: `${dem.name}_roughness` });
  for (let r = radius; r < h - radius; r++) {
    for (let c = radius; c < w - radius; c++) {
      if (dem.isNoData(dem.getValue(c, r))) continue;
      let min = Infinity, max = -Infinity;
      for (let dy = -radius; dy <= radius; dy++) {
        for (let dx = -radius; dx <= radius; dx++) {
          const v = dem.getValue(c + dx, r + dy);
          if (!dem.isNoData(v)) {
            if (v < min) min = v;
            if (v > max) max = v;
          }
        }
      }
      if (Number.isFinite(min)) out.data[r * w + c] = max - min;
    }
  }
  return out;
}

export function elevationReliefRatio(dem, radius = 1) {
  const w = dem.width, h = dem.height;
  const out = RasterGrid.like(dem, { name: `${dem.name}_err` });
  for (let r = radius; r < h - radius; r++) {
    for (let c = radius; c < w - radius; c++) {
      if (dem.isNoData(dem.getValue(c, r))) continue;
      let min = Infinity, max = -Infinity, sum = 0, cnt = 0;
      for (let dy = -radius; dy <= radius; dy++) {
        for (let dx = -radius; dx <= radius; dx++) {
          const v = dem.getValue(c + dx, r + dy);
          if (!dem.isNoData(v)) {
            if (v < min) min = v;
            if (v > max) max = v;
            sum += v;
            cnt++;
          }
        }
      }
      const range = max - min;
      if (cnt > 0 && range > 0) out.data[r * w + c] = (sum / cnt - min) / range;
    }
  }
  return out;
}

export function convergenceIndex(aspectDegGrid) {
  const w = aspectDegGrid.width, h = aspectDegGrid.height;
  const out = RasterGrid.like(aspectDegGrid, { name: `${aspectDegGrid.name}_convergence` });
  // Angoli dal vicino verso il centro (gradi)
  const dirToCenter = [270, 225, 180, 135, 90, 45, 0, 315];
  for (let r = 1; r < h - 1; r++) {
    for (let c = 1; c < w - 1; c++) {
      let sum = 0, cnt = 0;
      for (let d = 0; d < 8; d++) {
        const a = aspectDegGrid.getValue(c + DIR_DX[d], r + DIR_DY[d]);
        if (aspectDegGrid.isNoData(a) || a < 0) continue;
        let diff = Math.abs(a - dirToCenter[d]);
        if (diff > 180) diff = 360 - diff;
        sum += diff - 90;
        cnt++;
      }
      if (cnt > 0) out.data[r * w + c] = sum / cnt;
    }
  }
  return out;
}

export function openness(dem, { radiusCells = 5, mode = 'positive' } = {}) {
  const w = dem.width, h = dem.height;
  const csX = dem.cellSizeX, csY = dem.cellSizeY;
  const out = RasterGrid.like(dem, { name: `${dem.name}_openness_${mode}` });
  const sign = mode === 'negative' ? -1 : 1;

  for (let r = 0; r < h; r++) {
    for (let c = 0; c < w; c++) {
      const z0 = dem.getValue(c, r);
      if (dem.isNoData(z0)) continue;
      let sumAngle = 0, validDirs = 0;
      for (let d = 0; d < 8; d++) {
        let maxElevAngle = -Infinity;
        for (let step = 1; step <= radiusCells; step++) {
          const nc = c + DIR_DX[d] * step;
          const nr = r + DIR_DY[d] * step;
          if (!dem.isInGrid(nc, nr)) break;
          const nz = dem.getValue(nc, nr);
          if (dem.isNoData(nz)) continue;
          const dist = Math.hypot(DIR_DX[d] * step * csX, DIR_DY[d] * step * csY);
          const angle = Math.atan((sign * (nz - z0)) / dist);
          if (angle > maxElevAngle) maxElevAngle = angle;
        }
        if (Number.isFinite(maxElevAngle)) {
          sumAngle += Math.PI / 2 - maxElevAngle;
          validDirs++;
        }
      }
      if (validDirs > 0) out.data[r * w + c] = (sumAngle / validDirs) * RAD_TO_DEG;
    }
  }
  return out;
}

export function topographicWetnessIndex(scaGrid, slopeDegGrid) {
  const out = RasterGrid.like(scaGrid, { name: 'twi' });
  for (let i = 0; i < scaGrid.data.length; i++) {
    const a = scaGrid.data[i];
    const s = slopeDegGrid.data[i];
    if (scaGrid.isNoData(a) || slopeDegGrid.isNoData(s)) continue;
    const tanB = Math.max(0.001, Math.tan(Math.max(0.05, s) * DEG_TO_RAD));
    out.data[i] = Math.log(Math.max(1e-6, a) / tanB);
  }
  return out;
}

export function streamPowerIndex(scaGrid, slopeDegGrid) {
  const out = RasterGrid.like(scaGrid, { name: 'spi' });
  for (let i = 0; i < scaGrid.data.length; i++) {
    const a = scaGrid.data[i];
    const s = slopeDegGrid.data[i];
    if (scaGrid.isNoData(a) || slopeDegGrid.isNoData(s)) continue;
    out.data[i] = Math.max(0, a) * Math.tan(Math.max(0, s) * DEG_TO_RAD);
  }
  return out;
}

export function lsFactor(scaGrid, slopeDegGrid) {
  const out = RasterGrid.like(scaGrid, { name: 'ls_factor' });
  for (let i = 0; i < scaGrid.data.length; i++) {
    const a = scaGrid.data[i];
    const s = slopeDegGrid.data[i];
    if (scaGrid.isNoData(a) || slopeDegGrid.isNoData(s)) continue;
    const rad = Math.max(0, s) * DEG_TO_RAD;
    out.data[i] = Math.pow(Math.max(0, a) / 22.13, 0.4) * Math.pow(Math.sin(rad) / 0.0896, 1.3);
  }
  return out;
}

export function sedimentTransportIndex(scaGrid, slopeDegGrid) {
  const out = RasterGrid.like(scaGrid, { name: 'sti' });
  for (let i = 0; i < scaGrid.data.length; i++) {
    const a = scaGrid.data[i];
    const s = slopeDegGrid.data[i];
    if (scaGrid.isNoData(a) || slopeDegGrid.isNoData(s)) continue;
    const rad = Math.max(0, s) * DEG_TO_RAD;
    out.data[i] = Math.pow(Math.max(0, a) / 22.13, 0.6) * Math.pow(Math.sin(rad) / 0.0896, 1.3);
  }
  return out;
}

export default {
  topographicPositionIndex,
  topographicRuggednessIndex,
  roughness,
  elevationReliefRatio,
  convergenceIndex,
  openness,
  topographicWetnessIndex,
  streamPowerIndex,
  lsFactor,
  sedimentTransportIndex,
};
