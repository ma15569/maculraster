/**
 * ResampleInterpolation.js
 * Interpolazione sub-pixel pura JavaScript che sostituisce Sextante GridWrapperInterpolated.
 * Supporta: nearest, bilinear, bicubic, bspline, idw.
 */

function cubicWeight(x) {
  const ax = Math.abs(x);
  if (ax <= 1) return 1.5 * ax * ax * ax - 2.5 * ax * ax + 1;
  if (ax < 2) return -0.5 * ax * ax * ax + 2.5 * ax * ax - 4 * ax + 2;
  return 0;
}

function bSplineWeight(x) {
  const ax = Math.abs(x);
  if (ax < 1) return (2 / 3) - ax * ax + 0.5 * ax * ax * ax;
  if (ax < 2) return Math.pow(2 - ax, 3) / 6;
  return 0;
}

/**
 * Campiona `grid` alle coordinate mondo (worldX, worldY) con il metodo scelto.
 * @param {import('../../core/RasterGrid.js').RasterGrid} grid
 * @param {number} worldX
 * @param {number} worldY
 * @param {'nearest'|'bilinear'|'bicubic'|'bspline'|'idw'} [method='bilinear']
 * @param {number} [band=0]
 * @returns {number}
 */
export function sampleInterpolated(grid, worldX, worldY, method = 'bilinear', band = 0) {
  const env = grid.envelope;
  if (worldX < env.minX || worldX > env.maxX || worldY < env.minY || worldY > env.maxY) {
    return grid.noData;
  }

  const fx = (worldX - env.minX) / grid.cellSizeX - 0.5;
  const fy = (env.maxY - worldY) / grid.cellSizeY - 0.5;

  if (method === 'nearest') {
    const col = Math.max(0, Math.min(grid.width - 1, Math.round(fx)));
    const row = Math.max(0, Math.min(grid.height - 1, Math.round(fy)));
    return grid.getValue(col, row, band);
  }

  const x0 = Math.floor(fx);
  const y0 = Math.floor(fy);
  const dx = fx - x0;
  const dy = fy - y0;

  if (method === 'bilinear') {
    const v00 = grid.getValue(x0, y0, band);
    const v10 = grid.getValue(x0 + 1, y0, band);
    const v01 = grid.getValue(x0, y0 + 1, band);
    const v11 = grid.getValue(x0 + 1, y0 + 1, band);
    if (grid.isNoData(v00) || grid.isNoData(v10) || grid.isNoData(v01) || grid.isNoData(v11)) {
      const c = Math.max(0, Math.min(grid.width - 1, Math.round(fx)));
      const r = Math.max(0, Math.min(grid.height - 1, Math.round(fy)));
      return grid.getValue(c, r, band);
    }
    const top = v00 * (1 - dx) + v10 * dx;
    const bot = v01 * (1 - dx) + v11 * dx;
    return top * (1 - dy) + bot * dy;
  }

  if (method === 'idw') {
    let num = 0, den = 0;
    for (let j = -1; j <= 2; j++) {
      for (let i = -1; i <= 2; i++) {
        const v = grid.getValue(x0 + i, y0 + j, band);
        if (grid.isNoData(v)) continue;
        const d2 = (fx - (x0 + i)) ** 2 + (fy - (y0 + j)) ** 2;
        if (d2 < 1e-12) return v;
        const w = 1 / d2;
        num += w * v;
        den += w;
      }
    }
    return den > 0 ? num / den : grid.noData;
  }

  // bicubic o bspline
  const wf = method === 'bspline' ? bSplineWeight : cubicWeight;
  let num = 0, den = 0;
  for (let j = -1; j <= 2; j++) {
    const wy = wf(j - dy);
    for (let i = -1; i <= 2; i++) {
      const v = grid.getValue(x0 + i, y0 + j, band);
      if (grid.isNoData(v)) continue;
      const w = wf(i - dx) * wy;
      num += w * v;
      den += w;
    }
  }
  return Math.abs(den) > 1e-12 ? num / den : grid.noData;
}

export default { sampleInterpolated };
