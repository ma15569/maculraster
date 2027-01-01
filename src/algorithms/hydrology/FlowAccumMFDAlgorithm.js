/**
 * FlowAccumMFDAlgorithm.js
 * Porting di org.openjump.core.rasterimage.algorithms.hydrology.FlowAccumMFDAlgorithm
 * Accumulo di flusso multiflusso FD8 (Quinn et al. 1991 / Freeman 1991).
 */
import { RasterGrid } from '../../core/RasterGrid.js';
import { RasterLayer, DIR_DX, DIR_DY } from '../../model/RasterLayer.js';

/**
 * @param {RasterGrid} dem
 * @param {object} [options]
 * @param {number} [options.exponent=1.1] Esponente di convergenza (1.1 = Freeman 1991)
 * @param {'CEL'|'TCA'|'SCA'} [options.mode='TCA']
 * @returns {RasterGrid}
 */
export function computeFlowAccumMFD(dem, { exponent = 1.1, mode = 'TCA' } = {}) {
  const layer = new RasterLayer(dem);
  const w = layer.cols, h = layer.rows;
  const total = w * h;
  const out = RasterGrid.like(dem, { name: `${dem.name}_mfd_${mode}`, fillValue: 0 });
  const acc = new Float64Array(total);
  const cells = [];

  for (let r = 0; r < h; r++) {
    for (let c = 0; c < w; c++) {
      const idx = r * w + c;
      const z = dem.data[idx];
      if (dem.isNoData(z)) {
        out.data[idx] = dem.noData;
        continue;
      }
      acc[idx] = 1.0;
      cells.push({ idx, c, r, z });
    }
  }

  // Ordina dalla quota più alta alla più bassa
  cells.sort((a, b) => b.z - a.z);

  for (let k = 0; k < cells.length; k++) {
    const { idx, c, r, z } = cells[k];
    const weights = new Float64Array(8);
    let wSum = 0;

    for (let d = 0; d < 8; d++) {
      const nc = c + DIR_DX[d];
      const nr = r + DIR_DY[d];
      if (!layer.isInGrid(nc, nr)) continue;
      const nz = dem.data[nr * w + nc];
      if (dem.isNoData(nz) || nz >= z) continue;
      const slope = (z - nz) / layer.getDistToNeighbor(d);
      const contour = (d % 2 === 0 ? 0.5 : 0.354) * layer.cellSize;
      const wt = Math.pow(slope, exponent) * contour;
      weights[d] = wt;
      wSum += wt;
    }

    if (wSum > 0) {
      const val = acc[idx];
      for (let d = 0; d < 8; d++) {
        if (weights[d] <= 0) continue;
        const nc = c + DIR_DX[d];
        const nr = r + DIR_DY[d];
        acc[nr * w + nc] += val * (weights[d] / wSum);
      }
    }
  }

  const area = layer.getArea();
  const cs = Math.max(1e-6, Math.sqrt(area));
  for (let i = 0; i < total; i++) {
    if (dem.isNoData(dem.data[i])) continue;
    if (mode === 'TCA') out.data[i] = acc[i] * area;
    else if (mode === 'SCA') out.data[i] = (acc[i] * area) / cs;
    else out.data[i] = acc[i];
  }
  return out;
}

export default { computeFlowAccumMFD };
