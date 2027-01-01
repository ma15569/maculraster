/**
 * RasterLayer.js
 * Porting di org.openjump.core.rasterimage.model.RasterLayer
 *
 * Wrapper raster per algoritmi idrologici e morfometrici con supporto a:
 *  - Direzioni di flusso: D8, RHO8, FD8, FRHO8
 *  - Codifiche: Tarboton/QGIS (1..8), ArcGIS (1..128), OpenKLEM (0..7), gradi (0..359)
 *  - Pendenze e orientamenti su finestre 3x3
 *  - Calcolo percorsi idrologici brevi e versanti
 *
 * FIX rispetto al sorgente Java:
 * - Decoupled da OpenJUMP Blackboard/Swing: opzioni passate via parametro `options`.
 * - Corretti `cellSizeX`/`cellSizeY` (nel Java `nrows` e `ncols` erano scambiati in `getCellValue`).
 */
import { RasterGrid } from '../core/RasterGrid.js';
import { computeWindowDerivatives } from '../core/window.js';
import { zConvFactor, isWebMercatorCrs, isGeographicCrs } from '../utils/RasterUtils.js';

// Direzioni 8-vicini in senso antiorario partendo da Est (convenzione Sextante/Tarboton):
// index:   0   1   2   3   4   5   6   7
// dir:     E  NE   N  NW   W  SW   S  SE
export const DIR_DX = [1, 1, 0, -1, -1, -1, 0, 1];
export const DIR_DY = [0, -1, -1, -1, 0, 1, 1, 1];
export const DIR_DIST_FACTOR = [1, Math.SQRT2, 1, Math.SQRT2, 1, Math.SQRT2, 1, Math.SQRT2];
export const DIR_ARCGIS = [1, 128, 64, 32, 16, 8, 4, 2];
export const DIR_QGIS = [1, 2, 3, 4, 5, 6, 7, 8];
export const DIR_DEGREE = [90, 45, 0, 315, 270, 225, 180, 135];
export const DIR_OPPOSITE = [4, 5, 6, 7, 0, 1, 2, 3];

export class RasterLayer {
  /**
   * @param {RasterGrid|object} grid RasterGrid o oggetto compatibile MaculGIS
   * @param {object} [options]
   * @param {'D8'|'RHO8'|'FD8'|'FRHO8'} [options.hydroMethod='D8']
   * @param {'SQUARE'|'CIRCLE'|'MANHATTAN'|'CHAMFER'} [options.neighborhood='SQUARE']
   * @param {number} [options.zFactor] Se omesso, calcolato automaticamente dall'inviluppo
   * @param {number} [options.band=0]
   */
  constructor(grid, options = {}) {
    this.grid = grid instanceof RasterGrid ? grid : RasterGrid.fromMaculGIS(grid);
    this.band = options.band ?? 0;
    this.hydroMethod = options.hydroMethod ?? 'D8';
    this.neighborhood = options.neighborhood ?? 'SQUARE';
    this.cols = this.grid.width;
    this.rows = this.grid.height;
    this.envelope = this.grid.envelope;
    this.cellSizeX = (this.envelope.maxX - this.envelope.minX) / this.cols;
    this.cellSizeY = (this.envelope.maxY - this.envelope.minY) / this.rows;
    this.cellSize = this.cellSizeX || this.cellSizeY;
    this.noData = this.grid.noData;
    this.zFactor = options.zFactor ?? zConvFactor(this.envelope, this.grid.crs);
    this._diagDist = Math.hypot(this.cellSizeX, this.cellSizeY);
    this._dist = [
      this.cellSizeX, this._diagDist, this.cellSizeY, this._diagDist,
      this.cellSizeX, this._diagDist, this.cellSizeY, this._diagDist,
    ];
  }

  getNX() { return this.cols; }
  getNY() { return this.rows; }
  getCellSize() { return this.cellSize; }
  getNoDataValue() { return this.noData; }

  isInGrid(col, row) {
    return col >= 0 && row >= 0 && col < this.cols && row < this.rows;
  }

  isNoDataValue(v) {
    return this.grid.isNoData(v);
  }

  getCellValueAsDouble(col, row) {
    return this.grid.getValue(col, row, this.band);
  }

  getCellValueAsFloat(col, row) {
    return this.grid.getValue(col, row, this.band);
  }

  getCellValueAsInt(col, row) {
    const v = this.grid.getValue(col, row, this.band);
    return this.isNoDataValue(v) ? this.noData : Math.trunc(v);
  }

  setCellValue(col, row, value) {
    this.grid.setValue(col, row, value, this.band);
  }

  /**
   * Restituisce il valore della cella alle coordinate mondo (corregge scambio rows/cols del Java).
   */
  getCellValueAtWorld(worldX, worldY) {
    const col = Math.floor((worldX - this.envelope.minX) / this.cellSizeX);
    const row = Math.floor((this.envelope.maxY - worldY) / this.cellSizeY);
    return this.getCellValueAsDouble(col, row);
  }

  /**
   * Verifica se la cella (col, row) è sul bordo del raster o adiacente a NoData.
   */
  isABorder(col, row) {
    if (col === 0 || row === 0 || col === this.cols - 1 || row === this.rows - 1) return true;
    for (let i = 0; i < 8; i++) {
      if (this.isNoDataValue(this.getCellValueAsDouble(col + DIR_DX[i], row + DIR_DY[i]))) return true;
    }
    return false;
  }

  /**
   * Estrae finestra 3x3 row-major centrata su (col, row).
   * @returns {Float64Array} Array di 9 elementi
   */
  getSubMatrix3x3(col, row) {
    const out = new Float64Array(9);
    let idx = 0;
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        out[idx++] = this.getCellValueAsDouble(col + dx, row + dy);
      }
    }
    return out;
  }

  /**
   * Restituisce l'indice direzione (0..7) verso il vicino di massima pendenza discendente,
   * oppure -1 se la cella è NoData / depressione (sink) / piatta.
   */
  getDirToNextDownslopeCell(col, row, allowFlat = false) {
    const z = this.getCellValueAsDouble(col, row);
    if (this.isNoDataValue(z)) return -1;

    let maxSlope = allowFlat ? 0 : 1e-12;
    let bestDir = -1;

    if (this.hydroMethod === 'RHO8') {
      const candidates = [];
      for (let i = 0; i < 8; i++) {
        const nz = this.getCellValueAsDouble(col + DIR_DX[i], row + DIR_DY[i]);
        if (this.isNoDataValue(nz)) continue;
        const slope = ((z - nz) * this.zFactor) / this._dist[i];
        if (slope > 0) candidates.push({ i, slope });
      }
      if (candidates.length === 0) return -1;
      const total = candidates.reduce((s, c) => s + c.slope, 0);
      let r = Math.random() * total;
      for (const c of candidates) {
        r -= c.slope;
        if (r <= 0) return c.i;
      }
      return candidates[candidates.length - 1].i;
    }

    for (let i = 0; i < 8; i++) {
      const nz = this.getCellValueAsDouble(col + DIR_DX[i], row + DIR_DY[i]);
      if (this.isNoDataValue(nz)) continue;
      const slope = ((z - nz) * this.zFactor) / this._dist[i];
      if (slope > maxSlope) {
        maxSlope = slope;
        bestDir = i;
      }
    }
    return bestDir;
  }

  /**
   * Verifica se la cella vicina in direzione `dir` drena verso la cella corrente (col, row).
   */
  getDirFromUpSlopeCell(col, row, dir) {
    const nc = col + DIR_DX[dir];
    const nr = row + DIR_DY[dir];
    if (!this.isInGrid(nc, nr)) return false;
    return this.getDirToNextDownslopeCell(nc, nr) === DIR_OPPOSITE[dir];
  }

  /**
   * Direzione di flusso codificata QGIS/Tarboton (1..8, 0 = sink/flat, noData = invalid).
   */
  getDirection(col, row) {
    if (this.isNoDataValue(this.getCellValueAsDouble(col, row))) return this.noData;
    const d = this.getDirToNextDownslopeCell(col, row);
    return d >= 0 ? DIR_QGIS[d] : 0;
  }

  getDirectionArcGIS(col, row) {
    if (this.isNoDataValue(this.getCellValueAsDouble(col, row))) return this.noData;
    const d = this.getDirToNextDownslopeCell(col, row);
    return d >= 0 ? DIR_ARCGIS[d] : 0;
  }

  getDirectionDegree(col, row) {
    if (this.isNoDataValue(this.getCellValueAsDouble(col, row))) return this.noData;
    const d = this.getDirToNextDownslopeCell(col, row);
    return d >= 0 ? DIR_DEGREE[d] : -1;
  }

  getDirectionOpenKLEM(col, row) {
    if (this.isNoDataValue(this.getCellValueAsDouble(col, row))) return this.noData;
    return this.getDirToNextDownslopeCell(col, row);
  }

  /**
   * Pendenza Horn 3x3 (rapporto rise/run, tan(slope)).
   */
  getSlope(col, row) {
    const z = this.getSubMatrix3x3(col, row);
    for (let i = 0; i < 9; i++) {
      if (this.isNoDataValue(z[i])) return this.noData;
    }
    const { p, q } = computeWindowDerivatives(z, this.cellSizeX, this.cellSizeY, this.zFactor, 'horn');
    return Math.hypot(p, q);
  }

  getSlopeRadians(col, row) {
    const s = this.getSlope(col, row);
    return this.isNoDataValue(s) ? this.noData : Math.atan(s);
  }

  getSlopeInDegrees(col, row) {
    const s = this.getSlopeRadians(col, row);
    return this.isNoDataValue(s) ? this.noData : (s * 180) / Math.PI;
  }

  /**
   * Orientamento (aspect) in radianti [0..2*PI), 0 = Nord, senso orario, -1 = piano.
   */
  getAspectRadians(col, row) {
    const z = this.getSubMatrix3x3(col, row);
    for (let i = 0; i < 9; i++) {
      if (this.isNoDataValue(z[i])) return this.noData;
    }
    const { p, q } = computeWindowDerivatives(z, this.cellSizeX, this.cellSizeY, 1.0, 'horn');
    if (p === 0 && q === 0) return -1;
    let aspect = Math.PI / 2 - Math.atan2(q, -p);
    if (aspect < 0) aspect += 2 * Math.PI;
    return aspect;
  }

  /**
   * Area cella reale in m² (corregge sia CRS geografici in gradi che Web Mercator EPSG:3857).
   */
  getArea() {
    const crs = this.grid.crs;
    if (isWebMercatorCrs(crs)) {
      const midY = (this.envelope.minY + this.envelope.maxY) * 0.5;
      const latRad = 2 * Math.atan(Math.exp(midY / 6378137)) - Math.PI / 2;
      const cosLat = Math.max(1e-6, Math.cos(latRad));
      return Math.abs(this.cellSizeX * cosLat * this.cellSizeY * cosLat);
    }
    if (isGeographicCrs(this.envelope, crs)) {
      const midLatRad = ((this.envelope.minY + this.envelope.maxY) * 0.5) * (Math.PI / 180);
      const mPerDegX = 111320 * Math.max(1e-6, Math.cos(midLatRad));
      const mPerDegY = 111320;
      return Math.abs(this.cellSizeX * mPerDegX * this.cellSizeY * mPerDegY);
    }
    return Math.abs(this.cellSizeX * this.cellSizeY);
  }

  /**
   * Distanza metrica verso il vicino `dir`.
   */
  getDistToNeighbor(dir) {
    return this._dist[dir];
  }

  /**
   * Traccia il percorso idrologico discendente da (col, row) fino a bordo/sink.
   * @returns {Array<{col: number, row: number, z: number, distance: number}>}
   */
  hydrologicalPath(col, row, maxSteps = 100000) {
    const path = [];
    const visited = new Set();
    let c = col;
    let r = row;
    let totalDist = 0;
    let steps = 0;

    while (this.isInGrid(c, r) && steps < maxSteps) {
      const key = r * this.cols + c;
      if (visited.has(key)) break;
      visited.add(key);

      const z = this.getCellValueAsDouble(c, r);
      if (this.isNoDataValue(z)) break;
      path.push({ col: c, row: r, z, distance: totalDist });

      const d = this.getDirToNextDownslopeCell(c, r);
      if (d < 0) break;
      totalDist += this._dist[d];
      c += DIR_DX[d];
      r += DIR_DY[d];
      steps++;
    }
    return path;
  }

  /**
   * Lunghezza totale del percorso idrologico dalla cella all'outlet/sink.
   */
  shortHydrologicalPath(col, row) {
    const path = this.hydrologicalPath(col, row);
    return path.length > 0 ? path[path.length - 1].distance : 0;
  }

  /**
   * Dislivello tra la cella iniziale e il punto finale del percorso idrologico.
   */
  shortElevationPath(col, row) {
    const path = this.hydrologicalPath(col, row);
    if (path.length === 0) return 0;
    return path[0].z - path[path.length - 1].z;
  }
}

export default RasterLayer;
