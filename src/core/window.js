/**
 * core/window.js
 * Utility unificate per finestre 3x3 e derivate parziali (p = dz/dx, q = dz/dy).
 * Elimina la duplicazione di gradienti Horn/3x3 tra RasterLayer, PrimaryDerivatesAlgorithm e HillShadeAlgorithm.
 */

/**
 * Estrae la finestra 3x3 row-major centrata su (col, row) dentro un buffer Float64Array riusabile.
 * Restituisce `false` se una qualsiasi cella della finestra è NoData o fuori griglia.
 * @param {import('./RasterGrid.js').RasterGrid} grid
 * @param {number} col
 * @param {number} row
 * @param {Float64Array} target Array di 9 elementi
 * @param {number} [band=0]
 * @returns {boolean}
 */
export function readValidWindow3x3(grid, col, row, target, band = 0) {
  const buf = grid.getBand(band);
  const w = grid.width;
  const h = grid.height;
  if (col <= 0 || row <= 0 || col >= w - 1 || row >= h - 1) return false;
  let k = 0;
  for (let dy = -1; dy <= 1; dy++) {
    const off = (row + dy) * w + col;
    for (let dx = -1; dx <= 1; dx++) {
      const v = buf[off + dx];
      if (grid.isNoData(v)) return false;
      target[k++] = v;
    }
  }
  return true;
}

/**
 * Calcola le derivate parziali (p = dz/dx, q = dz/dy) su finestra 3x3 row-major
 * `[z0,z1,z2, z3,z4,z5, z6,z7,z8]`.
 * @param {Float64Array|number[]} z
 * @param {number} csX
 * @param {number} csY
 * @param {number} [zFactor=1]
 * @param {'horn'|'unwin'|'evansYoung'|'zevenbergenThorne'|'chu'|'jones'} [method='horn']
 * @returns {{p: number, q: number}}
 */
export function computeWindowDerivatives(z, csX, csY, zFactor = 1, method = 'horn') {
  const z0 = z[0], z1 = z[1], z2 = z[2];
  const z3 = z[3],            z5 = z[5];
  const z6 = z[6], z7 = z[7], z8 = z[8];

  switch (method) {
    case 'unwin':
    case 'zevenbergenThorne':
      return {
        p: ((z5 - z3) * zFactor) / (2 * csX),
        q: ((z7 - z1) * zFactor) / (2 * csY),
      };
    case 'evansYoung':
      return {
        p: ((z2 + z5 + z8 - z0 - z3 - z6) * zFactor) / (6 * csX),
        q: ((z6 + z7 + z8 - z0 - z1 - z2) * zFactor) / (6 * csY),
      };
    case 'chu':
      return {
        p: ((z2 + z8 - z0 - z6) * zFactor) / (4 * csX),
        q: ((z6 + z8 - z0 - z2) * zFactor) / (4 * csY),
      };
    case 'jones':
    case 'horn':
    default:
      return {
        p: ((z2 + 2 * z5 + z8 - z0 - 2 * z3 - z6) * zFactor) / (8 * csX),
        q: ((z6 + 2 * z7 + z8 - z0 - 2 * z1 - z2) * zFactor) / (8 * csY),
      };
  }
}

/**
 * Calcola pendenza (rad), orientamento matematico (rad) e derivate (p, q) per ogni cella interna valida.
 * @param {import('./RasterGrid.js').RasterGrid} grid
 * @param {object} [options]
 * @param {number} [options.zFactor=1]
 * @param {'horn'|'unwin'|'evansYoung'|'zevenbergenThorne'|'chu'|'jones'} [options.method='horn']
 * @param {(col:number, row:number, idx:number, p:number, q:number) => void} callback
 */
export function forEachWindow3x3(grid, { zFactor = 1, method = 'horn', band = 0 } = {}, callback) {
  const win = new Float64Array(9);
  const w = grid.width;
  const h = grid.height;
  const csX = grid.cellSizeX;
  const csY = grid.cellSizeY;
  for (let r = 1; r < h - 1; r++) {
    for (let c = 1; c < w - 1; c++) {
      if (!readValidWindow3x3(grid, c, r, win, band)) continue;
      const { p, q } = computeWindowDerivatives(win, csX, csY, zFactor, method);
      callback(c, r, r * w + c, p, q);
    }
  }
}

export default { readValidWindow3x3, computeWindowDerivatives, forEachWindow3x3 };
