var __defProp = Object.defineProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};

// src/core/RasterGrid.js
var RasterGrid = class _RasterGrid {
  /**
   * @param {object} options
   * @param {number} options.width Numero di colonne (ncols)
   * @param {number} options.height Numero di righe (nrows)
   * @param {Float32Array|Float64Array|Int32Array|Uint16Array|Uint8Array|number[]} [options.data]
   * @param {{minX: number, minY: number, maxX: number, maxY: number}} options.envelope
   * @param {number} [options.noData=-9999]
   * @param {number} [options.bands=1]
   * @param {Float32Array[]|Float64Array[]|null} [options.bandData=null] Array di array per raster multibanda
   * @param {string} [options.name='raster']
   * @param {string|null} [options.crs=null] Codice EPSG o WKT fornito da MaculGIS
   * @param {string} [options.dataType='float32'] 'float32' | 'float64' | 'int32' | 'uint8'
   * @param {number} [options.fillValue] Valore iniziale se data non è fornito
   */
  constructor({
    width,
    height,
    data = null,
    envelope,
    noData = -9999,
    bands = 1,
    bandData = null,
    name = "raster",
    crs = null,
    dataType = "float32",
    fillValue = NaN
  }) {
    this.width = width;
    this.height = height;
    this.cols = width;
    this.rows = height;
    this.noData = noData;
    this.bands = bands;
    this.name = name;
    this.crs = crs;
    this.dataType = dataType;
    this.envelope = {
      minX: envelope.minX,
      minY: envelope.minY,
      maxX: envelope.maxX,
      maxY: envelope.maxY
    };
    this.cellSizeX = width > 0 ? (this.envelope.maxX - this.envelope.minX) / width : 0;
    this.cellSizeY = height > 0 ? (this.envelope.maxY - this.envelope.minY) / height : 0;
    this.cellSize = this.cellSizeX || this.cellSizeY;
    const total = width * height;
    if (bandData && Array.isArray(bandData)) {
      this.bandData = bandData;
      this.bands = bandData.length;
      this.data = bandData[0];
    } else if (data) {
      this.data = ArrayBuffer.isView(data) ? data : createTypedArray(dataType, data);
      this.bandData = bands > 1 ? [this.data] : null;
    } else {
      const arr = createTypedArray(dataType, total);
      arr.fill(Number.isNaN(fillValue) ? noData : fillValue);
      this.data = arr;
      this.bandData = bands > 1 ? [this.data] : null;
    }
  }
  /**
   * Crea un nuovo RasterGrid con stessa geometria del sorgente.
   * @param {RasterGrid} source
   * @param {object} [overrides]
   * @returns {RasterGrid}
   */
  static like(source, overrides = {}) {
    return new _RasterGrid({
      width: overrides.width ?? source.width,
      height: overrides.height ?? source.height,
      envelope: overrides.envelope ?? source.envelope,
      noData: overrides.noData ?? source.noData,
      bands: overrides.bands ?? 1,
      name: overrides.name ?? `${source.name}_out`,
      crs: overrides.crs ?? source.crs,
      dataType: overrides.dataType ?? "float32",
      fillValue: overrides.fillValue ?? (overrides.noData ?? source.noData),
      data: overrides.data ?? null,
      bandData: overrides.bandData ?? null
    });
  }
  /**
   * Crea un nuovo RasterGrid dimensionato a partire da inviluppo e passo cella.
   * Elimina la duplicazione di width/height/envelope negli algoritmi di interpolazione, densità, mosaic e resample.
   * @param {{minX:number,minY:number,maxX:number,maxY:number}} envelope
   * @param {number} cellSizeX
   * @param {object} [options]
   * @param {number} [options.cellSizeY=cellSizeX]
   * @param {number} [options.noData=-9999]
   * @param {number} [options.fillValue]
   * @param {string} [options.name='raster']
   * @param {string|null} [options.crs=null]
   * @param {string} [options.dataType='float32']
   * @returns {RasterGrid}
   */
  static fromEnvelope(envelope, cellSizeX, options = {}) {
    const csX = Math.abs(cellSizeX);
    const csY = Math.abs(options.cellSizeY ?? cellSizeX);
    const width = Math.max(1, Math.round((envelope.maxX - envelope.minX) / csX));
    const height = Math.max(1, Math.round((envelope.maxY - envelope.minY) / csY));
    const alignedEnv = {
      minX: envelope.minX,
      maxX: envelope.minX + width * csX,
      maxY: envelope.maxY,
      minY: envelope.maxY - height * csY
    };
    return new _RasterGrid({
      width,
      height,
      envelope: alignedEnv,
      noData: options.noData ?? -9999,
      fillValue: options.fillValue,
      name: options.name ?? "raster",
      crs: options.crs ?? null,
      dataType: options.dataType ?? "float32"
    });
  }
  /**
   * Crea un RasterGrid a partire da una matrice 2D row-major [row][col].
   * @param {number[][]} matrix
   * @param {{minX:number,minY:number,maxX:number,maxY:number}} envelope
   * @param {object} [options]
   */
  static fromMatrix(matrix, envelope, options = {}) {
    const height = matrix.length;
    const width = height > 0 ? matrix[0].length : 0;
    const dataType = options.dataType ?? "float32";
    const data = createTypedArray(dataType, width * height);
    for (let r = 0; r < height; r++) {
      const row = matrix[r];
      for (let c = 0; c < width; c++) {
        data[r * width + c] = row[c];
      }
    }
    return new _RasterGrid({
      width,
      height,
      data,
      envelope,
      noData: options.noData ?? -9999,
      name: options.name ?? "raster",
      crs: options.crs ?? null,
      dataType
    });
  }
  /**
   * Adattatore generico per layer raster nativi MaculGIS (senza accoppiamento diretto).
   * @param {object} layer Oggetto con width/height (o cols/rows), data (o getBand(b)), envelope/bounds, noData.
   * @returns {RasterGrid}
   */
  static fromMaculGIS(layer) {
    if (layer instanceof _RasterGrid) return layer;
    const width = layer.width ?? layer.cols ?? layer.ncols;
    const height = layer.height ?? layer.rows ?? layer.nrows;
    const envelope = layer.envelope ?? {
      minX: layer.minX ?? layer.bounds?.minX ?? 0,
      minY: layer.minY ?? layer.bounds?.minY ?? 0,
      maxX: layer.maxX ?? layer.bounds?.maxX ?? width,
      maxY: layer.maxY ?? layer.bounds?.maxY ?? height
    };
    const bandData = Array.isArray(layer.bandData) ? layer.bandData : Array.isArray(layer.bandsData) ? layer.bandsData : null;
    return new _RasterGrid({
      width,
      height,
      data: layer.data ?? (typeof layer.getBand === "function" ? layer.getBand(0) : null),
      bandData,
      bands: layer.bands ?? bandData?.length ?? 1,
      envelope,
      noData: layer.noData ?? layer.noDataValue ?? -9999,
      name: layer.name ?? "maculgis_raster",
      crs: layer.crs ?? layer.epsg ?? null,
      dataType: layer.dataType ?? "float32"
    });
  }
  /**
   * @param {number} col
   * @param {number} row
   * @returns {boolean}
   */
  isInGrid(col, row) {
    return col >= 0 && row >= 0 && col < this.width && row < this.height;
  }
  /**
   * @param {number} value
   * @returns {boolean}
   */
  isNoData(value) {
    return value === this.noData || Number.isNaN(value) || !Number.isFinite(value);
  }
  /**
   * @param {number} col
   * @param {number} row
   * @param {number} [band=0]
   * @returns {number}
   */
  getValue(col, row, band = 0) {
    if (!this.isInGrid(col, row)) return this.noData;
    const buf = this.bandData ? this.bandData[band] : this.data;
    return buf ? buf[row * this.width + col] : this.noData;
  }
  /**
   * @param {number} col
   * @param {number} row
   * @param {number} value
   * @param {number} [band=0]
   */
  setValue(col, row, value, band = 0) {
    if (!this.isInGrid(col, row)) return;
    const buf = this.bandData ? this.bandData[band] : this.data;
    if (buf) buf[row * this.width + col] = value;
  }
  /**
   * Restituisce una banda specifica come TypedArray.
   * @param {number} [band=0]
   */
  getBand(band = 0) {
    if (this.bandData && this.bandData[band]) return this.bandData[band];
    return this.data;
  }
  /**
   * Converte la banda selezionata in array 2D [row][col].
   * @param {number} [band=0]
   * @returns {number[][]}
   */
  toMatrix(band = 0) {
    const buf = this.getBand(band);
    const mat = new Array(this.height);
    for (let r = 0; r < this.height; r++) {
      const row = new Array(this.width);
      const off = r * this.width;
      for (let c = 0; c < this.width; c++) {
        row[c] = buf[off + c];
      }
      mat[r] = row;
    }
    return mat;
  }
  /**
   * Clona il raster copiando i buffer di dati.
   * @returns {RasterGrid}
   */
  clone() {
    const copyData = this.data.slice();
    const copyBands = this.bandData ? this.bandData.map((b) => b.slice()) : null;
    return new _RasterGrid({
      width: this.width,
      height: this.height,
      data: copyData,
      bandData: copyBands,
      bands: this.bands,
      envelope: { ...this.envelope },
      noData: this.noData,
      name: this.name,
      crs: this.crs,
      dataType: this.dataType
    });
  }
  /**
   * Calcola statistiche base (min, max, mean, stdDev, sum, count, noDataCount).
   * @param {number} [band=0]
   */
  computeStats(band = 0) {
    const buf = this.getBand(band);
    let min = Infinity;
    let max = -Infinity;
    let sum2 = 0;
    let sumSq = 0;
    let count = 0;
    let noDataCount = 0;
    for (let i = 0; i < buf.length; i++) {
      const v = buf[i];
      if (this.isNoData(v)) {
        noDataCount++;
        continue;
      }
      if (v < min) min = v;
      if (v > max) max = v;
      sum2 += v;
      sumSq += v * v;
      count++;
    }
    if (count === 0) {
      return { min: NaN, max: NaN, mean: NaN, stdDev: NaN, variance: NaN, sum: 0, count: 0, noDataCount };
    }
    const mean2 = sum2 / count;
    const variance2 = Math.max(0, sumSq / count - mean2 * mean2);
    return { min, max, mean: mean2, stdDev: Math.sqrt(variance2), variance: variance2, sum: sum2, count, noDataCount };
  }
};
function createTypedArray(dataType, lengthOrData) {
  switch (dataType) {
    case "float64":
      return new Float64Array(lengthOrData);
    case "int32":
      return new Int32Array(lengthOrData);
    case "uint16":
      return new Uint16Array(lengthOrData);
    case "uint8":
      return new Uint8Array(lengthOrData);
    case "float32":
    default:
      return new Float32Array(lengthOrData);
  }
}

// src/core/matrix.js
function solveLinearSystem(A, b) {
  const n = A.length;
  const M = A.map((row, i) => [...row, b[i]]);
  for (let col = 0; col < n; col++) {
    let pivotRow = col;
    let maxVal = Math.abs(M[col][col]);
    for (let r = col + 1; r < n; r++) {
      const val = Math.abs(M[r][col]);
      if (val > maxVal) {
        maxVal = val;
        pivotRow = r;
      }
    }
    if (maxVal < 1e-12) return null;
    if (pivotRow !== col) {
      const tmp = M[col];
      M[col] = M[pivotRow];
      M[pivotRow] = tmp;
    }
    const pivot = M[col][col];
    for (let r = col + 1; r < n; r++) {
      const factor = M[r][col] / pivot;
      M[r][col] = 0;
      for (let c = col + 1; c <= n; c++) {
        M[r][c] -= factor * M[col][c];
      }
    }
  }
  const x = new Array(n).fill(0);
  for (let r = n - 1; r >= 0; r--) {
    let sum2 = M[r][n];
    for (let c = r + 1; c < n; c++) {
      sum2 -= M[r][c] * x[c];
    }
    x[r] = sum2 / M[r][r];
  }
  return x;
}
function solveLeastSquares(F, z) {
  const m = F.length;
  if (m === 0) return null;
  const k = F[0].length;
  const FtF = Array.from({ length: k }, () => new Array(k).fill(0));
  const Ftz = new Array(k).fill(0);
  for (let i = 0; i < m; i++) {
    const row = F[i];
    const zi = z[i];
    for (let a = 0; a < k; a++) {
      Ftz[a] += row[a] * zi;
      for (let b = a; b < k; b++) {
        FtF[a][b] += row[a] * row[b];
      }
    }
  }
  for (let a = 0; a < k; a++) {
    for (let b = 0; b < a; b++) {
      FtF[a][b] = FtF[b][a];
    }
  }
  return solveLinearSystem(FtF, Ftz);
}
function invertMatrix(A) {
  const n = A.length;
  const aug = A.map((row, i) => {
    const ext = new Array(n).fill(0);
    ext[i] = 1;
    return [...row, ...ext];
  });
  for (let col = 0; col < n; col++) {
    let pivotRow = col;
    let maxVal = Math.abs(aug[col][col]);
    for (let r = col + 1; r < n; r++) {
      const val = Math.abs(aug[r][col]);
      if (val > maxVal) {
        maxVal = val;
        pivotRow = r;
      }
    }
    if (maxVal < 1e-12) return null;
    if (pivotRow !== col) {
      const tmp = aug[col];
      aug[col] = aug[pivotRow];
      aug[pivotRow] = tmp;
    }
    const pivot = aug[col][col];
    for (let c = 0; c < 2 * n; c++) aug[col][c] /= pivot;
    for (let r = 0; r < n; r++) {
      if (r === col) continue;
      const factor = aug[r][col];
      for (let c = 0; c < 2 * n; c++) {
        aug[r][c] -= factor * aug[col][c];
      }
    }
  }
  return aug.map((row) => row.slice(n));
}

// src/core/stats.js
var stats_exports = {};
__export(stats_exports, {
  computeStatistic: () => computeStatistic,
  covariance: () => covariance,
  default: () => stats_default,
  iqr: () => iqr,
  kurtosis: () => kurtosis,
  mean: () => mean,
  median: () => median,
  minMax: () => minMax,
  minority: () => minority,
  mode: () => mode,
  percentile: () => percentile,
  skewness: () => skewness,
  stdDev: () => stdDev,
  sum: () => sum,
  summarize: () => summarize,
  variance: () => variance,
  variety: () => variety
});
function sum(arr) {
  let s = 0;
  for (let i = 0; i < arr.length; i++) s += arr[i];
  return s;
}
function mean(arr) {
  return arr.length === 0 ? NaN : sum(arr) / arr.length;
}
function minMax(arr) {
  let min = Infinity;
  let max = -Infinity;
  for (let i = 0; i < arr.length; i++) {
    const v = arr[i];
    if (v < min) min = v;
    if (v > max) max = v;
  }
  return { min, max, range: arr.length > 0 ? max - min : NaN };
}
function median(arr) {
  const n = arr.length;
  if (n === 0) return NaN;
  const s = Array.from(arr).sort((a, b) => a - b);
  const mid = n >> 1;
  return n % 2 === 1 ? s[mid] : 0.5 * (s[mid - 1] + s[mid]);
}
function mode(arr) {
  if (arr.length === 0) return NaN;
  const freq = /* @__PURE__ */ new Map();
  let bestVal = arr[0];
  let bestCnt = 0;
  for (let i = 0; i < arr.length; i++) {
    const v = arr[i];
    const c = (freq.get(v) ?? 0) + 1;
    freq.set(v, c);
    if (c > bestCnt) {
      bestCnt = c;
      bestVal = v;
    }
  }
  return bestVal;
}
function minority(arr) {
  if (arr.length === 0) return NaN;
  const freq = /* @__PURE__ */ new Map();
  for (let i = 0; i < arr.length; i++) {
    const v = arr[i];
    freq.set(v, (freq.get(v) ?? 0) + 1);
  }
  let bestVal = arr[0];
  let bestCnt = Infinity;
  for (const [val, cnt] of freq.entries()) {
    if (cnt < bestCnt) {
      bestCnt = cnt;
      bestVal = val;
    }
  }
  return bestVal;
}
function variety(arr) {
  return new Set(arr).size;
}
function variance(arr, sample = false) {
  const n = arr.length;
  if (n === 0 || sample && n < 2) return NaN;
  const m = mean(arr);
  let s = 0;
  for (let i = 0; i < n; i++) {
    const d = arr[i] - m;
    s += d * d;
  }
  return s / (sample ? n - 1 : n);
}
function stdDev(arr, sample = false) {
  return Math.sqrt(variance(arr, sample));
}
function covariance(a, b, sample = false) {
  const n = Math.min(a.length, b.length);
  if (n === 0 || sample && n < 2) return NaN;
  const ma = mean(a);
  const mb = mean(b);
  let s = 0;
  for (let i = 0; i < n; i++) s += (a[i] - ma) * (b[i] - mb);
  return s / (sample ? n - 1 : n);
}
function percentile(arr, p) {
  if (arr.length === 0) return NaN;
  const s = Array.from(arr).sort((a, b) => a - b);
  const idx = Math.max(0, Math.min(100, p)) / 100 * (s.length - 1);
  const lo = Math.floor(idx);
  const hi = Math.ceil(idx);
  return lo === hi ? s[lo] : s[lo] + (s[hi] - s[lo]) * (idx - lo);
}
function iqr(arr) {
  if (arr.length === 0) return NaN;
  return percentile(arr, 75) - percentile(arr, 25);
}
function skewness(arr) {
  const n = arr.length;
  if (n < 3) return NaN;
  const m = mean(arr);
  const sd = stdDev(arr, false);
  if (sd < 1e-12) return 0;
  let s = 0;
  for (let i = 0; i < n; i++) s += Math.pow((arr[i] - m) / sd, 3);
  return s / n;
}
function kurtosis(arr) {
  const n = arr.length;
  if (n < 4) return NaN;
  const m = mean(arr);
  const sd = stdDev(arr, false);
  if (sd < 1e-12) return 0;
  let s = 0;
  for (let i = 0; i < n; i++) s += Math.pow((arr[i] - m) / sd, 4);
  return s / n - 3;
}
function summarize(values) {
  const n = values.length;
  if (n === 0) {
    return {
      count: 0,
      sum: 0,
      min: null,
      max: null,
      range: null,
      mean: null,
      median: null,
      variance: null,
      stdDev: null
    };
  }
  const { min, max, range } = minMax(values);
  const v = variance(values, false);
  return {
    count: n,
    sum: sum(values),
    min,
    max,
    range,
    mean: mean(values),
    median: median(values),
    variance: v,
    stdDev: Math.sqrt(v)
  };
}
function computeStatistic(values, stat) {
  switch (stat) {
    case "sum":
      return sum(values);
    case "min":
      return minMax(values).min;
    case "max":
      return minMax(values).max;
    case "range":
      return minMax(values).range;
    case "median":
      return median(values);
    case "iqr":
      return iqr(values);
    case "variety":
      return variety(values);
    case "majority":
      return mode(values);
    case "minority":
      return minority(values);
    case "variance":
      return variance(values, false);
    case "stdDev":
      return stdDev(values, false);
    case "skewness":
      return values.length < 3 ? 0 : skewness(values);
    case "kurtosis":
      return values.length < 4 ? 0 : kurtosis(values);
    case "mean":
    default:
      return mean(values);
  }
}
var stats_default = {
  sum,
  mean,
  minMax,
  median,
  mode,
  minority,
  variety,
  variance,
  stdDev,
  covariance,
  percentile,
  iqr,
  skewness,
  kurtosis,
  summarize,
  computeStatistic
};

// src/core/window.js
function readValidWindow3x3(grid, col, row, target, band = 0) {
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
function computeWindowDerivatives(z, csX, csY, zFactor = 1, method = "horn") {
  const z0 = z[0], z1 = z[1], z2 = z[2];
  const z3 = z[3], z5 = z[5];
  const z6 = z[6], z7 = z[7], z8 = z[8];
  switch (method) {
    case "unwin":
    case "zevenbergenThorne":
      return {
        p: (z5 - z3) * zFactor / (2 * csX),
        q: (z7 - z1) * zFactor / (2 * csY)
      };
    case "evansYoung":
      return {
        p: (z2 + z5 + z8 - z0 - z3 - z6) * zFactor / (6 * csX),
        q: (z6 + z7 + z8 - z0 - z1 - z2) * zFactor / (6 * csY)
      };
    case "chu":
      return {
        p: (z2 + z8 - z0 - z6) * zFactor / (4 * csX),
        q: (z6 + z8 - z0 - z2) * zFactor / (4 * csY)
      };
    case "jones":
    case "horn":
    default:
      return {
        p: (z2 + 2 * z5 + z8 - z0 - 2 * z3 - z6) * zFactor / (8 * csX),
        q: (z6 + 2 * z7 + z8 - z0 - 2 * z1 - z2) * zFactor / (8 * csY)
      };
  }
}
function forEachWindow3x3(grid, { zFactor = 1, method = "horn", band = 0 } = {}, callback) {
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

// src/model/HydroCell.js
var HydroCell = class _HydroCell {
  /**
   * @param {number} x Indice colonna (col)
   * @param {number} y Indice riga (row)
   * @param {number} z Valore (quota o distanza/accumulo)
   */
  constructor(x, y, z) {
    this.x = x;
    this.y = y;
    this.z = z;
  }
  /**
   * Confronta due celle in ordine crescente rispetto a z.
   * @param {HydroCell} other
   * @returns {number}
   */
  compareTo(other) {
    if (this.z > other.z) return 1;
    if (this.z < other.z) return -1;
    return 0;
  }
  equals(other) {
    return other instanceof _HydroCell && this.x === other.x && this.y === other.y;
  }
  toString() {
    return `HydroCell(x=${this.x}, y=${this.y}, z=${this.z})`;
  }
};
var MinHeap = class {
  /**
   * @param {(a: any, b: any) => number} [compareFn]
   */
  constructor(compareFn = (a, b) => a.compareTo(b)) {
    this.items = [];
    this.compareFn = compareFn;
  }
  get size() {
    return this.items.length;
  }
  isEmpty() {
    return this.items.length === 0;
  }
  push(item) {
    this.items.push(item);
    this._siftUp(this.items.length - 1);
  }
  pop() {
    if (this.items.length === 0) return null;
    const top = this.items[0];
    const last = this.items.pop();
    if (this.items.length > 0) {
      this.items[0] = last;
      this._siftDown(0);
    }
    return top;
  }
  peek() {
    return this.items.length > 0 ? this.items[0] : null;
  }
  _siftUp(idx) {
    while (idx > 0) {
      const parent = idx - 1 >> 1;
      if (this.compareFn(this.items[idx], this.items[parent]) < 0) {
        const tmp = this.items[idx];
        this.items[idx] = this.items[parent];
        this.items[parent] = tmp;
        idx = parent;
      } else {
        break;
      }
    }
  }
  _siftDown(idx) {
    const n = this.items.length;
    while (true) {
      let smallest = idx;
      const left = idx * 2 + 1;
      const right = left + 1;
      if (left < n && this.compareFn(this.items[left], this.items[smallest]) < 0) {
        smallest = left;
      }
      if (right < n && this.compareFn(this.items[right], this.items[smallest]) < 0) {
        smallest = right;
      }
      if (smallest !== idx) {
        const tmp = this.items[idx];
        this.items[idx] = this.items[smallest];
        this.items[smallest] = tmp;
        idx = smallest;
      } else {
        break;
      }
    }
  }
};

// src/model/PriorityGridCell.js
var PriorityGridCell = class {
  /**
   * @param {number} row
   * @param {number} col
   * @param {number} z
   * @param {number} [z2=0]
   * @param {number} [flatIndex=0]
   * @param {number} [elevMultiplier=10000]
   */
  constructor(row, col, z, z2 = 0, flatIndex = 0, elevMultiplier = 1e4) {
    this.row = row;
    this.col = col;
    this.z = z;
    this.z2 = z2;
    this.flatIndex = flatIndex;
    this.elevMultiplier = elevMultiplier;
  }
  /**
   * Confronto prioritario per quota z (tie-break su z2 poi flatIndex).
   * @param {PriorityGridCell} other
   * @returns {number}
   */
  compareTo(other) {
    if (this.z > other.z) return 1;
    if (this.z < other.z) return -1;
    if (this.z2 > other.z2) return 1;
    if (this.z2 < other.z2) return -1;
    if (this.flatIndex > other.flatIndex) return 1;
    if (this.flatIndex < other.flatIndex) return -1;
    return 0;
  }
  /**
   * Chiave composita intera compatibile con lo schema Lindsay 2016.
   */
  getCompositeKey() {
    return this.z * this.elevMultiplier + this.z2;
  }
};

// src/utils/RasterUtils.js
var RasterUtils_exports = {};
__export(RasterUtils_exports, {
  areSpatiallyConsistent: () => areSpatiallyConsistent,
  clipRasterToPolygon: () => clipRasterToPolygon,
  default: () => RasterUtils_default,
  doesContainFractionalData: () => doesContainFractionalData,
  doesContainNegativeData: () => doesContainNegativeData,
  intersectEnvelopes: () => intersectEnvelopes,
  isBinaryRaster: () => isBinaryRaster,
  isCategoricalRaster: () => isCategoricalRaster,
  isGeographicByEnvelope: () => isGeographicByEnvelope,
  isGeographicCrs: () => isGeographicCrs,
  isSpatiallyConsistentWith: () => isSpatiallyConsistentWith,
  isWebMercatorCrs: () => isWebMercatorCrs,
  rasterToArray: () => rasterToArray,
  rasterToUniqueValues: () => rasterToUniqueValues,
  unionEnvelopes: () => unionEnvelopes,
  zConvFactor: () => zConvFactor
});

// src/converter/WorldGridConverter.js
var WorldGridConverter = class {
  /**
   * @param {import('../core/RasterGrid.js').RasterGrid} grid
   */
  constructor(grid) {
    this.grid = grid;
    this.env = grid.envelope;
    this.nx = grid.width;
    this.ny = grid.height;
    this.dx = (this.env.maxX - this.env.minX) / this.nx;
    this.dy = (this.env.maxY - this.env.minY) / this.ny;
  }
  /**
   * Coordinate griglia (col, row) -> centro cella in coordinate mondo {x, y}.
   * @param {number} col
   * @param {number} row
   * @returns {{x: number, y: number}}
   */
  getWorldCoordsFromGridCoords(col, row) {
    return {
      x: this.env.minX + (col + 0.5) * this.dx,
      y: this.env.maxY - (row + 0.5) * this.dy
    };
  }
  /**
   * Coordinate mondo (x, y) -> indici griglia interi {x: col, y: row}.
   * @param {number} worldX
   * @param {number} worldY
   * @returns {{x: number, y: number, col: number, row: number}}
   */
  getGridCoordsFromWorldCoords(worldX, worldY) {
    const col = Math.floor((worldX - this.env.minX) / this.dx);
    const row = Math.floor((this.env.maxY - worldY) / this.dy);
    return { x: col, y: row, col, row };
  }
  /**
   * Verifica se le coordinate mondo ricadono dentro l'inviluppo del raster.
   * @param {number} worldX
   * @param {number} worldY
   * @returns {boolean}
   */
  isInsideExtent(worldX, worldY) {
    return worldX >= this.env.minX && worldX <= this.env.maxX && worldY >= this.env.minY && worldY <= this.env.maxY;
  }
};
function getWorldCoordsFromGridCoords(grid, col, row) {
  return new WorldGridConverter(grid).getWorldCoordsFromGridCoords(col, row);
}
function getGridCoordsFromWorldCoords(grid, worldX, worldY) {
  return new WorldGridConverter(grid).getGridCoordsFromWorldCoords(worldX, worldY);
}

// src/utils/VectorUtils.js
var VectorUtils_exports = {};
__export(VectorUtils_exports, {
  computeBounds: () => computeBounds,
  convexHull: () => convexHull,
  default: () => VectorUtils_default,
  getAverage2DDistance: () => getAverage2DDistance,
  multiplyVertices: () => multiplyVertices,
  pointInPolygon: () => pointInPolygon,
  pointInRing: () => pointInRing,
  ringArea: () => ringArea
});
function computeBounds(points) {
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const p of points) {
    if (p.x < minX) minX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.x > maxX) maxX = p.x;
    if (p.y > maxY) maxY = p.y;
  }
  return { minX, minY, maxX, maxY };
}
function convexHull(points) {
  if (points.length <= 2) return points.slice();
  const pts = points.slice().sort((a, b) => a.x === b.x ? a.y - b.y : a.x - b.x);
  const cross = (o, a, b) => (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);
  const lower = [];
  for (const p of pts) {
    while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], p) <= 0) {
      lower.pop();
    }
    lower.push(p);
  }
  const upper = [];
  for (let i = pts.length - 1; i >= 0; i--) {
    const p = pts[i];
    while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], p) <= 0) {
      upper.pop();
    }
    upper.push(p);
  }
  lower.pop();
  upper.pop();
  const hull = lower.concat(upper);
  if (hull.length > 0) hull.push(hull[0]);
  return hull;
}
function pointInRing(x, y, ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = ring[i].x, yi = ring[i].y;
    const xj = ring[j].x, yj = ring[j].y;
    const intersect = yi > y !== yj > y && x < (xj - xi) * (y - yi) / (yj - yi + 1e-18) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}
function pointInPolygon(x, y, polygon) {
  const outer = Array.isArray(polygon) ? polygon : polygon.outer;
  if (!outer || !pointInRing(x, y, outer)) return false;
  if (!Array.isArray(polygon) && Array.isArray(polygon.holes)) {
    for (const hole of polygon.holes) {
      if (pointInRing(x, y, hole)) return false;
    }
  }
  return true;
}
function ringArea(ring) {
  let area = 0;
  for (let i = 0, n = ring.length; i < n; i++) {
    const p1 = ring[i];
    const p2 = ring[(i + 1) % n];
    area += p1.x * p2.y - p2.x * p1.y;
  }
  return area * 0.5;
}
function getAverage2DDistance(coords) {
  if (coords.length < 2) return 0;
  let total = 0;
  for (let i = 1; i < coords.length; i++) {
    total += Math.hypot(coords[i].x - coords[i - 1].x, coords[i].y - coords[i - 1].y);
  }
  return total / (coords.length - 1);
}
function multiplyVertices(line, maxSegmentLength) {
  if (line.length < 2 || maxSegmentLength <= 0) return line.slice();
  const out = [line[0]];
  for (let i = 1; i < line.length; i++) {
    const a = line[i - 1];
    const b = line[i];
    const d = Math.hypot(b.x - a.x, b.y - a.y);
    const steps = Math.max(1, Math.ceil(d / maxSegmentLength));
    for (let s = 1; s <= steps; s++) {
      const t = s / steps;
      out.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
    }
  }
  return out;
}
var VectorUtils_default = {
  computeBounds,
  convexHull,
  pointInRing,
  pointInPolygon,
  ringArea,
  getAverage2DDistance,
  multiplyVertices
};

// src/utils/DataUtils.js
var DataUtils_exports = {};
__export(DataUtils_exports, {
  buildClassesTable: () => buildClassesTable,
  buildHistogram: () => buildHistogram,
  countUniqueValues: () => countUniqueValues,
  default: () => DataUtils_default,
  doesContainFractionalData: () => doesContainFractionalData,
  doesContainNegativeData: () => doesContainNegativeData,
  isBinaryData: () => isBinaryData
});
function countUniqueValues(grid, band = 0, limit = 1e4) {
  const buf = grid.getBand(band);
  const map = /* @__PURE__ */ new Map();
  for (let i = 0; i < buf.length; i++) {
    const v = buf[i];
    if (grid.isNoData(v)) continue;
    map.set(v, (map.get(v) ?? 0) + 1);
    if (map.size > limit) return { count: map.size, overflow: true, map };
  }
  return { count: map.size, overflow: false, map };
}
function buildHistogram(grid, bins = 64, band = 0) {
  const stats = grid.computeStats(band);
  if (!Number.isFinite(stats.min) || stats.count === 0) {
    return { bins: [], min: NaN, max: NaN, count: 0 };
  }
  const range = stats.max - stats.min || 1;
  const counts = new Array(bins).fill(0);
  const buf = grid.getBand(band);
  for (let i = 0; i < buf.length; i++) {
    const v = buf[i];
    if (grid.isNoData(v)) continue;
    let b = Math.floor((v - stats.min) / range * bins);
    if (b >= bins) b = bins - 1;
    if (b < 0) b = 0;
    counts[b]++;
  }
  const step = range / bins;
  const entries = counts.map((count, i) => ({
    index: i,
    min: stats.min + i * step,
    max: stats.min + (i + 1) * step,
    center: stats.min + (i + 0.5) * step,
    count,
    frequency: count / stats.count
  }));
  return { bins: entries, min: stats.min, max: stats.max, count: stats.count };
}
function buildClassesTable(grid, band = 0) {
  const { map } = countUniqueValues(grid, band, 256);
  const values = Array.from(map.keys()).sort((a, b) => a - b);
  return values.map((value) => ({
    value,
    count: map.get(value)
  }));
}
function isBinaryData(grid, band = 0) {
  const { map, overflow } = countUniqueValues(grid, band, 3);
  if (overflow) return false;
  return map.size <= 2;
}
function doesContainNegativeData(grid, band = 0) {
  const buf = grid.getBand(band);
  for (let i = 0; i < buf.length; i++) {
    const v = buf[i];
    if (!grid.isNoData(v) && v < 0) return true;
  }
  return false;
}
function doesContainFractionalData(grid, band = 0) {
  const buf = grid.getBand(band);
  for (let i = 0; i < buf.length; i++) {
    const v = buf[i];
    if (!grid.isNoData(v) && Math.abs(v - Math.trunc(v)) > 1e-6) return true;
  }
  return false;
}
var DataUtils_default = {
  countUniqueValues,
  buildHistogram,
  buildClassesTable,
  isBinaryData,
  doesContainNegativeData,
  doesContainFractionalData
};

// src/utils/RasterUtils.js
function isGeographicByEnvelope(envelope) {
  return envelope.minX >= -180.5 && envelope.maxX <= 180.5 && envelope.minY >= -90.5 && envelope.maxY <= 90.5 && envelope.maxX - envelope.minX <= 360.5 && envelope.maxY - envelope.minY <= 180.5;
}
var GEOGRAPHIC_CRS = /^EPSG:(4326|4269|4258|4140|4617)$/i;
var WEB_MERCATOR_CRS = /^EPSG:3857$/i;
function isWebMercatorCrs(crs = null) {
  return Boolean(crs && WEB_MERCATOR_CRS.test(String(crs).trim()));
}
function isGeographicCrs(envelope, crs = null) {
  if (crs) {
    const clean = String(crs).trim();
    if (WEB_MERCATOR_CRS.test(clean)) return false;
    return GEOGRAPHIC_CRS.test(clean);
  }
  return isGeographicByEnvelope(envelope);
}
function zConvFactor(envelope, crs = null) {
  if (isWebMercatorCrs(crs)) {
    const midY = (envelope.minY + envelope.maxY) * 0.5;
    const latRad = 2 * Math.atan(Math.exp(midY / 6378137)) - Math.PI / 2;
    return Math.max(1e-6, Math.cos(latRad));
  }
  if (!isGeographicCrs(envelope, crs)) {
    return 1;
  }
  const midLatRad = (envelope.minY + envelope.maxY) * 0.5 * (Math.PI / 180);
  const metersPerDeg = 111320 * Math.cos(midLatRad);
  return metersPerDeg > 1e-6 ? 1 / metersPerDeg : 1;
}
function isSpatiallyConsistentWith(gridA, gridB, eps = 1e-6) {
  if (gridA.width !== gridB.width || gridA.height !== gridB.height) return false;
  return Math.abs(gridA.envelope.minX - gridB.envelope.minX) <= eps && Math.abs(gridA.envelope.minY - gridB.envelope.minY) <= eps && Math.abs(gridA.envelope.maxX - gridB.envelope.maxX) <= eps && Math.abs(gridA.envelope.maxY - gridB.envelope.maxY) <= eps;
}
function areSpatiallyConsistent(grids, eps = 1e-6) {
  if (!grids || grids.length <= 1) return true;
  const ref = grids[0];
  for (let i = 1; i < grids.length; i++) {
    if (!isSpatiallyConsistentWith(ref, grids[i], eps)) return false;
  }
  return true;
}
function rasterToArray(grid, band = 0) {
  const buf = grid.getBand(band);
  const vals = [];
  for (let i = 0; i < buf.length; i++) {
    const v = buf[i];
    if (!grid.isNoData(v)) vals.push(v);
  }
  return vals;
}
function rasterToUniqueValues(grid, band = 0, limit = 1e4) {
  const { map } = countUniqueValues(grid, band, limit);
  return Array.from(map.keys()).sort((a, b) => a - b);
}
function isBinaryRaster(grid, band = 0) {
  return isBinaryData(grid, band);
}
function isCategoricalRaster(grid, band = 0, maxClasses = 32) {
  if (doesContainFractionalData(grid, band)) return false;
  const { count, overflow } = countUniqueValues(grid, band, maxClasses);
  return !overflow && count <= maxClasses;
}
function clipRasterToPolygon(grid, polygon, invert = false) {
  const out = RasterGrid.like(grid, { name: `${grid.name}_clipped` });
  const conv = new WorldGridConverter(grid);
  for (let r = 0; r < grid.height; r++) {
    for (let c = 0; c < grid.width; c++) {
      const { x, y } = conv.getWorldCoordsFromGridCoords(c, r);
      const inside = pointInPolygon(x, y, polygon);
      const keep = invert ? !inside : inside;
      out.setValue(c, r, keep ? grid.getValue(c, r) : grid.noData);
    }
  }
  return out;
}
function intersectEnvelopes(grids) {
  let minX = -Infinity, minY = -Infinity, maxX = Infinity, maxY = Infinity;
  for (const g of grids) {
    if (g.envelope.minX > minX) minX = g.envelope.minX;
    if (g.envelope.minY > minY) minY = g.envelope.minY;
    if (g.envelope.maxX < maxX) maxX = g.envelope.maxX;
    if (g.envelope.maxY < maxY) maxY = g.envelope.maxY;
  }
  if (minX >= maxX || minY >= maxY) return null;
  return { minX, minY, maxX, maxY };
}
function unionEnvelopes(grids) {
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const g of grids) {
    if (g.envelope.minX < minX) minX = g.envelope.minX;
    if (g.envelope.minY < minY) minY = g.envelope.minY;
    if (g.envelope.maxX > maxX) maxX = g.envelope.maxX;
    if (g.envelope.maxY > maxY) maxY = g.envelope.maxY;
  }
  return { minX, minY, maxX, maxY };
}
var RasterUtils_default = {
  isGeographicByEnvelope,
  isWebMercatorCrs,
  isGeographicCrs,
  zConvFactor,
  isSpatiallyConsistentWith,
  areSpatiallyConsistent,
  rasterToArray,
  rasterToUniqueValues,
  isBinaryRaster,
  isCategoricalRaster,
  clipRasterToPolygon,
  intersectEnvelopes,
  unionEnvelopes,
  doesContainNegativeData,
  doesContainFractionalData
};

// src/model/RasterLayer.js
var DIR_DX = [1, 1, 0, -1, -1, -1, 0, 1];
var DIR_DY = [0, -1, -1, -1, 0, 1, 1, 1];
var DIR_ARCGIS = [1, 128, 64, 32, 16, 8, 4, 2];
var DIR_QGIS = [1, 2, 3, 4, 5, 6, 7, 8];
var DIR_DEGREE = [90, 45, 0, 315, 270, 225, 180, 135];
var DIR_OPPOSITE = [4, 5, 6, 7, 0, 1, 2, 3];
var RasterLayer = class {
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
    this.hydroMethod = options.hydroMethod ?? "D8";
    this.neighborhood = options.neighborhood ?? "SQUARE";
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
      this.cellSizeX,
      this._diagDist,
      this.cellSizeY,
      this._diagDist,
      this.cellSizeX,
      this._diagDist,
      this.cellSizeY,
      this._diagDist
    ];
  }
  getNX() {
    return this.cols;
  }
  getNY() {
    return this.rows;
  }
  getCellSize() {
    return this.cellSize;
  }
  getNoDataValue() {
    return this.noData;
  }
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
    if (this.hydroMethod === "RHO8") {
      const candidates = [];
      for (let i = 0; i < 8; i++) {
        const nz = this.getCellValueAsDouble(col + DIR_DX[i], row + DIR_DY[i]);
        if (this.isNoDataValue(nz)) continue;
        const slope = (z - nz) * this.zFactor / this._dist[i];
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
      const slope = (z - nz) * this.zFactor / this._dist[i];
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
    const { p, q } = computeWindowDerivatives(z, this.cellSizeX, this.cellSizeY, this.zFactor, "horn");
    return Math.hypot(p, q);
  }
  getSlopeRadians(col, row) {
    const s = this.getSlope(col, row);
    return this.isNoDataValue(s) ? this.noData : Math.atan(s);
  }
  getSlopeInDegrees(col, row) {
    const s = this.getSlopeRadians(col, row);
    return this.isNoDataValue(s) ? this.noData : s * 180 / Math.PI;
  }
  /**
   * Orientamento (aspect) in radianti [0..2*PI), 0 = Nord, senso orario, -1 = piano.
   */
  getAspectRadians(col, row) {
    const z = this.getSubMatrix3x3(col, row);
    for (let i = 0; i < 9; i++) {
      if (this.isNoDataValue(z[i])) return this.noData;
    }
    const { p, q } = computeWindowDerivatives(z, this.cellSizeX, this.cellSizeY, 1, "horn");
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
      const midLatRad = (this.envelope.minY + this.envelope.maxY) * 0.5 * (Math.PI / 180);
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
  hydrologicalPath(col, row, maxSteps = 1e5) {
    const path = [];
    const visited = /* @__PURE__ */ new Set();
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
};

// src/structures/BooleanBitArray2D.js
var BooleanBitArray2D = class {
  /**
   * @param {number} rows Numero di righe
   * @param {number} cols Numero di colonne
   */
  constructor(rows, cols) {
    this.rows = rows;
    this.cols = cols;
    this.numBits = rows * cols;
    this.data = new Uint8Array(Math.ceil(this.numBits / 8));
  }
  /**
   * @param {number} row
   * @param {number} col
   * @returns {boolean}
   */
  getValue(row, col) {
    if (row < 0 || row >= this.rows || col < 0 || col >= this.cols) return false;
    const bitIndex = row * this.cols + col;
    const byteIndex = bitIndex >>> 3;
    const bitOffset = bitIndex & 7;
    return (this.data[byteIndex] >>> bitOffset & 1) === 1;
  }
  /**
   * @param {number} row
   * @param {number} col
   * @param {boolean} value
   */
  setValue(row, col, value) {
    if (row < 0 || row >= this.rows || col < 0 || col >= this.cols) return;
    const bitIndex = row * this.cols + col;
    const byteIndex = bitIndex >>> 3;
    const bitOffset = bitIndex & 7;
    if (value) {
      this.data[byteIndex] |= 1 << bitOffset;
    } else {
      this.data[byteIndex] &= ~(1 << bitOffset);
    }
  }
  clear() {
    this.data.fill(0);
  }
};

// src/structures/KdTree.js
var KdTree = class {
  /**
   * @param {number} dimensions
   * @param {number} [bucketCapacity=24]
   * @param {(a: number[], b: number[]) => number} [distanceFn]
   */
  constructor(dimensions, bucketCapacity = 24, distanceFn = sqrEuclidDistance) {
    this.dimensions = dimensions;
    this.bucketCapacity = bucketCapacity;
    this.distanceFn = distanceFn;
    this.points = [];
    this.root = null;
  }
  addPoint(coords, value) {
    this.points.push({ coords: Array.from(coords), value });
    this.root = null;
  }
  build() {
    this.root = this._buildNode(this.points.slice(), 0);
  }
  _buildNode(items, depth) {
    if (items.length === 0) return null;
    if (items.length <= this.bucketCapacity) {
      return { leaf: true, items };
    }
    const axis = depth % this.dimensions;
    items.sort((a, b) => a.coords[axis] - b.coords[axis]);
    const mid = items.length >> 1;
    const splitVal = items[mid].coords[axis];
    return {
      leaf: false,
      axis,
      splitVal,
      left: this._buildNode(items.slice(0, mid), depth + 1),
      right: this._buildNode(items.slice(mid), depth + 1)
    };
  }
  /**
   * Restituisce i k vicini più prossimi a `target`.
   * @param {number[]} target
   * @param {number} k
   * @returns {Array<{value: any, coords: number[], distance: number}>}
   */
  nearestNeighbor(target, k = 1) {
    if (!this.root) this.build();
    const best = [];
    const pushBest = (entry) => {
      best.push(entry);
      best.sort((a, b) => a.distance - b.distance);
      if (best.length > k) best.pop();
    };
    const search = (node) => {
      if (!node) return;
      if (node.leaf) {
        for (const item of node.items) {
          const d = this.distanceFn(target, item.coords);
          if (best.length < k || d < best[best.length - 1].distance) {
            pushBest({ value: item.value, coords: item.coords, distance: d });
          }
        }
        return;
      }
      const diff = target[node.axis] - node.splitVal;
      const first = diff <= 0 ? node.left : node.right;
      const second = diff <= 0 ? node.right : node.left;
      search(first);
      const axisDist = diff * diff;
      if (best.length < k || axisDist <= best[best.length - 1].distance) {
        search(second);
      }
    };
    search(this.root);
    return best;
  }
  /**
   * Restituisce tutti i punti entro la distanza massima `range` (nella metrica del KdTree).
   * @param {number[]} target
   * @param {number} range
   * @returns {Array<{value: any, coords: number[], distance: number}>}
   */
  neighborsWithinRange(target, range) {
    if (!this.root) this.build();
    const results = [];
    const isSqr = this.distanceFn === sqrEuclidDistance;
    const maxDist = isSqr ? range * range : range;
    const search = (node) => {
      if (!node) return;
      if (node.leaf) {
        for (const item of node.items) {
          const d = this.distanceFn(target, item.coords);
          if (d <= maxDist) {
            results.push({ value: item.value, coords: item.coords, distance: isSqr ? Math.sqrt(d) : d });
          }
        }
        return;
      }
      const diff = target[node.axis] - node.splitVal;
      const first = diff <= 0 ? node.left : node.right;
      const second = diff <= 0 ? node.right : node.left;
      search(first);
      if (Math.abs(diff) <= range) {
        search(second);
      }
    };
    search(this.root);
    return results;
  }
  /**
   * Ricerca vicini più prossimi suddivisa in 4 quadranti attorno a `target`.
   * @param {number[]} target
   * @param {number} maxPerQuadrant
   */
  nearestNeighborsByQuadrant(target, maxPerQuadrant = 2) {
    const all = this.neighborsWithinRange(target, Infinity);
    const quads = [[], [], [], []];
    for (const p of all) {
      const dx = p.coords[0] - target[0];
      const dy = p.coords[1] - target[1];
      const q = dx >= 0 ? dy >= 0 ? 0 : 3 : dy >= 0 ? 1 : 2;
      quads[q].push(p);
    }
    const out = [];
    for (const q of quads) {
      q.sort((a, b) => a.distance - b.distance);
      out.push(...q.slice(0, maxPerQuadrant));
    }
    return out;
  }
};
function sqrEuclidDistance(a, b) {
  let s = 0;
  for (let i = 0; i < a.length; i++) {
    const d = a[i] - b[i];
    s += d * d;
  }
  return s;
}
function manhattanDistance(a, b) {
  let s = 0;
  for (let i = 0; i < a.length; i++) s += Math.abs(a[i] - b[i]);
  return s;
}
function chebyshevDistance(a, b) {
  let m = 0;
  for (let i = 0; i < a.length; i++) {
    const d = Math.abs(a[i] - b[i]);
    if (d > m) m = d;
  }
  return m;
}
function chamferDistance(a, b) {
  const dx = Math.abs((a[0] ?? 0) - (b[0] ?? 0));
  const dy = Math.abs((a[1] ?? 0) - (b[1] ?? 0));
  const min = Math.min(dx, dy);
  const max = Math.max(dx, dy);
  return min * 1.4142135623730951 + (max - min);
}
function createSqrEuclidTree(dimensions = 2) {
  return new KdTree(dimensions, 24, sqrEuclidDistance);
}
function createWeightedSqrEuclidTree(dimensions, weights) {
  return new KdTree(dimensions, 24, (a, b) => {
    let s = 0;
    for (let i = 0; i < a.length; i++) {
      const d = a[i] - b[i];
      s += (weights[i] ?? 1) * d * d;
    }
    return s;
  });
}
function createManhattanTree(dimensions = 2) {
  return new KdTree(dimensions, 24, manhattanDistance);
}
function createChebyshevTree(dimensions = 2) {
  return new KdTree(dimensions, 24, chebyshevDistance);
}
function createChamferTree(dimensions = 2) {
  return new KdTree(dimensions, 24, chamferDistance);
}

// src/utils/MathUtils.js
var M_TO_CM = 100;
var M_TO_MM = 1e3;
var M_TO_KM = 1e-3;
var M_TO_FEET = 3.280839895013123;
var M_TO_YARD = 1.0936132983377078;
var M_TO_MILE = 621371192237334e-18;
var SQM_TO_SQKM = 1e-6;
var SQM_TO_HA = 1e-4;
var SQM_TO_ACRE = 2471053814671653e-19;
var RAD_TO_DEG = 180 / Math.PI;
var DEG_TO_RAD = Math.PI / 180;
var SQRT2 = Math.SQRT2;
function toDegrees(rad) {
  return rad * RAD_TO_DEG;
}
function toRadians(deg) {
  return deg * DEG_TO_RAD;
}
function roundTo(value, decimals = 2) {
  if (!Number.isFinite(value)) return value;
  const f = Math.pow(10, decimals);
  return Math.round(value * f) / f;
}
function d2s(value, decimals = 4) {
  if (!Number.isFinite(value)) return "NaN";
  return Number(value.toFixed(decimals)).toString();
}
function erf(x) {
  const sign = x >= 0 ? 1 : -1;
  const ax = Math.abs(x);
  const a1 = 0.254829592;
  const a2 = -0.284496736;
  const a3 = 1.421413741;
  const a4 = -1.453152027;
  const a5 = 1.061405429;
  const p = 0.3275911;
  const t = 1 / (1 + p * ax);
  const y = 1 - ((((a5 * t + a4) * t + a3) * t + a2) * t + a1) * t * Math.exp(-ax * ax);
  return sign * y;
}
function azimuth(x1, y1, x2, y2) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  if (dx === 0 && dy === 0) return -1;
  let deg = Math.atan2(dx, dy) * RAD_TO_DEG;
  if (deg < 0) deg += 360;
  return deg;
}
function distance2D(x1, y1, x2, y2) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  return Math.sqrt(dx * dx + dy * dy);
}
function distance3D(x1, y1, z1, x2, y2, z2) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const dz = z2 - z1;
  return Math.sqrt(dx * dx + dy * dy + dz * dz);
}
function kernelValue(u, type = "quartic") {
  const au = Math.abs(u);
  switch (type.toLowerCase()) {
    case "uniform":
      return au <= 1 ? 0.5 : 0;
    case "triangular":
      return au <= 1 ? 1 - au : 0;
    case "epanechnikov":
      return au <= 1 ? 0.75 * (1 - u * u) : 0;
    case "quartic":
    case "biweight":
      return au <= 1 ? 15 / 16 * Math.pow(1 - u * u, 2) : 0;
    case "triweight":
      return au <= 1 ? 35 / 32 * Math.pow(1 - u * u, 3) : 0;
    case "cosine":
      return au <= 1 ? Math.PI / 4 * Math.cos(Math.PI / 2 * u) : 0;
    case "gaussian":
      return 1 / Math.sqrt(2 * Math.PI) * Math.exp(-0.5 * u * u);
    case "silverman":
      return 0.5 * Math.exp(-au / SQRT2) * Math.sin(au / SQRT2 + Math.PI / 4);
    default:
      return au <= 1 ? 3 / Math.PI * Math.pow(1 - u * u, 2) : 0;
  }
}
function metersConversionFactor(unit = "m") {
  switch (unit.toLowerCase()) {
    case "cm":
      return M_TO_CM;
    case "mm":
      return M_TO_MM;
    case "km":
      return M_TO_KM;
    case "ft":
    case "feet":
      return M_TO_FEET;
    case "yd":
    case "yard":
      return M_TO_YARD;
    case "mi":
    case "mile":
      return M_TO_MILE;
    case "m":
    default:
      return 1;
  }
}
function fit(value, min, max) {
  if (value < min) return min;
  if (value > max) return max;
  return value;
}
var MathUtils = {
  M_TO_CM,
  M_TO_MM,
  M_TO_KM,
  M_TO_FEET,
  M_TO_YARD,
  M_TO_MILE,
  SQM_TO_SQKM,
  SQM_TO_HA,
  SQM_TO_ACRE,
  RAD_TO_DEG,
  DEG_TO_RAD,
  SQRT2,
  toDegrees,
  toRadians,
  roundTo,
  d2s,
  erf,
  azimuth,
  distance2D,
  distance3D,
  kernelValue,
  metersConversionFactor,
  sum,
  mean,
  variance,
  stdDev,
  fit
};

// src/utils/StringUtils.js
function removeAccents(str) {
  if (!str) return "";
  return String(str).normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}
function sanitizeIdentifier(str) {
  return removeAccents(str).replace(/[^a-zA-Z0-9_]+/g, "_").replace(/^_+|_+$/g, "");
}
function formatNumber(val, decimals = 3) {
  if (!Number.isFinite(val)) return "N/D";
  return Number(val).toFixed(decimals);
}
function splitLines(text) {
  return String(text ?? "").split(/\r?\n/);
}
function getExtension(filename) {
  const idx = String(filename ?? "").lastIndexOf(".");
  return idx >= 0 ? filename.slice(idx + 1).toLowerCase() : "";
}
function stripExtension(filename) {
  const idx = String(filename ?? "").lastIndexOf(".");
  return idx >= 0 ? filename.slice(0, idx) : String(filename ?? "");
}
var StringUtils = {
  removeAccents,
  sanitizeIdentifier,
  formatNumber,
  splitLines,
  getExtension,
  stripExtension
};

// src/algorithms/data/LASReader.js
var LASReader = class {
  /**
   * @param {ArrayBuffer} buffer Contenuto binario del file .las
   */
  constructor(buffer) {
    this.buffer = buffer;
    this.view = new DataView(buffer);
    this.header = this._readHeader();
  }
  _readAscii(offset, length) {
    let out = "";
    for (let i = 0; i < length; i++) {
      const ch = this.view.getUint8(offset + i);
      if (ch === 0) break;
      out += String.fromCharCode(ch);
    }
    return out;
  }
  _readHeader() {
    const v = this.view;
    const signature = this._readAscii(0, 4);
    if (signature !== "LASF") {
      throw new Error(`File LAS non valido (signature="${signature}")`);
    }
    const versionMajor = v.getUint8(24);
    const versionMinor = v.getUint8(25);
    const headerSize = v.getUint16(94, true);
    const offsetToPointData = v.getUint32(96, true);
    const numVarLenRecords = v.getUint32(100, true);
    const pointDataRecordFormat = v.getUint8(104);
    const pointDataRecordLength = v.getUint16(105, true);
    const legacyNumPoints = v.getUint32(107, true);
    const xScale = v.getFloat64(131, true);
    const yScale = v.getFloat64(139, true);
    const zScale = v.getFloat64(147, true);
    const xOffset = v.getFloat64(155, true);
    const yOffset = v.getFloat64(163, true);
    const zOffset = v.getFloat64(171, true);
    const maxX = v.getFloat64(179, true);
    const minX = v.getFloat64(187, true);
    const maxY = v.getFloat64(195, true);
    const minY = v.getFloat64(203, true);
    const maxZ = v.getFloat64(211, true);
    const minZ = v.getFloat64(219, true);
    let numPointRecords = legacyNumPoints;
    if (versionMajor >= 1 && versionMinor >= 4 && headerSize >= 255) {
      const low = v.getUint32(247, true);
      const high = v.getUint32(251, true);
      numPointRecords = high * 4294967296 + low || legacyNumPoints;
    }
    return {
      signature,
      version: `${versionMajor}.${versionMinor}`,
      versionMajor,
      versionMinor,
      headerSize,
      offsetToPointData,
      numVarLenRecords,
      pointDataRecordFormat,
      pointDataRecordLength,
      numPointRecords,
      xScale,
      yScale,
      zScale,
      xOffset,
      yOffset,
      zOffset,
      minX,
      maxX,
      minY,
      maxY,
      minZ,
      maxZ
    };
  }
  /**
   * Legge il punto `index` dalla nuvola LAS.
   * @param {number} index
   */
  getPointRecord(index) {
    const h = this.header;
    const base = h.offsetToPointData + index * h.pointDataRecordLength;
    const v = this.view;
    const x = v.getInt32(base, true) * h.xScale + h.xOffset;
    const y = v.getInt32(base + 4, true) * h.yScale + h.yOffset;
    const z = v.getInt32(base + 8, true) * h.zScale + h.zOffset;
    const intensity = v.getUint16(base + 12, true);
    const fmt = h.pointDataRecordFormat;
    const isExtended = fmt >= 6 && fmt <= 10;
    const flags = v.getUint8(base + 14);
    let returnNumber;
    let numReturns;
    let classification;
    if (isExtended) {
      returnNumber = flags & 15;
      numReturns = flags >>> 4 & 15;
      classification = v.getUint8(base + 16);
    } else {
      returnNumber = flags & 7;
      numReturns = flags >>> 3 & 7;
      classification = v.getUint8(base + 15) & 31;
    }
    return { x, y, z, intensity, returnNumber, numReturns, classification };
  }
  /**
   * Estrae tutti i punti (opzionalmente campionati ogni `step` e filtrati per classe/BBox).
   */
  readAllPoints({ step = 1, classifications = null, envelope = null, maxPoints = Infinity } = {}) {
    const points = [];
    const total = this.header.numPointRecords;
    const allowed = classifications ? new Set(classifications) : null;
    for (let i = 0; i < total; i += Math.max(1, step)) {
      if (points.length >= maxPoints) break;
      const p = this.getPointRecord(i);
      if (allowed && !allowed.has(p.classification)) continue;
      if (envelope && (p.x < envelope.minX || p.x > envelope.maxX || p.y < envelope.minY || p.y > envelope.maxY)) continue;
      points.push(p);
    }
    return points;
  }
};

// src/algorithms/data/ImportCloudASCIIAlgorithm.js
function parseCloudASCII(content, options = {}) {
  const {
    delimiter = /[,\s;\t]+/,
    xCol = 0,
    yCol = 1,
    zCol = 2,
    hasHeader = false,
    mode: mode2 = "all",
    everyN = 1,
    bbox = null,
    format = "xyz"
  } = options;
  const lines = splitLines(content);
  const points = [];
  let minX = Infinity, minY = Infinity, minZ = Infinity;
  let maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;
  let skipped = 0;
  let startIdx = hasHeader ? 1 : 0;
  let limit = lines.length;
  if (format === "off") {
    if (lines[0]?.trim().toUpperCase() === "OFF") {
      const counts = lines[1]?.trim().split(/\s+/).map(Number);
      startIdx = 2;
      if (counts && Number.isFinite(counts[0])) limit = Math.min(lines.length, 2 + counts[0]);
    }
  }
  let validCounter = 0;
  for (let i = startIdx; i < limit; i++) {
    const raw = lines[i].trim();
    if (!raw || raw.startsWith("#") || raw.startsWith("//")) continue;
    if (mode2 === "everyN" && everyN > 1 && validCounter % everyN !== 0) {
      validCounter++;
      skipped++;
      continue;
    }
    const parts = raw.split(delimiter).filter(Boolean);
    const x = parseFloat(parts[xCol]);
    const y = parseFloat(parts[yCol]);
    const z = parseFloat(parts[zCol]);
    if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z)) {
      skipped++;
      continue;
    }
    if (bbox && (x < bbox.minX || x > bbox.maxX || y < bbox.minY || y > bbox.maxY)) {
      validCounter++;
      skipped++;
      continue;
    }
    points.push({ x, y, z });
    if (x < minX) minX = x;
    if (y < minY) minY = y;
    if (z < minZ) minZ = z;
    if (x > maxX) maxX = x;
    if (y > maxY) maxY = y;
    if (z > maxZ) maxZ = z;
    validCounter++;
  }
  return {
    points,
    bounds: points.length ? { minX, minY, minZ, maxX, maxY, maxZ } : null,
    skipped
  };
}

// src/algorithms/data/ImportCloudBinaryAlgorithm.js
function importLASCloud(buffer, options = {}) {
  const reader = new LASReader(buffer);
  const points = reader.readAllPoints(options);
  return {
    header: reader.header,
    points,
    count: points.length
  };
}

// src/algorithms/data/ImportRasterDataAlgorithm.js
var ImportRasterDataAlgorithm_exports = {};
__export(ImportRasterDataAlgorithm_exports, {
  default: () => ImportRasterDataAlgorithm_default,
  parseArcASCIIGrid: () => parseArcASCIIGrid,
  parseEsriFloatGrid: () => parseEsriFloatGrid,
  parseGrassASCIIGrid: () => parseGrassASCIIGrid,
  parseSRTMHgt: () => parseSRTMHgt,
  parseSurferASCIIGrid: () => parseSurferASCIIGrid
});
function parseArcASCIIGrid(text, name = "asc_raster") {
  const lines = splitLines(text).filter((l) => l.trim().length > 0);
  const header = {};
  let dataStart = 0;
  for (let i = 0; i < Math.min(10, lines.length); i++) {
    const tokens = lines[i].trim().split(/\s+/);
    const key = tokens[0].toLowerCase();
    if (["ncols", "nrows", "xllcorner", "yllcorner", "xllcenter", "yllcenter", "cellsize", "nodata_value"].includes(key)) {
      header[key] = parseFloat(tokens[1]);
      dataStart = i + 1;
    } else {
      break;
    }
  }
  const width = Math.round(header.ncols);
  const height = Math.round(header.nrows);
  const cs = header.cellsize;
  const noData = Number.isFinite(header.nodata_value) ? header.nodata_value : -9999;
  const minX = Number.isFinite(header.xllcorner) ? header.xllcorner : header.xllcenter - cs * 0.5;
  const minY = Number.isFinite(header.yllcorner) ? header.yllcorner : header.yllcenter - cs * 0.5;
  const data = new Float32Array(width * height);
  data.fill(noData);
  let idx = 0;
  for (let i = dataStart; i < lines.length && idx < data.length; i++) {
    const vals = lines[i].trim().split(/\s+/);
    for (let j = 0; j < vals.length && idx < data.length; j++) {
      const v = parseFloat(vals[j]);
      data[idx++] = Number.isFinite(v) ? v : noData;
    }
  }
  return new RasterGrid({
    width,
    height,
    data,
    envelope: { minX, minY, maxX: minX + width * cs, maxY: minY + height * cs },
    noData,
    name
  });
}
function parseSurferASCIIGrid(text, name = "surfer_grid") {
  const lines = splitLines(text).filter((l) => l.trim().length > 0);
  if (lines[0]?.trim().toUpperCase() !== "DSAA") {
    throw new Error("Header Surfer DSAA non valido.");
  }
  const [width, height] = lines[1].trim().split(/\s+/).map(Number);
  const [minX, maxX] = lines[2].trim().split(/\s+/).map(Number);
  const [minY, maxY] = lines[3].trim().split(/\s+/).map(Number);
  const noData = 170141e33;
  const data = new Float32Array(width * height);
  const tokens = [];
  for (let i = 5; i < lines.length; i++) {
    tokens.push(...lines[i].trim().split(/\s+/));
  }
  let t = 0;
  for (let r = height - 1; r >= 0; r--) {
    for (let c = 0; c < width; c++) {
      const v = parseFloat(tokens[t++]);
      data[r * width + c] = Number.isFinite(v) && v < 1e37 ? v : -9999;
    }
  }
  return new RasterGrid({
    width,
    height,
    data,
    envelope: { minX, minY, maxX, maxY },
    noData: noData > 1e37 ? -9999 : noData,
    name
  });
}
function parseGrassASCIIGrid(text, name = "grass_grid") {
  const lines = splitLines(text).filter((l) => l.trim().length > 0);
  const header = {};
  let idxLine = 0;
  for (; idxLine < lines.length; idxLine++) {
    const m = lines[idxLine].match(/^([a-zA-Z]+)\s*:\s*(.+)$/);
    if (!m) break;
    header[m[1].toLowerCase()] = m[2].trim();
  }
  const north = parseFloat(header.north);
  const south = parseFloat(header.south);
  const east = parseFloat(header.east);
  const west = parseFloat(header.west);
  const height = parseInt(header.rows, 10);
  const width = parseInt(header.cols, 10);
  const nullVal = header.null ?? "*";
  const noData = -9999;
  const data = new Float32Array(width * height);
  let k = 0;
  for (let i = idxLine; i < lines.length && k < data.length; i++) {
    const parts = lines[i].trim().split(/\s+/);
    for (const p of parts) {
      if (k >= data.length) break;
      data[k++] = p === nullVal ? noData : parseFloat(p) || 0;
    }
  }
  return new RasterGrid({
    width,
    height,
    data,
    envelope: { minX: west, minY: south, maxX: east, maxY: north },
    noData,
    name
  });
}
function parseEsriFloatGrid(hdrText, fltBuffer, name = "flt_grid") {
  const header = {};
  for (const line of splitLines(hdrText)) {
    const tokens = line.trim().split(/\s+/);
    if (tokens.length >= 2) header[tokens[0].toLowerCase()] = tokens[1];
  }
  const width = parseInt(header.ncols, 10);
  const height = parseInt(header.nrows, 10);
  const cs = parseFloat(header.cellsize);
  const noData = parseFloat(header.nodata_value ?? "-9999");
  const minX = parseFloat(header.xllcorner ?? header.xllcenter ?? "0");
  const minY = parseFloat(header.yllcorner ?? header.yllcenter ?? "0");
  const littleEndian = (header.byteorder ?? "lsbfirst").toLowerCase() !== "msbfirst";
  const view = new DataView(fltBuffer);
  const data = new Float32Array(width * height);
  for (let i = 0; i < data.length; i++) {
    data[i] = view.getFloat32(i * 4, littleEndian);
  }
  return new RasterGrid({
    width,
    height,
    data,
    envelope: { minX, minY, maxX: minX + width * cs, maxY: minY + height * cs },
    noData,
    name
  });
}
function parseSRTMHgt(buffer, { lat, lon, name = "srtm_hgt" }) {
  const count = buffer.byteLength / 2;
  const size = Math.round(Math.sqrt(count));
  if (size * size !== count) {
    throw new Error("Dimensione file HGT non riconosciuta.");
  }
  const view = new DataView(buffer);
  const data = new Float32Array(count);
  const noData = -32768;
  for (let i = 0; i < count; i++) {
    data[i] = view.getInt16(i * 2, false);
  }
  return new RasterGrid({
    width: size,
    height: size,
    data,
    envelope: { minX: lon, minY: lat, maxX: lon + 1, maxY: lat + 1 },
    noData,
    name,
    crs: "EPSG:4326"
  });
}
var ImportRasterDataAlgorithm_default = {
  parseArcASCIIGrid,
  parseSurferASCIIGrid,
  parseGrassASCIIGrid,
  parseEsriFloatGrid,
  parseSRTMHgt
};

// src/algorithms/distance/DistancesAlgorithm.js
function computeDistances(sourceGrid, {
  metric = "euclidean",
  maxDistance = Infinity,
  includeAllocation = true,
  includeDirection = true
} = {}) {
  const w = sourceGrid.width;
  const h = sourceGrid.height;
  const csX = sourceGrid.cellSizeX;
  const csY = sourceGrid.cellSizeY;
  const env = sourceGrid.envelope;
  const tree = metric === "manhattan" ? createManhattanTree(2) : metric === "chebyshev" ? createChebyshevTree(2) : metric === "chamfer" ? createChamferTree(2) : createSqrEuclidTree(2);
  for (let r = 0; r < h; r++) {
    const wy = env.maxY - (r + 0.5) * csY;
    for (let c = 0; c < w; c++) {
      const v = sourceGrid.data[r * w + c];
      if (!sourceGrid.isNoData(v) && v !== 0) {
        const wx = env.minX + (c + 0.5) * csX;
        tree.addPoint([wx, wy], v);
      }
    }
  }
  tree.build();
  const distance = RasterGrid.like(sourceGrid, { name: `${sourceGrid.name}_dist` });
  const allocation = includeAllocation ? RasterGrid.like(sourceGrid, { name: `${sourceGrid.name}_alloc` }) : null;
  const direction = includeDirection ? RasterGrid.like(sourceGrid, { name: `${sourceGrid.name}_dir` }) : null;
  for (let r = 0; r < h; r++) {
    const wy = env.maxY - (r + 0.5) * csY;
    for (let c = 0; c < w; c++) {
      const wx = env.minX + (c + 0.5) * csX;
      const idx = r * w + c;
      const nn = tree.nearestNeighbor([wx, wy], 1)[0];
      if (!nn) continue;
      const d = metric === "euclidean" ? Math.sqrt(nn.distance) : nn.distance;
      if (d > maxDistance) continue;
      distance.data[idx] = d;
      if (allocation) allocation.data[idx] = nn.value;
      if (direction) direction.data[idx] = d === 0 ? 0 : azimuth(wx, wy, nn.coords[0], nn.coords[1]);
    }
  }
  return {
    distance,
    ...allocation ? { allocation } : {},
    ...direction ? { direction } : {}
  };
}

// src/algorithms/distance/CostAnalysisAlgorithm.js
function computeCostAnalysis(sourceGrid, costGrid, { maxCost = Infinity, demGrid = null } = {}) {
  if (!isSpatiallyConsistentWith(sourceGrid, costGrid)) {
    throw new Error("sourceGrid e costGrid devono essere spazialmente coerenti.");
  }
  const w = sourceGrid.width;
  const h = sourceGrid.height;
  const csX = sourceGrid.cellSizeX;
  const csY = sourceGrid.cellSizeY;
  const diag = Math.hypot(csX, csY);
  const stepDist = [csX, diag, csY, diag, csX, diag, csY, diag];
  const acc = RasterGrid.like(sourceGrid, { name: "cost_distance", fillValue: Infinity });
  const backLink = RasterGrid.like(sourceGrid, { name: "cost_backlink", fillValue: sourceGrid.noData });
  const allocation = RasterGrid.like(sourceGrid, { name: "cost_allocation", fillValue: sourceGrid.noData });
  const visited = new Uint8Array(w * h);
  const heap = new MinHeap((a, b) => a.cost - b.cost);
  for (let r = 0; r < h; r++) {
    for (let c = 0; c < w; c++) {
      const idx = r * w + c;
      const sv = sourceGrid.data[idx];
      if (!sourceGrid.isNoData(sv) && sv !== 0 && !costGrid.isNoData(costGrid.data[idx])) {
        acc.data[idx] = 0;
        backLink.data[idx] = 0;
        allocation.data[idx] = sv;
        heap.push({ col: c, row: r, cost: 0 });
      }
    }
  }
  while (!heap.isEmpty()) {
    const cur = heap.pop();
    const cIdx = cur.row * w + cur.col;
    if (visited[cIdx]) continue;
    visited[cIdx] = 1;
    if (cur.cost > maxCost) continue;
    const cCost = costGrid.data[cIdx];
    const cElev = demGrid ? demGrid.data[cIdx] : 0;
    for (let d = 0; d < 8; d++) {
      const nc = cur.col + DIR_DX[d];
      const nr = cur.row + DIR_DY[d];
      if (nc < 0 || nc >= w || nr < 0 || nr >= h) continue;
      const nIdx = nr * w + nc;
      if (visited[nIdx]) continue;
      const nCost = costGrid.data[nIdx];
      if (costGrid.isNoData(nCost) || nCost < 0) continue;
      let dist = stepDist[d];
      let slopeFactor = 1;
      if (demGrid) {
        const nElev = demGrid.data[nIdx];
        if (!demGrid.isNoData(cElev) && !demGrid.isNoData(nElev)) {
          const dz = nElev - cElev;
          dist = Math.hypot(dist, dz);
          slopeFactor = 1 + Math.max(0, dz / stepDist[d]);
        }
      }
      const edgeCost = 0.5 * (cCost + nCost) * dist * slopeFactor;
      const newCost = cur.cost + edgeCost;
      if (newCost < acc.data[nIdx] && newCost <= maxCost) {
        acc.data[nIdx] = newCost;
        backLink.data[nIdx] = DIR_ARCGIS[DIR_OPPOSITE[d]];
        allocation.data[nIdx] = allocation.data[cIdx];
        heap.push({ col: nc, row: nr, cost: newCost });
      }
    }
  }
  for (let i = 0; i < acc.data.length; i++) {
    if (!Number.isFinite(acc.data[i])) acc.data[i] = sourceGrid.noData;
  }
  return { accumulatedCost: acc, backLink, allocation };
}

// src/algorithms/distance/CostPathwayAlgorithm.js
function computeCostPathway(accumulatedCostGrid, destinationPoints) {
  const w = accumulatedCostGrid.width;
  const h = accumulatedCostGrid.height;
  const conv = new WorldGridConverter(accumulatedCostGrid);
  const pathRaster = RasterGrid.like(accumulatedCostGrid, { name: "least_cost_path", fillValue: 0 });
  const paths = [];
  for (const pt of destinationPoints) {
    let { col, row } = conv.getGridCoordsFromWorldCoords(pt.x, pt.y);
    if (!accumulatedCostGrid.isInGrid(col, row)) continue;
    const line = [];
    const visited = /* @__PURE__ */ new Set();
    let steps = 0;
    const maxSteps = w * h;
    while (steps++ < maxSteps) {
      const idx = row * w + col;
      if (visited.has(idx)) break;
      visited.add(idx);
      const curCost = accumulatedCostGrid.data[idx];
      if (accumulatedCostGrid.isNoData(curCost)) break;
      const world = conv.getWorldCoordsFromGridCoords(col, row);
      line.push({ x: world.x, y: world.y, cost: curCost });
      pathRaster.data[idx] = 1;
      if (curCost === 0) break;
      let bestCost = curCost;
      let bestC = -1, bestR = -1;
      for (let d = 0; d < 8; d++) {
        const nc = col + DIR_DX[d];
        const nr = row + DIR_DY[d];
        if (!accumulatedCostGrid.isInGrid(nc, nr)) continue;
        const nCost = accumulatedCostGrid.data[nr * w + nc];
        if (accumulatedCostGrid.isNoData(nCost)) continue;
        if (nCost < bestCost) {
          bestCost = nCost;
          bestC = nc;
          bestR = nr;
        }
      }
      if (bestC < 0) break;
      col = bestC;
      row = bestR;
    }
    paths.push(line);
  }
  return { pathRaster, paths };
}

// src/algorithms/hydrology/hydroCore.js
function getNeighborDistances(dem) {
  const csX = Math.abs(dem.cellSizeX);
  const csY = Math.abs(dem.cellSizeY);
  const diag = Math.hypot(csX, csY);
  return new Float64Array([csX, diag, csY, diag, csX, diag, csY, diag]);
}
function computeDownslopeDirs(dem, { zFactor, existingDirs = null } = {}) {
  if (existingDirs && existingDirs.length === dem.width * dem.height) return existingDirs;
  const w = dem.width;
  const h = dem.height;
  const data = dem.data;
  const zf = zFactor ?? zConvFactor(dem.envelope, dem.crs);
  const dist = getNeighborDistances(dem);
  const dirs = new Int8Array(w * h);
  dirs.fill(-1);
  for (let r = 0; r < h; r++) {
    for (let c = 0; c < w; c++) {
      const idx = r * w + c;
      const z = data[idx];
      if (dem.isNoData(z)) continue;
      let bestDir = -1;
      let maxSlope = 1e-12;
      for (let d = 0; d < 8; d++) {
        const nc = c + DIR_DX[d];
        const nr = r + DIR_DY[d];
        if (nc < 0 || nc >= w || nr < 0 || nr >= h) continue;
        const nz = data[nr * w + nc];
        if (dem.isNoData(nz)) continue;
        const slope = (z - nz) * zf / dist[d];
        if (slope > maxSlope) {
          maxSlope = slope;
          bestDir = d;
        }
      }
      dirs[idx] = bestDir;
    }
  }
  return dirs;
}
function traverseUpstream(dem, dirs, seeds, onVisit, visitedBuf = null) {
  const w = dem.width;
  const h = dem.height;
  const dist = getNeighborDistances(dem);
  const visited = visitedBuf ?? new Uint8Array(w * h);
  const queue = [];
  for (let i = 0; i < seeds.length; i++) {
    const s = seeds[i];
    if (s >= 0 && s < w * h && !visited[s] && !dem.isNoData(dem.data[s])) {
      visited[s] = 1;
      queue.push(s);
    }
  }
  let head = 0;
  while (head < queue.length) {
    const cur = queue[head++];
    const cc = cur % w;
    const cr = (cur - cc) / w;
    for (let d = 0; d < 8; d++) {
      const nc = cc + DIR_DX[d];
      const nr = cr + DIR_DY[d];
      if (nc < 0 || nc >= w || nr < 0 || nr >= h) continue;
      const nIdx = nr * w + nc;
      if (visited[nIdx] || dem.isNoData(dem.data[nIdx])) continue;
      if (dirs[nIdx] === DIR_OPPOSITE[d]) {
        const keep = onVisit(cur, nIdx, d, dist[d]);
        if (keep !== false) {
          visited[nIdx] = 1;
          queue.push(nIdx);
        }
      }
    }
  }
}

// src/algorithms/hydrology/RemoveSinksAlgorithm.js
function removeSinks(dem, { minSlope = 1e-4, fillSinglePits = true } = {}) {
  const w = dem.width;
  const h = dem.height;
  const out = dem.clone();
  out.name = `${dem.name}_filled`;
  const data = out.data;
  if (fillSinglePits) {
    for (let r = 1; r < h - 1; r++) {
      for (let c = 1; c < w - 1; c++) {
        const z = data[r * w + c];
        if (out.isNoData(z)) continue;
        let minN = Infinity;
        let allHigher = true;
        for (let d = 0; d < 8; d++) {
          const nz = data[(r + DIR_DY[d]) * w + (c + DIR_DX[d])];
          if (out.isNoData(nz)) continue;
          if (nz <= z) {
            allHigher = false;
            break;
          }
          if (nz < minN) minN = nz;
        }
        if (allHigher && Number.isFinite(minN)) {
          data[r * w + c] = minN + minSlope;
        }
      }
    }
  }
  const closed = new BooleanBitArray2D(h, w);
  const open = new MinHeap();
  const plainQueue = [];
  let flatIdx = 0;
  for (let r = 0; r < h; r++) {
    for (let c = 0; c < w; c++) {
      const z = data[r * w + c];
      if (out.isNoData(z)) {
        closed.setValue(r, c, true);
        continue;
      }
      let isBorder = r === 0 || c === 0 || r === h - 1 || c === w - 1;
      if (!isBorder) {
        for (let d = 0; d < 8; d++) {
          if (out.isNoData(data[(r + DIR_DY[d]) * w + (c + DIR_DX[d])])) {
            isBorder = true;
            break;
          }
        }
      }
      if (isBorder) {
        closed.setValue(r, c, true);
        open.push(new PriorityGridCell(r, c, z, 0, flatIdx++));
      }
    }
  }
  while (plainQueue.length > 0 || !open.isEmpty()) {
    const cell = plainQueue.length > 0 ? plainQueue.shift() : open.pop();
    const cz = data[cell.row * w + cell.col];
    for (let d = 0; d < 8; d++) {
      const nc = cell.col + DIR_DX[d];
      const nr = cell.row + DIR_DY[d];
      if (nc < 0 || nc >= w || nr < 0 || nr >= h) continue;
      if (closed.getValue(nr, nc)) continue;
      closed.setValue(nr, nc, true);
      const nIdx = nr * w + nc;
      const nz = data[nIdx];
      if (out.isNoData(nz)) continue;
      if (nz <= cz) {
        const raised = cz + minSlope;
        data[nIdx] = raised;
        plainQueue.push(new PriorityGridCell(nr, nc, raised, 0, flatIdx++));
      } else {
        open.push(new PriorityGridCell(nr, nc, nz, 0, flatIdx++));
      }
    }
  }
  return out;
}

// src/algorithms/hydrology/FindOutletsAndSinksAlgorithm.js
function findOutletsAndSinks(dem) {
  const layer = new RasterLayer(dem);
  const out = RasterGrid.like(dem, { name: `${dem.name}_outlets_sinks`, fillValue: 0 });
  const sinks = [];
  const outlets = [];
  for (let r = 0; r < layer.rows; r++) {
    for (let c = 0; c < layer.cols; c++) {
      const z = layer.getCellValueAsDouble(c, r);
      if (layer.isNoDataValue(z)) {
        out.setValue(c, r, dem.noData);
        continue;
      }
      if (layer.getDirToNextDownslopeCell(c, r) < 0) {
        if (layer.isABorder(c, r)) {
          out.setValue(c, r, 2);
          outlets.push({ col: c, row: r, z });
        } else {
          out.setValue(c, r, 1);
          sinks.push({ col: c, row: r, z });
        }
      }
    }
  }
  return { grid: out, sinks, outlets };
}

// src/algorithms/hydrology/ReconditioningDEMAlgorithm.js
function reconditionDEM(dem, streamGrid, { dropDepth = 5, smoothDrop = 2, bufferCells = 2 } = {}) {
  if (!isSpatiallyConsistentWith(dem, streamGrid)) {
    throw new Error("DEM e streamGrid devono avere la stessa estensione e risoluzione.");
  }
  const w = dem.width, h = dem.height;
  const out = dem.clone();
  out.name = `${dem.name}_recond`;
  for (let r = 0; r < h; r++) {
    for (let c = 0; c < w; c++) {
      const idx = r * w + c;
      const z = dem.data[idx];
      if (dem.isNoData(z)) continue;
      const sv = streamGrid.data[idx];
      if (!streamGrid.isNoData(sv) && sv > 0) {
        out.data[idx] = z - dropDepth;
        continue;
      }
      if (bufferCells > 0 && smoothDrop > 0) {
        let minDist = Infinity;
        for (let dy = -bufferCells; dy <= bufferCells; dy++) {
          const rr = r + dy;
          if (rr < 0 || rr >= h) continue;
          for (let dx = -bufferCells; dx <= bufferCells; dx++) {
            const cc = c + dx;
            if (cc < 0 || cc >= w) continue;
            const nsv = streamGrid.data[rr * w + cc];
            if (!streamGrid.isNoData(nsv) && nsv > 0) {
              const d = Math.hypot(dx, dy);
              if (d < minDist) minDist = d;
            }
          }
        }
        if (minDist <= bufferCells) {
          out.data[idx] = z - smoothDrop * (1 - minDist / (bufferCells + 1));
        }
      }
    }
  }
  return out;
}

// src/algorithms/hydrology/FlowDirectionAlgorithm.js
function resolveFlatsGarbrechtMartz(dem, dirs, { elevTol = 1e-9, edgeOutlets = false } = {}) {
  const w = dem.width;
  const h = dem.height;
  const total = w * h;
  const data = dem.data;
  const dist = getNeighborDistances(dem);
  const labels = new Int32Array(total);
  const toward = new Uint32Array(total);
  const queue = new Int32Array(total);
  let tail = 0;
  let nextLabel = 1;
  for (let r = 0; r < h; r++) {
    for (let c = 0; c < w; c++) {
      const idx = r * w + c;
      if (dirs[idx] !== -1) continue;
      const z = data[idx];
      if (dem.isNoData(z)) continue;
      let isLowEdge = false;
      let isBorder = r === 0 || c === 0 || r === h - 1 || c === w - 1;
      for (let d = 0; d < 8; d++) {
        const nc = c + DIR_DX[d];
        const nr = r + DIR_DY[d];
        if (nc < 0 || nc >= w || nr < 0 || nr >= h) {
          isBorder = true;
          continue;
        }
        const nIdx = nr * w + nc;
        const nz = data[nIdx];
        if (dem.isNoData(nz)) {
          isBorder = true;
          continue;
        }
        if (labels[nIdx] === 0 && dirs[nIdx] >= 0 && nz <= z + elevTol) {
          isLowEdge = true;
        }
      }
      if (isLowEdge || edgeOutlets && isBorder) {
        toward[idx] = 1;
        queue[tail++] = idx;
      }
    }
  }
  if (tail === 0) return dirs;
  let head = 0;
  while (head < tail) {
    const cur = queue[head++];
    const cc = cur % w;
    const cr = (cur - cc) / w;
    const curZ = data[cur];
    const nextDist = toward[cur] + 1;
    for (let d = 0; d < 8; d++) {
      const nc = cc + DIR_DX[d];
      const nr = cr + DIR_DY[d];
      if (nc < 0 || nc >= w || nr < 0 || nr >= h) continue;
      const nIdx = nr * w + nc;
      if (dirs[nIdx] !== -1 || toward[nIdx] !== 0) continue;
      const nz = data[nIdx];
      if (dem.isNoData(nz)) continue;
      if (Math.abs(nz - curZ) <= elevTol) {
        toward[nIdx] = nextDist;
        queue[tail++] = nIdx;
      }
    }
  }
  const labeledCount = tail;
  const compQueue = new Int32Array(labeledCount);
  for (let i = 0; i < labeledCount; i++) {
    const startIdx = queue[i];
    if (labels[startIdx] !== 0) continue;
    const lbl = nextLabel++;
    labels[startIdx] = lbl;
    let ch = 0;
    let ct = 0;
    compQueue[ct++] = startIdx;
    while (ch < ct) {
      const cur = compQueue[ch++];
      const cc = cur % w;
      const cr = (cur - cc) / w;
      const curZ = data[cur];
      for (let d = 0; d < 8; d++) {
        const nc = cc + DIR_DX[d];
        const nr = cr + DIR_DY[d];
        if (nc < 0 || nc >= w || nr < 0 || nr >= h) continue;
        const nIdx = nr * w + nc;
        if (toward[nIdx] === 0 || labels[nIdx] !== 0) continue;
        if (Math.abs(data[nIdx] - curZ) <= elevTol) {
          labels[nIdx] = lbl;
          compQueue[ct++] = nIdx;
        }
      }
    }
  }
  const distAway = new Uint32Array(total);
  const compMaxAway = new Uint32Array(nextLabel);
  let awayTail = 0;
  const awayQueue = compQueue;
  for (let i = 0; i < labeledCount; i++) {
    const idx = queue[i];
    const cc = idx % w;
    const cr = (idx - cc) / w;
    const curZ = data[idx];
    const curLbl = labels[idx];
    let isHighEdge = false;
    for (let d = 0; d < 8; d++) {
      const nc = cc + DIR_DX[d];
      const nr = cr + DIR_DY[d];
      if (nc < 0 || nc >= w || nr < 0 || nr >= h) continue;
      const nIdx = nr * w + nc;
      const nz = data[nIdx];
      if (dem.isNoData(nz)) continue;
      if (nz > curZ + elevTol) {
        isHighEdge = true;
        break;
      }
    }
    if (isHighEdge) {
      distAway[idx] = 1;
      if (compMaxAway[curLbl] < 1) compMaxAway[curLbl] = 1;
      awayQueue[awayTail++] = idx;
    }
  }
  let awayHead = 0;
  while (awayHead < awayTail) {
    const cur = awayQueue[awayHead++];
    const cc = cur % w;
    const cr = (cur - cc) / w;
    const curLbl = labels[cur];
    const nextDist = distAway[cur] + 1;
    for (let d = 0; d < 8; d++) {
      const nc = cc + DIR_DX[d];
      const nr = cr + DIR_DY[d];
      if (nc < 0 || nc >= w || nr < 0 || nr >= h) continue;
      const nIdx = nr * w + nc;
      if (labels[nIdx] !== curLbl || distAway[nIdx] !== 0) continue;
      distAway[nIdx] = nextDist;
      if (nextDist > compMaxAway[curLbl]) compMaxAway[curLbl] = nextDist;
      awayQueue[awayTail++] = nIdx;
    }
  }
  for (let i = 0; i < labeledCount; i++) {
    const idx = queue[i];
    const cc = idx % w;
    const cr = (idx - cc) / w;
    const curLbl = labels[idx];
    const curT = toward[idx];
    if (curT === 1) {
      const curZ = data[idx];
      let bestDir2 = -1;
      let bestZ = Infinity;
      let bestDist = Infinity;
      for (let d = 0; d < 8; d++) {
        const nc = cc + DIR_DX[d];
        const nr = cr + DIR_DY[d];
        if (nc < 0 || nc >= w || nr < 0 || nr >= h) continue;
        const nIdx = nr * w + nc;
        if (labels[nIdx] !== 0 || dirs[nIdx] < 0) continue;
        const nz = data[nIdx];
        if (dem.isNoData(nz) || nz > curZ + elevTol) continue;
        if (nz < bestZ - 1e-12 || Math.abs(nz - bestZ) <= 1e-12 && dist[d] < bestDist) {
          bestZ = nz;
          bestDist = dist[d];
          bestDir2 = d;
        }
      }
      if (bestDir2 !== -1) {
        dirs[idx] = bestDir2;
      }
      continue;
    }
    const maxAway = compMaxAway[curLbl];
    const curAway = maxAway > 0 && distAway[idx] > 0 ? maxAway - distAway[idx] : 0;
    const curComb = 2 * curT + curAway;
    let bestDir = -1;
    let bestSlope = -Infinity;
    for (let d = 0; d < 8; d++) {
      const nc = cc + DIR_DX[d];
      const nr = cr + DIR_DY[d];
      if (nc < 0 || nc >= w || nr < 0 || nr >= h) continue;
      const nIdx = nr * w + nc;
      if (labels[nIdx] !== curLbl) continue;
      const nAway = maxAway > 0 && distAway[nIdx] > 0 ? maxAway - distAway[nIdx] : 0;
      const nComb = 2 * toward[nIdx] + nAway;
      if (nComb >= curComb) continue;
      const slope = (curComb - nComb) / dist[d];
      if (slope > bestSlope) {
        bestSlope = slope;
        bestDir = d;
      }
    }
    if (bestDir !== -1) {
      dirs[idx] = bestDir;
    }
  }
  return dirs;
}
function computeFlowDirection(dem, {
  scheme = "qgis",
  method = "D8",
  flatResolution = "none",
  elevTol = 1e-9,
  edgeOutlets = false
} = {}) {
  const w = dem.width;
  const h = dem.height;
  const out = RasterGrid.like(dem, { name: `${dem.name}_fdir_${scheme}` });
  let dirs;
  if (method === "RHO8") {
    const layer = new RasterLayer(dem, { hydroMethod: "RHO8" });
    dirs = new Int8Array(w * h);
    for (let r = 0; r < h; r++) {
      for (let c = 0; c < w; c++) {
        dirs[r * w + c] = layer.getDirToNextDownslopeCell(c, r);
      }
    }
  } else {
    dirs = computeDownslopeDirs(dem);
  }
  if (flatResolution === "garbrecht-martz") {
    resolveFlatsGarbrechtMartz(dem, dirs, { elevTol, edgeOutlets });
  }
  const noData = dem.noData;
  const data = dem.data;
  const outData = out.data;
  for (let i = 0; i < data.length; i++) {
    if (dem.isNoData(data[i])) {
      outData[i] = noData;
      continue;
    }
    const d = dirs[i];
    switch (scheme) {
      case "arcgis":
        outData[i] = d >= 0 ? DIR_ARCGIS[d] : 0;
        break;
      case "degree":
        outData[i] = d >= 0 ? DIR_DEGREE[d] : -1;
        break;
      case "openklem":
        outData[i] = d;
        break;
      case "qgis":
      default:
        outData[i] = d >= 0 ? DIR_QGIS[d] : 0;
        break;
    }
  }
  return out;
}

// src/algorithms/hydrology/FlowAccumD8Algorithm.js
function computeFlowAccumD8(dem, { mode: mode2 = "CEL", weightGrid = null, flowDirs = null } = {}) {
  const w = dem.width;
  const h = dem.height;
  const total = w * h;
  const downDir = computeDownslopeDirs(dem, { existingDirs: flowDirs });
  const out = RasterGrid.like(dem, { name: `${dem.name}_facc_${mode2}`, fillValue: 0 });
  const inDegree = new Int16Array(total);
  const acc = new Float64Array(total);
  for (let i = 0; i < total; i++) {
    if (dem.isNoData(dem.data[i])) {
      out.data[i] = dem.noData;
      continue;
    }
    acc[i] = weightGrid ? Math.max(0, weightGrid.data[i]) : 1;
    const d = downDir[i];
    if (d >= 0) {
      const c = i % w;
      const r = (i - c) / w;
      const nc = c + DIR_DX[d];
      const nr = r + DIR_DY[d];
      if (dem.isInGrid(nc, nr)) inDegree[nr * w + nc]++;
    }
  }
  const queue = [];
  for (let i = 0; i < total; i++) {
    if (!dem.isNoData(dem.data[i]) && inDegree[i] === 0) queue.push(i);
  }
  let head = 0;
  while (head < queue.length) {
    const idx = queue[head++];
    const d = downDir[idx];
    if (d < 0) continue;
    const c = idx % w;
    const r = (idx - c) / w;
    const nc = c + DIR_DX[d];
    const nr = r + DIR_DY[d];
    if (!dem.isInGrid(nc, nr)) continue;
    const nIdx = nr * w + nc;
    if (dem.isNoData(dem.data[nIdx])) continue;
    acc[nIdx] += acc[idx];
    inDegree[nIdx]--;
    if (inDegree[nIdx] === 0) queue.push(nIdx);
  }
  const cellArea = Math.abs(dem.cellSizeX * dem.cellSizeY);
  const cs = Math.max(1e-6, Math.abs(dem.cellSizeX || dem.cellSizeY));
  for (let i = 0; i < total; i++) {
    if (dem.isNoData(dem.data[i])) continue;
    if (mode2 === "TCA") out.data[i] = acc[i] * cellArea;
    else if (mode2 === "SCA") out.data[i] = acc[i] * cellArea / cs;
    else out.data[i] = acc[i];
  }
  return out;
}

// src/algorithms/hydrology/FlowAccumMFDAlgorithm.js
function computeFlowAccumMFD(dem, { exponent = 1.1, mode: mode2 = "TCA" } = {}) {
  const layer = new RasterLayer(dem);
  const w = layer.cols, h = layer.rows;
  const total = w * h;
  const out = RasterGrid.like(dem, { name: `${dem.name}_mfd_${mode2}`, fillValue: 0 });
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
      acc[idx] = 1;
      cells.push({ idx, c, r, z });
    }
  }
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
    if (mode2 === "TCA") out.data[i] = acc[i] * area;
    else if (mode2 === "SCA") out.data[i] = acc[i] * area / cs;
    else out.data[i] = acc[i];
  }
  return out;
}

// src/algorithms/hydrology/ChannelNetworkAlgorithm.js
function extractChannelNetwork(dem, initGrid, { threshold = 100, flowDirs = null } = {}) {
  const dirs = computeDownslopeDirs(dem, { existingDirs: flowDirs });
  const conv = new WorldGridConverter(dem);
  const w = dem.width;
  const h = dem.height;
  const streamGrid = RasterGrid.like(dem, { name: `${dem.name}_streams`, fillValue: 0 });
  const orderGrid = RasterGrid.like(dem, { name: `${dem.name}_strahler`, fillValue: 0 });
  const heads = [];
  for (let r = 0; r < h; r++) {
    for (let c = 0; c < w; c++) {
      const idx = r * w + c;
      if (dem.isNoData(dem.data[idx])) {
        streamGrid.data[idx] = dem.noData;
        orderGrid.data[idx] = dem.noData;
        continue;
      }
      const val = initGrid.data[idx];
      if (!initGrid.isNoData(val) && val >= threshold) {
        let hasUpstreamStream = false;
        for (let d = 0; d < 8; d++) {
          const nc = c + DIR_DX[d];
          const nr = r + DIR_DY[d];
          if (!dem.isInGrid(nc, nr)) continue;
          const nIdx = nr * w + nc;
          if (dirs[nIdx] === DIR_OPPOSITE[d]) {
            const nv = initGrid.data[nIdx];
            if (!initGrid.isNoData(nv) && nv >= threshold) {
              hasUpstreamStream = true;
              break;
            }
          }
        }
        if (!hasUpstreamStream) heads.push({ c, r });
      }
    }
  }
  const lines = [];
  for (const head of heads) {
    let c = head.c;
    let r = head.r;
    const line = [];
    const seen = /* @__PURE__ */ new Set();
    while (dem.isInGrid(c, r)) {
      const idx = r * w + c;
      if (seen.has(idx)) break;
      seen.add(idx);
      const pt = conv.getWorldCoordsFromGridCoords(c, r);
      line.push({ x: pt.x, y: pt.y, col: c, row: r, order: 1 });
      streamGrid.data[idx] = 1;
      const d = dirs[idx];
      if (d < 0) break;
      c += DIR_DX[d];
      r += DIR_DY[d];
    }
    if (line.length > 1) lines.push(line);
  }
  const inCount = new Int16Array(w * h);
  for (let r = 0; r < h; r++) {
    for (let c = 0; c < w; c++) {
      const idx = r * w + c;
      if (streamGrid.data[idx] !== 1) continue;
      const d = dirs[idx];
      if (d >= 0) {
        const nc = c + DIR_DX[d];
        const nr = r + DIR_DY[d];
        if (dem.isInGrid(nc, nr) && streamGrid.data[nr * w + nc] === 1) {
          inCount[nr * w + nc]++;
        }
      }
    }
  }
  const maxOrd = new Int16Array(w * h);
  const maxCnt = new Int16Array(w * h);
  const q = [];
  for (let i = 0; i < w * h; i++) {
    if (streamGrid.data[i] === 1 && inCount[i] === 0) {
      orderGrid.data[i] = 1;
      q.push(i);
    }
  }
  let qh = 0;
  while (qh < q.length) {
    const idx = q[qh++];
    const c = idx % w;
    const r = (idx - c) / w;
    const ord = orderGrid.data[idx];
    const d = dirs[idx];
    if (d < 0) continue;
    const nc = c + DIR_DX[d];
    const nr = r + DIR_DY[d];
    if (!dem.isInGrid(nc, nr)) continue;
    const nIdx = nr * w + nc;
    if (streamGrid.data[nIdx] !== 1) continue;
    if (ord > maxOrd[nIdx]) {
      maxOrd[nIdx] = ord;
      maxCnt[nIdx] = 1;
    } else if (ord === maxOrd[nIdx]) {
      maxCnt[nIdx]++;
    }
    inCount[nIdx]--;
    if (inCount[nIdx] === 0) {
      orderGrid.data[nIdx] = maxCnt[nIdx] >= 2 ? maxOrd[nIdx] + 1 : maxOrd[nIdx];
      q.push(nIdx);
    }
  }
  for (const line of lines) {
    for (const pt of line) {
      pt.order = orderGrid.getValue(pt.col, pt.row);
    }
  }
  return { streamGrid, orderGrid, lines };
}

// src/algorithms/hydrology/FindMainStreamsAlgorithm.js
function findMainStream(dem, flowAccum, outletPoint, { flowDirs = null } = {}) {
  const dirs = computeDownslopeDirs(dem, { existingDirs: flowDirs });
  const conv = new WorldGridConverter(dem);
  let { col, row } = conv.getGridCoordsFromWorldCoords(outletPoint.x, outletPoint.y);
  const w = dem.width;
  const out = RasterGrid.like(dem, { name: `${dem.name}_main_stream`, fillValue: 0 });
  const path = [];
  const visited = /* @__PURE__ */ new Set();
  while (dem.isInGrid(col, row)) {
    const idx = row * w + col;
    if (visited.has(idx)) break;
    visited.add(idx);
    const wPt = conv.getWorldCoordsFromGridCoords(col, row);
    path.push({ x: wPt.x, y: wPt.y, col, row, accum: flowAccum.data[idx] });
    out.data[idx] = 1;
    let bestAcc = -Infinity;
    let bestC = -1;
    let bestR = -1;
    for (let d = 0; d < 8; d++) {
      const nc = col + DIR_DX[d];
      const nr = row + DIR_DY[d];
      if (!dem.isInGrid(nc, nr)) continue;
      const nIdx = nr * w + nc;
      if (dirs[nIdx] === DIR_OPPOSITE[d]) {
        const na = flowAccum.data[nIdx];
        if (!flowAccum.isNoData(na) && na > bestAcc) {
          bestAcc = na;
          bestC = nc;
          bestR = nr;
        }
      }
    }
    if (bestC < 0) break;
    col = bestC;
    row = bestR;
  }
  return { streamGrid: out, path };
}

// src/algorithms/hydrology/WatershedsAlgorithm.js
function computeWatersheds(dem, { flowDirs = null } = {}) {
  const w = dem.width;
  const h = dem.height;
  const dirs = computeDownslopeDirs(dem, { existingDirs: flowDirs });
  const out = RasterGrid.like(dem, { name: `${dem.name}_watersheds`, fillValue: 0 });
  const visited = new Uint8Array(w * h);
  let basinId = 0;
  for (let i = 0; i < w * h; i++) {
    if (dem.isNoData(dem.data[i])) {
      out.data[i] = dem.noData;
      continue;
    }
    if (dirs[i] < 0) {
      basinId++;
      out.data[i] = basinId;
      traverseUpstream(dem, dirs, [i], (_parent, child) => {
        out.data[child] = basinId;
      }, visited);
    }
  }
  return { watersheds: out, basinCount: basinId };
}

// src/algorithms/hydrology/ElementsByOutletsAlgorithm.js
function extractByOutlets(dem, outlets, outputMode = "watershed", { flowDirs = null } = {}) {
  const dirs = computeDownslopeDirs(dem, { existingDirs: flowDirs });
  const conv = new WorldGridConverter(dem);
  const w = dem.width;
  const out = RasterGrid.like(dem, { name: `${dem.name}_by_outlets` });
  const visited = new Uint8Array(w * dem.height);
  outlets.forEach((pt, i) => {
    const id = pt.id ?? i + 1;
    const { col, row } = conv.getGridCoordsFromWorldCoords(pt.x, pt.y);
    if (!dem.isInGrid(col, row) || dem.isNoData(dem.getValue(col, row))) return;
    const startIdx = row * w + col;
    out.data[startIdx] = outputMode === "dem" ? dem.data[startIdx] : id;
    traverseUpstream(dem, dirs, [startIdx], (_parent, child) => {
      out.data[child] = outputMode === "dem" ? dem.data[child] : id;
    }, visited);
  });
  return out;
}

// src/algorithms/hydrology/WatershedByRiversAlgorithm.js
function watershedsByRivers(dem, streamGrid, { minBasinCells = 10, flowDirs = null } = {}) {
  const dirs = computeDownslopeDirs(dem, { existingDirs: flowDirs });
  const w = dem.width;
  const h = dem.height;
  const labels = RasterGrid.like(dem, { name: `${dem.name}_subbasins`, fillValue: 0 });
  const visited = new Uint8Array(w * h);
  let nextId = 0;
  const seeds = [];
  for (let r = 0; r < h; r++) {
    for (let c = 0; c < w; c++) {
      const idx = r * w + c;
      if (dem.isNoData(dem.data[idx])) {
        labels.data[idx] = dem.noData;
        continue;
      }
      const sv = streamGrid.data[idx];
      if (!streamGrid.isNoData(sv) && sv > 0) {
        const d = dirs[idx];
        const ncOut = d >= 0 ? c + DIR_DX[d] : -1;
        const nrOut = d >= 0 ? r + DIR_DY[d] : -1;
        const endsHere = d < 0 || !dem.isInGrid(ncOut, nrOut) || streamGrid.data[nrOut * w + ncOut] <= 0;
        let inStreams = 0;
        for (let k = 0; k < 8; k++) {
          const nc = c + DIR_DX[k];
          const nr = r + DIR_DY[k];
          if (!dem.isInGrid(nc, nr)) continue;
          const nIdx = nr * w + nc;
          if (streamGrid.data[nIdx] > 0 && dirs[nIdx] === DIR_OPPOSITE[k]) inStreams++;
        }
        if (endsHere || inStreams >= 2) {
          labels.data[idx] = ++nextId;
          seeds.push(idx);
        }
      }
    }
  }
  const sizes = /* @__PURE__ */ new Map();
  for (const s of seeds) {
    const id = labels.data[s];
    let count = 1;
    traverseUpstream(dem, dirs, [s], (_parent, child) => {
      if (labels.data[child] !== 0) return false;
      labels.data[child] = id;
      count++;
    }, visited);
    sizes.set(id, count);
  }
  let kept = 0;
  for (const cnt of sizes.values()) if (cnt >= minBasinCells) kept++;
  return { subbasins: labels, count: kept || nextId };
}

// src/algorithms/hydrology/DistanceToAllOutletsAlgorithm.js
function computeFlowDistance(dem, outlets = null, { flowDirs = null } = {}) {
  const dirs = computeDownslopeDirs(dem, { existingDirs: flowDirs });
  const w = dem.width;
  const out = RasterGrid.like(dem, {
    name: outlets ? `${dem.name}_dist_outlet` : `${dem.name}_dist_all_outlets`
  });
  const seeds = [];
  if (outlets && outlets.length > 0) {
    const conv = new WorldGridConverter(dem);
    for (const pt of outlets) {
      const { col, row } = conv.getGridCoordsFromWorldCoords(pt.x, pt.y);
      if (dem.isInGrid(col, row) && !dem.isNoData(dem.getValue(col, row))) {
        const idx = row * w + col;
        out.data[idx] = 0;
        seeds.push(idx);
      }
    }
  } else {
    for (let i = 0; i < w * dem.height; i++) {
      if (!dem.isNoData(dem.data[i]) && dirs[i] < 0) {
        out.data[i] = 0;
        seeds.push(i);
      }
    }
  }
  traverseUpstream(dem, dirs, seeds, (parent, child, _dir, stepDist) => {
    out.data[child] = out.data[parent] + stepDist;
  });
  return out;
}
function distanceToAllOutlets(dem, options = {}) {
  return computeFlowDistance(dem, null, options);
}

// src/algorithms/hydrology/DistanceToOutletAlgorithm.js
function distanceToOutlet(dem, outletPoint, options = {}) {
  return computeFlowDistance(dem, [outletPoint], options);
}

// src/algorithms/hydrology/DistancesToChannelNetworkAlgorithm.js
function distancesToChannelNetwork(dem, streamGrid, { flowDirs = null } = {}) {
  const dirs = computeDownslopeDirs(dem, { existingDirs: flowDirs });
  const total = dem.width * dem.height;
  const horizontal = RasterGrid.like(dem, { name: `${dem.name}_hdist_stream` });
  const vertical = RasterGrid.like(dem, { name: `${dem.name}_vdist_stream` });
  const slope = RasterGrid.like(dem, { name: `${dem.name}_sdist_stream` });
  const seeds = [];
  for (let i = 0; i < total; i++) {
    if (dem.isNoData(dem.data[i])) continue;
    if (!streamGrid.isNoData(streamGrid.data[i]) && streamGrid.data[i] > 0) {
      horizontal.data[i] = 0;
      vertical.data[i] = 0;
      slope.data[i] = 0;
      seeds.push(i);
    }
  }
  traverseUpstream(dem, dirs, seeds, (parent, child, _dir, hd) => {
    const dz = dem.data[child] - dem.data[parent];
    horizontal.data[child] = horizontal.data[parent] + hd;
    vertical.data[child] = vertical.data[parent] + dz;
    slope.data[child] = slope.data[parent] + Math.hypot(hd, dz);
  });
  return { horizontal, vertical, slope };
}

// src/algorithms/terrain/derivates/PrimaryDerivatesAlgorithm.js
function computeSlope(dem, { method = "horn", units = "degrees" } = {}) {
  const zFactor = zConvFactor(dem.envelope, dem.crs);
  const out = RasterGrid.like(dem, { name: `${dem.name}_slope` });
  forEachWindow3x3(dem, { zFactor, method }, (_c, _r, idx, p, q) => {
    const ratio = Math.hypot(p, q);
    if (units === "ratio") out.data[idx] = ratio;
    else if (units === "percent") out.data[idx] = ratio * 100;
    else if (units === "radians") out.data[idx] = Math.atan(ratio);
    else out.data[idx] = Math.atan(ratio) * RAD_TO_DEG;
  });
  return out;
}
function computeAspect(dem, { method = "horn", output = "degrees" } = {}) {
  const zFactor = zConvFactor(dem.envelope, dem.crs);
  const out = RasterGrid.like(dem, { name: `${dem.name}_${output}` });
  forEachWindow3x3(dem, { zFactor, method }, (_c, _r, idx, p, q) => {
    if (p === 0 && q === 0) {
      out.data[idx] = output === "northwardness" || output === "eastwardness" ? 0 : -1;
      return;
    }
    let rad = Math.PI / 2 - Math.atan2(q, -p);
    if (rad < 0) rad += 2 * Math.PI;
    if (output === "radians") out.data[idx] = rad;
    else if (output === "northwardness") out.data[idx] = Math.cos(rad);
    else if (output === "eastwardness") out.data[idx] = Math.sin(rad);
    else out.data[idx] = rad * RAD_TO_DEG;
  });
  return out;
}

// src/algorithms/terrain/indices/TopographicIndicesAlgorithm.js
var TopographicIndicesAlgorithm_exports = {};
__export(TopographicIndicesAlgorithm_exports, {
  convergenceIndex: () => convergenceIndex,
  default: () => TopographicIndicesAlgorithm_default,
  elevationReliefRatio: () => elevationReliefRatio,
  lsFactor: () => lsFactor,
  openness: () => openness,
  roughness: () => roughness,
  sedimentTransportIndex: () => sedimentTransportIndex,
  streamPowerIndex: () => streamPowerIndex,
  topographicPositionIndex: () => topographicPositionIndex,
  topographicRuggednessIndex: () => topographicRuggednessIndex,
  topographicWetnessIndex: () => topographicWetnessIndex
});
function topographicPositionIndex(dem, radius = 1) {
  const w = dem.width, h = dem.height;
  const out = RasterGrid.like(dem, { name: `${dem.name}_tpi` });
  for (let r = radius; r < h - radius; r++) {
    for (let c = radius; c < w - radius; c++) {
      const z0 = dem.getValue(c, r);
      if (dem.isNoData(z0)) continue;
      let sum2 = 0, cnt = 0;
      for (let dy = -radius; dy <= radius; dy++) {
        for (let dx = -radius; dx <= radius; dx++) {
          if (dx === 0 && dy === 0) continue;
          const v = dem.getValue(c + dx, r + dy);
          if (!dem.isNoData(v)) {
            sum2 += v;
            cnt++;
          }
        }
      }
      if (cnt > 0) out.data[r * w + c] = z0 - sum2 / cnt;
    }
  }
  return out;
}
function topographicRuggednessIndex(dem) {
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
function roughness(dem, radius = 1) {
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
function elevationReliefRatio(dem, radius = 1) {
  const w = dem.width, h = dem.height;
  const out = RasterGrid.like(dem, { name: `${dem.name}_err` });
  for (let r = radius; r < h - radius; r++) {
    for (let c = radius; c < w - radius; c++) {
      if (dem.isNoData(dem.getValue(c, r))) continue;
      let min = Infinity, max = -Infinity, sum2 = 0, cnt = 0;
      for (let dy = -radius; dy <= radius; dy++) {
        for (let dx = -radius; dx <= radius; dx++) {
          const v = dem.getValue(c + dx, r + dy);
          if (!dem.isNoData(v)) {
            if (v < min) min = v;
            if (v > max) max = v;
            sum2 += v;
            cnt++;
          }
        }
      }
      const range = max - min;
      if (cnt > 0 && range > 0) out.data[r * w + c] = (sum2 / cnt - min) / range;
    }
  }
  return out;
}
function convergenceIndex(aspectDegGrid) {
  const w = aspectDegGrid.width, h = aspectDegGrid.height;
  const out = RasterGrid.like(aspectDegGrid, { name: `${aspectDegGrid.name}_convergence` });
  const dirToCenter = [270, 225, 180, 135, 90, 45, 0, 315];
  for (let r = 1; r < h - 1; r++) {
    for (let c = 1; c < w - 1; c++) {
      let sum2 = 0, cnt = 0;
      for (let d = 0; d < 8; d++) {
        const a = aspectDegGrid.getValue(c + DIR_DX[d], r + DIR_DY[d]);
        if (aspectDegGrid.isNoData(a) || a < 0) continue;
        let diff = Math.abs(a - dirToCenter[d]);
        if (diff > 180) diff = 360 - diff;
        sum2 += diff - 90;
        cnt++;
      }
      if (cnt > 0) out.data[r * w + c] = sum2 / cnt;
    }
  }
  return out;
}
function openness(dem, { radiusCells = 5, mode: mode2 = "positive" } = {}) {
  const w = dem.width, h = dem.height;
  const csX = dem.cellSizeX, csY = dem.cellSizeY;
  const out = RasterGrid.like(dem, { name: `${dem.name}_openness_${mode2}` });
  const sign = mode2 === "negative" ? -1 : 1;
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
          const angle = Math.atan(sign * (nz - z0) / dist);
          if (angle > maxElevAngle) maxElevAngle = angle;
        }
        if (Number.isFinite(maxElevAngle)) {
          sumAngle += Math.PI / 2 - maxElevAngle;
          validDirs++;
        }
      }
      if (validDirs > 0) out.data[r * w + c] = sumAngle / validDirs * RAD_TO_DEG;
    }
  }
  return out;
}
function topographicWetnessIndex(scaGrid, slopeDegGrid) {
  const out = RasterGrid.like(scaGrid, { name: "twi" });
  for (let i = 0; i < scaGrid.data.length; i++) {
    const a = scaGrid.data[i];
    const s = slopeDegGrid.data[i];
    if (scaGrid.isNoData(a) || slopeDegGrid.isNoData(s)) continue;
    const tanB = Math.max(1e-3, Math.tan(Math.max(0.05, s) * DEG_TO_RAD));
    out.data[i] = Math.log(Math.max(1e-6, a) / tanB);
  }
  return out;
}
function streamPowerIndex(scaGrid, slopeDegGrid) {
  const out = RasterGrid.like(scaGrid, { name: "spi" });
  for (let i = 0; i < scaGrid.data.length; i++) {
    const a = scaGrid.data[i];
    const s = slopeDegGrid.data[i];
    if (scaGrid.isNoData(a) || slopeDegGrid.isNoData(s)) continue;
    out.data[i] = Math.max(0, a) * Math.tan(Math.max(0, s) * DEG_TO_RAD);
  }
  return out;
}
function lsFactor(scaGrid, slopeDegGrid) {
  const out = RasterGrid.like(scaGrid, { name: "ls_factor" });
  for (let i = 0; i < scaGrid.data.length; i++) {
    const a = scaGrid.data[i];
    const s = slopeDegGrid.data[i];
    if (scaGrid.isNoData(a) || slopeDegGrid.isNoData(s)) continue;
    const rad = Math.max(0, s) * DEG_TO_RAD;
    out.data[i] = Math.pow(Math.max(0, a) / 22.13, 0.4) * Math.pow(Math.sin(rad) / 0.0896, 1.3);
  }
  return out;
}
function sedimentTransportIndex(scaGrid, slopeDegGrid) {
  const out = RasterGrid.like(scaGrid, { name: "sti" });
  for (let i = 0; i < scaGrid.data.length; i++) {
    const a = scaGrid.data[i];
    const s = slopeDegGrid.data[i];
    if (scaGrid.isNoData(a) || slopeDegGrid.isNoData(s)) continue;
    const rad = Math.max(0, s) * DEG_TO_RAD;
    out.data[i] = Math.pow(Math.max(0, a) / 22.13, 0.6) * Math.pow(Math.sin(rad) / 0.0896, 1.3);
  }
  return out;
}
var TopographicIndicesAlgorithm_default = {
  topographicPositionIndex,
  topographicRuggednessIndex,
  roughness,
  elevationReliefRatio,
  convergenceIndex,
  openness,
  topographicWetnessIndex,
  streamPowerIndex,
  lsFactor,
  sedimentTransportIndex
};

// src/algorithms/hydrology/HydrologicIndicesAlgorithm.js
function computeHydrologicIndices(dem, { index = "all" } = {}) {
  const sca = computeFlowAccumD8(dem, { mode: "SCA" });
  const slopeDeg = computeSlope(dem, { units: "degrees" });
  if (index === "twi") return { twi: topographicWetnessIndex(sca, slopeDeg) };
  if (index === "spi") return { spi: streamPowerIndex(sca, slopeDeg) };
  if (index === "ls") return { ls: lsFactor(sca, slopeDeg) };
  return {
    sca,
    slope: slopeDeg,
    twi: topographicWetnessIndex(sca, slopeDeg),
    spi: streamPowerIndex(sca, slopeDeg),
    ls: lsFactor(sca, slopeDeg)
  };
}

// src/algorithms/hydrology/IsochronesUtils.js
function timeOfConcentration(equation, { areaKm2, lengthKm, avgElevM = 0, minElevM = 0, maxElevM = 0, slope = 0.01, cRunoff = 0.5, roughness: roughness2 = 0.1 }) {
  const A = Math.max(1e-6, areaKm2);
  const L = Math.max(1e-6, lengthKm);
  const Lm = L * 1e3;
  const dH = Math.max(0.1, maxElevM - minElevM);
  const hAvg = Math.max(0.1, avgElevM - minElevM);
  const S = Math.max(1e-5, slope);
  switch (equation.toLowerCase()) {
    case "giandotti":
      return (4 * Math.sqrt(A) + 1.5 * L) / (0.8 * Math.sqrt(hAvg));
    case "pasini":
      return 0.108 * Math.pow(A * L, 1 / 3) / Math.sqrt(S);
    case "kirpich":
      return 0.0195 * Math.pow(Lm, 0.77) * Math.pow(S, -0.385) / 60;
    case "johnstone":
      return 0.49 * Math.sqrt(L / S);
    case "kerby":
      return 1.44 * Math.pow(Lm * roughness2 / Math.sqrt(S), 0.467) / 60;
    case "california":
      return Math.pow(0.871 * L * L * L / dH, 0.385);
    case "chow":
      return 0.8773 * Math.pow(L / Math.sqrt(S), 0.64);
    case "wattchow":
      return 14e-4 * Math.pow(L / Math.sqrt(S), 0.79) * 60;
    case "faa":
      return 1.8 * (1.1 - cRunoff) * Math.sqrt(L * 3280.84) / Math.pow(S * 100, 1 / 3) / 60;
    case "velez2011":
      return 0.87 * Math.pow(A, 0.35);
    case "lindsey":
      return 0.072 * Math.pow(L * Lm, 0.5) / Math.pow(S, 0.385);
    case "dpw":
      return 0.14 * Math.pow(A, 0.4);
    case "sheridan":
      return 2.2 * Math.pow(L, 0.92);
    case "kpwc":
      return 325e-6 * Math.pow(Lm, 0.77) * Math.pow(S, -0.385) * 60;
    case "upland":
    default:
      return L / (3.6 * Math.max(0.2, Math.sqrt(S) * 2.5));
  }
}
var TC_EQUATIONS = [
  "giandotti",
  "pasini",
  "kirpich",
  "johnstone",
  "kerby",
  "california",
  "chow",
  "wattchow",
  "faa",
  "velez2011",
  "lindsey",
  "dpw",
  "sheridan",
  "kpwc",
  "upland"
];

// src/algorithms/hydrology/IsochronesAlgorithm.js
function computeIsochrones(dem, { outlet = null, equation = "giandotti", classes = 5 } = {}) {
  const distGrid = outlet ? distanceToOutlet(dem, outlet) : distanceToAllOutlets(dem);
  const dStats = distGrid.computeStats();
  const zStats = dem.computeStats();
  const areaKm2 = zStats.count * Math.abs(dem.cellSizeX * dem.cellSizeY) / 1e6;
  const maxLengthKm = Math.max(1e-3, dStats.max / 1e3);
  const slope = (zStats.max - zStats.min) / Math.max(1, dStats.max);
  const tcHours = timeOfConcentration(equation, {
    areaKm2,
    lengthKm: maxLengthKm,
    avgElevM: zStats.mean,
    minElevM: zStats.min,
    maxElevM: zStats.max,
    slope
  });
  const timeGrid = RasterGrid.like(dem, { name: `${dem.name}_tc_hours` });
  const isochrones = RasterGrid.like(dem, { name: `${dem.name}_isochrones` });
  const stepH = tcHours / Math.max(1, classes);
  for (let i = 0; i < distGrid.data.length; i++) {
    const d = distGrid.data[i];
    if (distGrid.isNoData(d)) continue;
    const t = d / Math.max(1e-6, dStats.max) * tcHours;
    timeGrid.data[i] = t;
    isochrones.data[i] = Math.min(classes, Math.max(1, Math.ceil(t / stepH)));
  }
  return { timeGrid, isochrones, tcHours };
}

// src/algorithms/hydrology/SnapPourPointsAlgorithm.js
function snapPourPoints(points, targetGrid, { snapDistance = 30, mode: mode2 = "max" } = {}) {
  const conv = new WorldGridConverter(targetGrid);
  const radC = Math.max(1, Math.ceil(snapDistance / targetGrid.cellSizeX));
  const radR = Math.max(1, Math.ceil(snapDistance / targetGrid.cellSizeY));
  const maxD2 = snapDistance * snapDistance;
  return points.map((pt) => {
    const base = conv.getGridCoordsFromWorldCoords(pt.x, pt.y);
    let bestC = base.col, bestR = base.row;
    let bestVal = mode2 === "min" ? Infinity : -Infinity;
    for (let dy = -radR; dy <= radR; dy++) {
      for (let dx = -radC; dx <= radC; dx++) {
        const c = base.col + dx;
        const r = base.row + dy;
        if (!targetGrid.isInGrid(c, r)) continue;
        const w = conv.getWorldCoordsFromGridCoords(c, r);
        const d2 = (w.x - pt.x) ** 2 + (w.y - pt.y) ** 2;
        if (d2 > maxD2) continue;
        const v = targetGrid.getValue(c, r);
        if (targetGrid.isNoData(v)) continue;
        if (mode2 === "min" ? v < bestVal : v > bestVal) {
          bestVal = v;
          bestC = c;
          bestR = r;
        }
      }
    }
    const snapped = conv.getWorldCoordsFromGridCoords(bestC, bestR);
    return { ...pt, x: snapped.x, y: snapped.y, originalX: pt.x, originalY: pt.y, value: Number.isFinite(bestVal) ? bestVal : null };
  });
}

// src/algorithms/imageprocessing/GaussianBlur.js
function makeGaussianKernel1D(sigma, accuracy = 2e-3) {
  const s = Math.max(0.01, sigma);
  let kRadius = Math.ceil(s * Math.sqrt(-2 * Math.log(accuracy))) + 1;
  kRadius = Math.max(1, Math.min(kRadius, 128));
  const kernel = new Float64Array(kRadius);
  let sum2 = 1;
  kernel[0] = 1;
  for (let i = 1; i < kRadius; i++) {
    const v = Math.exp(-0.5 * i * i / (s * s));
    kernel[i] = v;
    sum2 += 2 * v;
  }
  for (let i = 0; i < kRadius; i++) kernel[i] /= sum2;
  return kernel;
}
function gaussianBlur2D(data, width, height, sigmaX, sigmaY = sigmaX, noData = -9999) {
  const isND = (v) => v === noData || Number.isNaN(v) || !Number.isFinite(v);
  const kx = makeGaussianKernel1D(sigmaX);
  const ky = makeGaussianKernel1D(sigmaY);
  const rx = kx.length - 1;
  const ry = ky.length - 1;
  const temp = new Float32Array(width * height);
  temp.fill(noData);
  for (let r = 0; r < height; r++) {
    const off = r * width;
    for (let c = 0; c < width; c++) {
      const center = data[off + c];
      if (isND(center)) continue;
      let sum2 = center * kx[0];
      let wSum = kx[0];
      for (let k = 1; k <= rx; k++) {
        const cl = c - k;
        const cr = c + k;
        if (cl >= 0) {
          const v = data[off + cl];
          if (!isND(v)) {
            sum2 += v * kx[k];
            wSum += kx[k];
          }
        }
        if (cr < width) {
          const v = data[off + cr];
          if (!isND(v)) {
            sum2 += v * kx[k];
            wSum += kx[k];
          }
        }
      }
      temp[off + c] = wSum > 0 ? sum2 / wSum : noData;
    }
  }
  const out = new Float32Array(width * height);
  out.fill(noData);
  for (let c = 0; c < width; c++) {
    for (let r = 0; r < height; r++) {
      const center = temp[r * width + c];
      if (isND(center)) continue;
      let sum2 = center * ky[0];
      let wSum = ky[0];
      for (let k = 1; k <= ry; k++) {
        const ru = r - k;
        const rd = r + k;
        if (ru >= 0) {
          const v = temp[ru * width + c];
          if (!isND(v)) {
            sum2 += v * ky[k];
            wSum += ky[k];
          }
        }
        if (rd < height) {
          const v = temp[rd * width + c];
          if (!isND(v)) {
            sum2 += v * ky[k];
            wSum += ky[k];
          }
        }
      }
      out[r * width + c] = wSum > 0 ? sum2 / wSum : noData;
    }
  }
  return out;
}

// src/algorithms/imageprocessing/SmoothAlgorithm.js
function gaussianSmooth(grid, { sigma = 1.5, band = 0 } = {}) {
  const blurred = gaussianBlur2D(grid.getBand(band), grid.width, grid.height, sigma, sigma, grid.noData);
  return RasterGrid.like(grid, { data: blurred, name: `${grid.name}_gauss` });
}
function leastSquaresSmooth(grid, { radius = 1, band = 0 } = {}) {
  const out = RasterGrid.like(grid, { name: `${grid.name}_ls_smooth` });
  const w = grid.width;
  const h = grid.height;
  const src = grid.getBand(band);
  const dst = out.data;
  for (let r = 0; r < h; r++) {
    for (let c = 0; c < w; c++) {
      const center = src[r * w + c];
      if (grid.isNoData(center)) {
        dst[r * w + c] = grid.noData;
        continue;
      }
      let n = 0, sx = 0, sy = 0, sxx = 0, syy = 0, sxy = 0, sz = 0, sxz = 0, syz = 0;
      for (let dy = -radius; dy <= radius; dy++) {
        const rr = r + dy;
        if (rr < 0 || rr >= h) continue;
        for (let dx = -radius; dx <= radius; dx++) {
          const cc = c + dx;
          if (cc < 0 || cc >= w) continue;
          const z = src[rr * w + cc];
          if (grid.isNoData(z)) continue;
          n++;
          sx += dx;
          sy += dy;
          sxx += dx * dx;
          syy += dy * dy;
          sxy += dx * dy;
          sz += z;
          sxz += dx * z;
          syz += dy * z;
        }
      }
      if (n < 3) {
        dst[r * w + c] = center;
        continue;
      }
      const det = n * (sxx * syy - sxy * sxy) - sx * (sx * syy - sxy * sy) + sy * (sx * sxy - sxx * sy);
      if (Math.abs(det) < 1e-12) {
        dst[r * w + c] = sz / n;
      } else {
        const numA = sz * (sxx * syy - sxy * sxy) - sx * (sxz * syy - sxy * syz) + sy * (sxz * sxy - sxx * syz);
        dst[r * w + c] = numA / det;
      }
    }
  }
  return out;
}
function meanSmooth(grid, { radius = 1, band = 0 } = {}) {
  const out = RasterGrid.like(grid, { name: `${grid.name}_mean_smooth` });
  const w = grid.width;
  const h = grid.height;
  const src = grid.getBand(band);
  for (let r = 0; r < h; r++) {
    for (let c = 0; c < w; c++) {
      if (grid.isNoData(src[r * w + c])) continue;
      let sum2 = 0, cnt = 0;
      for (let dy = -radius; dy <= radius; dy++) {
        const rr = r + dy;
        if (rr < 0 || rr >= h) continue;
        for (let dx = -radius; dx <= radius; dx++) {
          const cc = c + dx;
          if (cc < 0 || cc >= w) continue;
          const v = src[rr * w + cc];
          if (!grid.isNoData(v)) {
            sum2 += v;
            cnt++;
          }
        }
      }
      out.data[r * w + c] = cnt > 0 ? sum2 / cnt : grid.noData;
    }
  }
  return out;
}

// src/algorithms/imageprocessing/CropToValidDataAlgorithm.js
function cropToValidData(grid, band = 0) {
  const w = grid.width;
  const h = grid.height;
  const buf = grid.getBand(band);
  let minCol = w, maxCol = -1, minRow = h, maxRow = -1;
  for (let r = 0; r < h; r++) {
    for (let c = 0; c < w; c++) {
      if (!grid.isNoData(buf[r * w + c])) {
        if (c < minCol) minCol = c;
        if (c > maxCol) maxCol = c;
        if (r < minRow) minRow = r;
        if (r > maxRow) maxRow = r;
      }
    }
  }
  if (maxCol < minCol || maxRow < minRow) {
    throw new Error("Il raster non contiene celle valide da ritagliare.");
  }
  const newW = maxCol - minCol + 1;
  const newH = maxRow - minRow + 1;
  const bandData = grid.bandData ? grid.bandData.map((b) => cropBuffer(b, w, minCol, minRow, newW, newH)) : null;
  const data = bandData ? bandData[0] : cropBuffer(grid.data, w, minCol, minRow, newW, newH);
  const env = grid.envelope;
  const newEnv = {
    minX: env.minX + minCol * grid.cellSizeX,
    maxX: env.minX + (maxCol + 1) * grid.cellSizeX,
    maxY: env.maxY - minRow * grid.cellSizeY,
    minY: env.maxY - (maxRow + 1) * grid.cellSizeY
  };
  return new RasterGrid({
    width: newW,
    height: newH,
    data,
    bandData,
    bands: grid.bands,
    envelope: newEnv,
    noData: grid.noData,
    name: `${grid.name}_cropped`,
    crs: grid.crs,
    dataType: grid.dataType
  });
}
function cropBuffer(src, srcW, minCol, minRow, newW, newH) {
  const dst = new src.constructor(newW * newH);
  for (let r = 0; r < newH; r++) {
    const srcOff = (minRow + r) * srcW + minCol;
    const dstOff = r * newW;
    dst.set(src.subarray(srcOff, srcOff + newW), dstOff);
  }
  return dst;
}

// src/algorithms/imageprocessing/CreateColourCompositeAlgorithm.js
function createColourComposite(redGrid, greenGrid, blueGrid, { stretch = "linear", asUint8 = false } = {}) {
  if (!isSpatiallyConsistentWith(redGrid, greenGrid) || !isSpatiallyConsistentWith(redGrid, blueGrid)) {
    throw new Error("Le bande R, G, B devono condividere la stessa estensione e risoluzione.");
  }
  const normalizeBand = (grid) => {
    const src = grid.getBand(0);
    const out = asUint8 ? new Uint8Array(src.length) : new Float32Array(src.length);
    if (stretch === "none") {
      out.set(src);
      return out;
    }
    const stats = grid.computeStats(0);
    const range = stats.max - stats.min || 1;
    for (let i = 0; i < src.length; i++) {
      const v = src[i];
      if (grid.isNoData(v)) {
        out[i] = asUint8 ? 0 : grid.noData;
      } else {
        const scaled = (v - stats.min) / range * 255;
        out[i] = Math.max(0, Math.min(255, asUint8 ? Math.round(scaled) : scaled));
      }
    }
    return out;
  };
  const r = normalizeBand(redGrid);
  const g = normalizeBand(greenGrid);
  const b = normalizeBand(blueGrid);
  return new RasterGrid({
    width: redGrid.width,
    height: redGrid.height,
    bandData: [r, g, b],
    bands: 3,
    envelope: { ...redGrid.envelope },
    noData: asUint8 ? 0 : redGrid.noData,
    name: `${redGrid.name}_rgb`,
    crs: redGrid.crs,
    dataType: asUint8 ? "uint8" : "float32"
  });
}

// src/algorithms/imageprocessing/SplitColourCompositeAlgorithm.js
function splitColourComposite(grid, bandNames = ["R", "G", "B", "A"]) {
  const count = grid.bandData ? grid.bandData.length : grid.bands;
  const out = [];
  for (let b = 0; b < count; b++) {
    const src = grid.getBand(b);
    const label = bandNames[b] ?? `band_${b + 1}`;
    out.push(new RasterGrid({
      width: grid.width,
      height: grid.height,
      data: src.slice(),
      bands: 1,
      envelope: { ...grid.envelope },
      noData: grid.noData,
      name: `${grid.name}_${label}`,
      crs: grid.crs,
      dataType: grid.dataType
    }));
  }
  return out;
}

// src/algorithms/imageprocessing/FocalStatisticsAlgorithm.js
function focalStatistics(grid, { statistic = "mean", radius = 1, shape = "square", band = 0 } = {}) {
  const w = grid.width;
  const h = grid.height;
  const src = grid.getBand(band);
  const out = RasterGrid.like(grid, { name: `${grid.name}_focal_${statistic}` });
  const dst = out.data;
  const offsets = [];
  const r2 = radius * radius;
  for (let dy = -radius; dy <= radius; dy++) {
    for (let dx = -radius; dx <= radius; dx++) {
      if (shape === "circle" && dx * dx + dy * dy > r2) continue;
      offsets.push([dx, dy]);
    }
  }
  for (let r = 0; r < h; r++) {
    for (let c = 0; c < w; c++) {
      if (grid.isNoData(src[r * w + c])) {
        dst[r * w + c] = grid.noData;
        continue;
      }
      const vals = [];
      for (let k = 0; k < offsets.length; k++) {
        const cc = c + offsets[k][0];
        const rr = r + offsets[k][1];
        if (cc < 0 || cc >= w || rr < 0 || rr >= h) continue;
        const v = src[rr * w + cc];
        if (!grid.isNoData(v)) vals.push(v);
      }
      dst[r * w + c] = vals.length > 0 ? computeStatistic(vals, statistic) : grid.noData;
    }
  }
  return out;
}

// src/algorithms/imageprocessing/RemoveHolesAlgorithm.js
function removeHoles(grid, { maxIterations = 50, method = "iterative", searchRadius = 5, band = 0 } = {}) {
  const w = grid.width;
  const h = grid.height;
  const out = grid.clone();
  const data = out.getBand(band);
  if (method === "idw") {
    const src = grid.getBand(band);
    for (let r = 0; r < h; r++) {
      for (let c = 0; c < w; c++) {
        if (!grid.isNoData(src[r * w + c])) continue;
        let num = 0, den = 0;
        for (let dy = -searchRadius; dy <= searchRadius; dy++) {
          const rr = r + dy;
          if (rr < 0 || rr >= h) continue;
          for (let dx = -searchRadius; dx <= searchRadius; dx++) {
            const cc = c + dx;
            if (cc < 0 || cc >= w) continue;
            const d2 = dx * dx + dy * dy;
            if (d2 === 0 || d2 > searchRadius * searchRadius) continue;
            const v = src[rr * w + cc];
            if (!grid.isNoData(v)) {
              const wt = 1 / d2;
              num += wt * v;
              den += wt;
            }
          }
        }
        if (den > 0) data[r * w + c] = num / den;
      }
    }
    out.name = `${grid.name}_noholes`;
    return out;
  }
  const next = data.slice();
  for (let iter = 0; iter < maxIterations; iter++) {
    let filled = 0;
    for (let r = 0; r < h; r++) {
      for (let c = 0; c < w; c++) {
        const idx = r * w + c;
        if (!out.isNoData(data[idx])) {
          next[idx] = data[idx];
          continue;
        }
        let sum2 = 0, wSum = 0;
        for (let dy = -1; dy <= 1; dy++) {
          const rr = r + dy;
          if (rr < 0 || rr >= h) continue;
          for (let dx = -1; dx <= 1; dx++) {
            if (dx === 0 && dy === 0) continue;
            const cc = c + dx;
            if (cc < 0 || cc >= w) continue;
            const v = data[rr * w + cc];
            if (!out.isNoData(v)) {
              const wt = dx === 0 || dy === 0 ? 1 : 0.70710678;
              sum2 += wt * v;
              wSum += wt;
            }
          }
        }
        if (wSum > 0) {
          next[idx] = sum2 / wSum;
          filled++;
        }
      }
    }
    data.set(next);
    if (filled === 0) break;
  }
  out.name = `${grid.name}_noholes`;
  return out;
}

// src/algorithms/imageprocessing/ResampleInterpolation.js
function cubicWeight(x) {
  const ax = Math.abs(x);
  if (ax <= 1) return 1.5 * ax * ax * ax - 2.5 * ax * ax + 1;
  if (ax < 2) return -0.5 * ax * ax * ax + 2.5 * ax * ax - 4 * ax + 2;
  return 0;
}
function bSplineWeight(x) {
  const ax = Math.abs(x);
  if (ax < 1) return 2 / 3 - ax * ax + 0.5 * ax * ax * ax;
  if (ax < 2) return Math.pow(2 - ax, 3) / 6;
  return 0;
}
function sampleInterpolated(grid, worldX, worldY, method = "bilinear", band = 0) {
  const env = grid.envelope;
  if (worldX < env.minX || worldX > env.maxX || worldY < env.minY || worldY > env.maxY) {
    return grid.noData;
  }
  const fx = (worldX - env.minX) / grid.cellSizeX - 0.5;
  const fy = (env.maxY - worldY) / grid.cellSizeY - 0.5;
  if (method === "nearest") {
    const col = Math.max(0, Math.min(grid.width - 1, Math.round(fx)));
    const row = Math.max(0, Math.min(grid.height - 1, Math.round(fy)));
    return grid.getValue(col, row, band);
  }
  const x0 = Math.floor(fx);
  const y0 = Math.floor(fy);
  const dx = fx - x0;
  const dy = fy - y0;
  if (method === "bilinear") {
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
  if (method === "idw") {
    let num2 = 0, den2 = 0;
    for (let j = -1; j <= 2; j++) {
      for (let i = -1; i <= 2; i++) {
        const v = grid.getValue(x0 + i, y0 + j, band);
        if (grid.isNoData(v)) continue;
        const d2 = (fx - (x0 + i)) ** 2 + (fy - (y0 + j)) ** 2;
        if (d2 < 1e-12) return v;
        const w = 1 / d2;
        num2 += w * v;
        den2 += w;
      }
    }
    return den2 > 0 ? num2 / den2 : grid.noData;
  }
  const wf = method === "bspline" ? bSplineWeight : cubicWeight;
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

// src/algorithms/imageprocessing/ResampleExtensionAlgorithm.js
function resampleExtension(grid, targetEnvelope, options = {}) {
  const csX = options.cellSizeX ?? grid.cellSizeX;
  const csY = options.cellSizeY ?? grid.cellSizeY;
  const method = options.method ?? "bilinear";
  const out = RasterGrid.fromEnvelope(targetEnvelope, csX, {
    cellSizeY: csY,
    noData: grid.noData,
    name: `${grid.name}_ext`,
    crs: grid.crs
  });
  const newW = out.width;
  const newH = out.height;
  const outEnv = out.envelope;
  for (let r = 0; r < newH; r++) {
    const wy = outEnv.maxY - (r + 0.5) * csY;
    for (let c = 0; c < newW; c++) {
      const wx = outEnv.minX + (c + 0.5) * csX;
      out.data[r * newW + c] = sampleInterpolated(grid, wx, wy, method);
    }
  }
  return out;
}

// src/algorithms/imageprocessing/ResampleResolutionAlgorithm.js
function resampleResolution(grid, cellSizeX, cellSizeY = cellSizeX, method = "bilinear") {
  const out = resampleExtension(grid, grid.envelope, { cellSizeX, cellSizeY, method });
  out.name = `${grid.name}_res_${cellSizeX}`;
  return out;
}

// src/algorithms/reclasstools/ReclassAlgorithm.js
function matchesRule(rule, value, includeMin = true, includeMax = true) {
  const lowOk = includeMin ? value >= rule.min : value > rule.min;
  const highOk = includeMax ? value <= rule.max : value < rule.max;
  return lowOk && highOk;
}
function reclassify(grid, rules, { defaultValue = grid.noData, band = 0 } = {}) {
  const out = RasterGrid.like(grid, { name: `${grid.name}_reclass` });
  const src = grid.getBand(band);
  const dst = out.data;
  for (let i = 0; i < src.length; i++) {
    const v = src[i];
    if (grid.isNoData(v)) {
      dst[i] = grid.noData;
      continue;
    }
    let assigned = defaultValue;
    for (let k = 0; k < rules.length; k++) {
      const isLast = k === rules.length - 1;
      if (matchesRule(rules[k], v, true, isLast)) {
        assigned = rules[k].newValue;
        break;
      }
    }
    dst[i] = assigned;
  }
  return out;
}
function buildEqualIntervalRules(grid, classes = 5, colors = null) {
  const stats = grid.computeStats();
  const step = (stats.max - stats.min) / classes;
  return Array.from({ length: classes }, (_, i) => {
    const lo = stats.min + i * step;
    const hi = i === classes - 1 ? stats.max : lo + step;
    return {
      min: lo,
      max: hi,
      newValue: i + 1,
      label: `${lo.toFixed(2)} - ${hi.toFixed(2)}`,
      color: Array.isArray(colors) ? colors[i] ?? null : null
    };
  });
}
function buildQuantileRules(grid, classes = 5, colors = null) {
  const vals = rasterToArray(grid).sort((a, b) => a - b);
  if (vals.length === 0) return [];
  const rules = [];
  for (let i = 0; i < classes; i++) {
    const lo = vals[Math.floor(i / classes * vals.length)];
    const hi = i === classes - 1 ? vals[vals.length - 1] : vals[Math.floor((i + 1) / classes * vals.length)];
    rules.push({
      min: lo,
      max: hi,
      newValue: i + 1,
      label: `${lo.toFixed(2)} - ${hi.toFixed(2)}`,
      color: Array.isArray(colors) ? colors[i] ?? null : null
    });
  }
  return rules;
}
function parseReclassCSV(csvText) {
  const rules = [];
  for (const line of splitLines(csvText)) {
    const clean = line.trim();
    if (!clean || clean.startsWith("#")) continue;
    const parts = clean.split(/[,;]/);
    const min = parseFloat(parts[0]);
    const max = parseFloat(parts[1]);
    const newValue = parseFloat(parts[2]);
    if (Number.isFinite(min) && Number.isFinite(max) && Number.isFinite(newValue)) {
      rules.push({
        min,
        max,
        newValue,
        label: parts[3]?.trim() ?? "",
        color: parts[4]?.trim() ?? "#888888"
      });
    }
  }
  return rules;
}

// src/algorithms/lightning/HillShadeAlgorithm.js
function computeHillShade(dem, { azimuth: azimuth2 = 315, altitude = 45, exaggeration = 1 } = {}) {
  const zFactor = zConvFactor(dem.envelope, dem.crs) * exaggeration;
  const out = RasterGrid.like(dem, { name: `${dem.name}_hillshade`, noData: -1 });
  const zenithRad = (90 - altitude) * DEG_TO_RAD;
  const azimuthMathRad = (360 - azimuth2 + 90) * DEG_TO_RAD;
  const cosZ = Math.cos(zenithRad);
  const sinZ = Math.sin(zenithRad);
  forEachWindow3x3(dem, { zFactor, method: "horn" }, (_c, _r, idx, dzdx, dzdy) => {
    const slopeRad = Math.atan(Math.hypot(dzdx, dzdy));
    let aspectRad = Math.atan2(dzdy, -dzdx);
    if (aspectRad < 0) aspectRad += 2 * Math.PI;
    const shade = 255 * (cosZ * Math.cos(slopeRad) + sinZ * Math.sin(slopeRad) * Math.cos(azimuthMathRad - aspectRad));
    out.data[idx] = Math.max(0, Math.min(255, Math.round(shade)));
  });
  return out;
}

// src/algorithms/lightning/VisibilityAlgorithm.js
var EARTH_RADIUS = 6371e3;
function computeViewshed(dem, observer, {
  targetHeight = 0,
  radius = Infinity,
  useCurvature = true,
  refraction = 0.13,
  mode: mode2 = "binary"
} = {}) {
  const conv = new WorldGridConverter(dem);
  const obsCell = conv.getGridCoordsFromWorldCoords(observer.x, observer.y);
  if (!dem.isInGrid(obsCell.col, obsCell.row)) {
    throw new Error("Il punto di osservazione \xE8 fuori dall'estensione del DEM.");
  }
  const obsElevBase = dem.getValue(obsCell.col, obsCell.row);
  if (dem.isNoData(obsElevBase)) {
    throw new Error("Il punto di osservazione ricade su una cella NoData.");
  }
  const obsZ = obsElevBase + (observer.height ?? 1.7);
  const w = dem.width;
  const h = dem.height;
  const out = RasterGrid.like(dem, { name: `${dem.name}_viewshed` });
  const effEarth = EARTH_RADIUS / (1 - refraction);
  const maxR2 = Number.isFinite(radius) ? radius * radius : Infinity;
  for (let r = 0; r < h; r++) {
    for (let c = 0; c < w; c++) {
      const idx = r * w + c;
      const tzBase = dem.data[idx];
      if (dem.isNoData(tzBase)) continue;
      if (c === obsCell.col && r === obsCell.row) {
        out.data[idx] = mode2 === "distance" ? 0 : 1;
        continue;
      }
      const pt = conv.getWorldCoordsFromGridCoords(c, r);
      const dx = pt.x - observer.x;
      const dy = pt.y - observer.y;
      const dist2 = dx * dx + dy * dy;
      if (dist2 > maxR2) continue;
      const dist = Math.sqrt(dist2);
      const drop = useCurvature ? dist2 / (2 * effEarth) : 0;
      const tz = tzBase + targetHeight - drop;
      const targetSlope = (tz - obsZ) / dist;
      const steps = Math.max(Math.abs(c - obsCell.col), Math.abs(r - obsCell.row));
      let visible = true;
      let maxObstruction = -Infinity;
      for (let s = 1; s < steps; s++) {
        const t = s / steps;
        const ic = Math.round(obsCell.col + (c - obsCell.col) * t);
        const ir = Math.round(obsCell.row + (r - obsCell.row) * t);
        const izBase = dem.getValue(ic, ir);
        if (dem.isNoData(izBase)) continue;
        const idist = dist * t;
        const idrop = useCurvature ? idist * idist / (2 * effEarth) : 0;
        const islope = (izBase - idrop - obsZ) / idist;
        if (islope > maxObstruction) maxObstruction = islope;
        if (islope > targetSlope) {
          visible = false;
          if (mode2 !== "heightAboveHorizon") break;
        }
      }
      if (mode2 === "distance") {
        out.data[idx] = visible ? dist : dem.noData;
      } else if (mode2 === "heightAboveHorizon") {
        const reqZ = obsZ + maxObstruction * dist + drop;
        out.data[idx] = visible ? 0 : Math.max(0, reqZ - (tzBase + targetHeight));
      } else {
        out.data[idx] = visible ? 1 : 0;
      }
    }
  }
  return out;
}
function computeMultipleViewshed(dem, observers, options = {}) {
  const { asFrequency = false, ...singleOpts } = options;
  const out = RasterGrid.like(dem, { name: `${dem.name}_multiview`, fillValue: 0 });
  for (const obs of observers) {
    const v = computeViewshed(dem, obs, { ...singleOpts, mode: "binary" });
    for (let i = 0; i < out.data.length; i++) {
      if (dem.isNoData(dem.data[i])) {
        out.data[i] = dem.noData;
      } else if (!v.isNoData(v.data[i])) {
        out.data[i] += v.data[i];
      }
    }
  }
  if (asFrequency && observers.length > 0) {
    for (let i = 0; i < out.data.length; i++) {
      if (!out.isNoData(out.data[i])) out.data[i] = out.data[i] / observers.length * 100;
    }
  }
  return out;
}

// src/algorithms/math/ExpressionParser.js
var FUNCTIONS = {
  abs: (x) => Math.abs(x),
  exp: (x) => Math.exp(x),
  ln: (x) => Math.log(x),
  log: (x) => Math.log10(x),
  log10: (x) => Math.log10(x),
  sqrt: (x) => Math.sqrt(x),
  sin: (x) => Math.sin(x),
  cos: (x) => Math.cos(x),
  tan: (x) => Math.tan(x),
  asin: (x) => Math.asin(x),
  acos: (x) => Math.acos(x),
  atan: (x) => Math.atan(x),
  sinh: (x) => Math.sinh(x),
  cosh: (x) => Math.cosh(x),
  tanh: (x) => Math.tanh(x),
  asinh: (x) => Math.asinh(x),
  acosh: (x) => Math.acosh(x),
  atanh: (x) => Math.atanh(x),
  floor: (x) => Math.floor(x),
  ceil: (x) => Math.ceil(x),
  round: (x, d = 0) => {
    const f = Math.pow(10, d);
    return Math.round(x * f) / f;
  },
  trunc: (x, d = 0) => {
    const f = Math.pow(10, Math.max(0, d));
    return Math.trunc(x * f) / f;
  },
  min: (...args) => Math.min(...args),
  max: (...args) => Math.max(...args),
  pow: (a, b) => Math.pow(a, b),
  if: (c, a, b) => c ? a : b
};
var CONSTANTS = {
  pi: Math.PI,
  e: Math.E
};
function tokenize(expr) {
  const tokens = [];
  let i = 0;
  const n = expr.length;
  while (i < n) {
    const ch = expr[i];
    if (/\s/.test(ch)) {
      i++;
      continue;
    }
    if (/[0-9]/.test(ch) || ch === "." && /[0-9]/.test(expr[i + 1])) {
      let num = "";
      while (i < n && /[0-9.]/.test(expr[i])) num += expr[i++];
      if (i < n && (expr[i] === "e" || expr[i] === "E")) {
        num += expr[i++];
        if (i < n && (expr[i] === "+" || expr[i] === "-")) num += expr[i++];
        while (i < n && /[0-9]/.test(expr[i])) num += expr[i++];
      }
      tokens.push({ type: "num", value: parseFloat(num) });
      continue;
    }
    if (/[a-zA-Z_]/.test(ch)) {
      let id = "";
      while (i < n && /[a-zA-Z0-9_]/.test(expr[i])) id += expr[i++];
      tokens.push({ type: "id", value: id });
      continue;
    }
    const two = expr.slice(i, i + 2);
    if (["==", "!=", "<=", ">=", "&&", "||"].includes(two)) {
      tokens.push({ type: "op", value: two });
      i += 2;
      continue;
    }
    if ("+-*/%^<>!(),".includes(ch)) {
      const type = ch === "(" || ch === ")" || ch === "," ? ch : "op";
      tokens.push({ type, value: ch });
      i++;
      continue;
    }
    throw new Error(`Carattere non valido nell'espressione: "${ch}" alla posizione ${i}`);
  }
  return tokens;
}
function compileExpression(expr) {
  const tokens = tokenize(expr);
  let pos = 0;
  const varsFound = /* @__PURE__ */ new Set();
  const peek = () => tokens[pos] ?? null;
  const consume = () => tokens[pos++];
  function parseOr() {
    let left = parseAnd();
    while (peek()?.type === "op" && peek().value === "||") {
      consume();
      const right = parseAnd();
      const l = left;
      left = (v) => l(v) || right(v) ? 1 : 0;
    }
    return left;
  }
  function parseAnd() {
    let left = parseComparison();
    while (peek()?.type === "op" && peek().value === "&&") {
      consume();
      const right = parseComparison();
      const l = left;
      left = (v) => l(v) && right(v) ? 1 : 0;
    }
    return left;
  }
  function parseComparison() {
    let left = parseAdditive();
    while (peek()?.type === "op" && ["==", "!=", "<", "<=", ">", ">="].includes(peek().value)) {
      const op = consume().value;
      const right = parseAdditive();
      const l = left;
      switch (op) {
        case "==":
          left = (v) => l(v) === right(v) ? 1 : 0;
          break;
        case "!=":
          left = (v) => l(v) !== right(v) ? 1 : 0;
          break;
        case "<":
          left = (v) => l(v) < right(v) ? 1 : 0;
          break;
        case "<=":
          left = (v) => l(v) <= right(v) ? 1 : 0;
          break;
        case ">":
          left = (v) => l(v) > right(v) ? 1 : 0;
          break;
        case ">=":
          left = (v) => l(v) >= right(v) ? 1 : 0;
          break;
      }
    }
    return left;
  }
  function parseAdditive() {
    let left = parseMultiplicative();
    while (peek()?.type === "op" && (peek().value === "+" || peek().value === "-")) {
      const op = consume().value;
      const right = parseMultiplicative();
      const l = left;
      left = op === "+" ? (v) => l(v) + right(v) : (v) => l(v) - right(v);
    }
    return left;
  }
  function parseMultiplicative() {
    let left = parsePower();
    while (peek()?.type === "op" && ["*", "/", "%"].includes(peek().value)) {
      const op = consume().value;
      const right = parsePower();
      const l = left;
      if (op === "*") left = (v) => l(v) * right(v);
      else if (op === "/") left = (v) => {
        const d = right(v);
        return d === 0 ? NaN : l(v) / d;
      };
      else left = (v) => l(v) % right(v);
    }
    return left;
  }
  function parsePower() {
    let base = parseUnary();
    if (peek()?.type === "op" && peek().value === "^") {
      consume();
      const exp = parsePower();
      const b = base;
      base = (v) => Math.pow(b(v), exp(v));
    }
    return base;
  }
  function parseUnary() {
    if (peek()?.type === "op" && peek().value === "-") {
      consume();
      const arg = parseUnary();
      return (v) => -arg(v);
    }
    if (peek()?.type === "op" && peek().value === "+") {
      consume();
      return parseUnary();
    }
    if (peek()?.type === "op" && peek().value === "!") {
      consume();
      const arg = parseUnary();
      return (v) => arg(v) ? 0 : 1;
    }
    return parsePrimary();
  }
  function parsePrimary() {
    const tok = peek();
    if (!tok) throw new Error("Fine inattesa dell'espressione.");
    if (tok.type === "num") {
      consume();
      const val = tok.value;
      return () => val;
    }
    if (tok.type === "(") {
      consume();
      const inner = parseOr();
      if (peek()?.type !== ")") throw new Error("Parentesi chiusa mancante.");
      consume();
      return inner;
    }
    if (tok.type === "id") {
      consume();
      const name = tok.value;
      const lower = name.toLowerCase();
      if (peek()?.type === "(") {
        consume();
        const args = [];
        if (peek()?.type !== ")") {
          args.push(parseOr());
          while (peek()?.type === ",") {
            consume();
            args.push(parseOr());
          }
        }
        if (peek()?.type !== ")") throw new Error(`Parentesi chiusa mancante in ${name}()`);
        consume();
        const fn2 = FUNCTIONS[lower];
        if (!fn2) throw new Error(`Funzione sconosciuta: ${name}`);
        if (lower === "if") {
          const [c, a, b] = args;
          return (v) => c(v) ? a(v) : b(v);
        }
        return (v) => fn2(...args.map((fnArg) => fnArg(v)));
      }
      if (Object.prototype.hasOwnProperty.call(CONSTANTS, lower)) {
        const c = CONSTANTS[lower];
        return () => c;
      }
      varsFound.add(name);
      return (v) => v[name] !== void 0 ? v[name] : NaN;
    }
    throw new Error(`Token inatteso: "${tok.value}"`);
  }
  const fn = parseOr();
  if (pos < tokens.length) {
    throw new Error(`Token extra inatteso: "${tokens[pos].value}"`);
  }
  return {
    evaluate: fn,
    variables: Array.from(varsFound)
  };
}

// src/algorithms/math/RasterAlgebraAlgorithm.js
function evaluateRasterAlgebra(expression, layersMap, { noData = -9999, outputName = "raster_calc" } = {}) {
  const names = Object.keys(layersMap);
  if (names.length === 0) throw new Error("Nessun raster fornito a evaluateRasterAlgebra.");
  const ref = layersMap[names[0]];
  for (let i = 1; i < names.length; i++) {
    if (!isSpatiallyConsistentWith(ref, layersMap[names[i]])) {
      throw new Error(`Il layer "${names[i]}" non \xE8 spazialmente coerente con "${names[0]}".`);
    }
  }
  const compiled = compileExpression(expression);
  const out = RasterGrid.like(ref, { noData, name: outputName });
  const dst = out.data;
  const total = ref.width * ref.height;
  const vars = {};
  for (let i = 0; i < total; i++) {
    let anyND = false;
    for (let k = 0; k < compiled.variables.length; k++) {
      const varName = compiled.variables[k];
      const g = layersMap[varName];
      if (!g) throw new Error(`Variabile "${varName}" non trovata tra i layer forniti.`);
      const val = g.data[i];
      if (g.isNoData(val)) {
        anyND = true;
        break;
      }
      vars[varName] = val;
    }
    if (anyND) {
      dst[i] = noData;
    } else {
      const res = compiled.evaluate(vars);
      dst[i] = Number.isFinite(res) ? res : noData;
    }
  }
  return out;
}

// src/algorithms/math/RasterScalingAlgorithm.js
function scaleRaster(grid, method = "normalize", { newMin = 0, newMax = 1, lambda = 0.5, band = 0 } = {}) {
  const src = grid.getBand(band);
  const out = RasterGrid.like(grid, { name: `${grid.name}_${method}` });
  const dst = out.data;
  const stats = grid.computeStats(band);
  let median2 = 0, iqr2 = 1;
  if (method === "robust") {
    const sorted = rasterToArray(grid, band).sort((a, b) => a - b);
    const n = sorted.length;
    if (n > 0) {
      median2 = sorted[n >> 1];
      const q1 = sorted[Math.floor((n - 1) * 0.25)];
      const q3 = sorted[Math.floor((n - 1) * 0.75)];
      iqr2 = q3 - q1 || 1;
    }
  }
  const range = stats.max - stats.min || 1;
  const absMax = Math.max(Math.abs(stats.min), Math.abs(stats.max)) || 1;
  const sd = stats.stdDev || 1;
  for (let i = 0; i < src.length; i++) {
    const v = src[i];
    if (grid.isNoData(v)) {
      dst[i] = grid.noData;
      continue;
    }
    let res;
    switch (method) {
      case "standardize":
        res = (v - stats.mean) / sd;
        break;
      case "normalize":
        res = newMin + (v - stats.min) / range * (newMax - newMin);
        break;
      case "maxAbsolute":
        res = v / absMax;
        break;
      case "log":
        res = v <= 0 ? NaN : Math.log(v);
        break;
      case "robust":
        res = (v - median2) / iqr2;
        break;
      case "boxCox":
        if (v <= 0) res = NaN;
        else res = Math.abs(lambda) < 1e-8 ? Math.log(v) : (Math.pow(v, lambda) - 1) / lambda;
        break;
      case "yeoJohnson":
        if (v >= 0) {
          res = Math.abs(lambda) < 1e-8 ? Math.log1p(v) : (Math.pow(v + 1, lambda) - 1) / lambda;
        } else {
          const ml = 2 - lambda;
          res = Math.abs(ml) < 1e-8 ? -Math.log1p(-v) : -((Math.pow(-v + 1, ml) - 1) / ml);
        }
        break;
      default:
        throw new Error(`Metodo di scaling non supportato: ${method}`);
    }
    dst[i] = Number.isFinite(res) ? res : grid.noData;
  }
  return out;
}

// src/algorithms/math/statistics/LinearRegression.js
var LinearRegression = class {
  /**
   * @param {number[]} x
   * @param {number[]} y
   */
  constructor(x, y) {
    if (x.length !== y.length) throw new Error("Gli array x e y devono avere la stessa lunghezza.");
    const n = x.length;
    this.n = n;
    let sumx = 0, sumy = 0;
    for (let i = 0; i < n; i++) {
      sumx += x[i];
      sumy += y[i];
    }
    const xbar = sumx / n;
    const ybar = sumy / n;
    let xxbar = 0, yybar = 0, xybar = 0;
    for (let i = 0; i < n; i++) {
      xxbar += (x[i] - xbar) * (x[i] - xbar);
      yybar += (y[i] - ybar) * (y[i] - ybar);
      xybar += (x[i] - xbar) * (y[i] - ybar);
    }
    this.slope = xxbar !== 0 ? xybar / xxbar : 0;
    this.intercept = ybar - this.slope * xbar;
    let rss = 0, ssr = 0;
    for (let i = 0; i < n; i++) {
      const fit2 = this.slope * x[i] + this.intercept;
      rss += (fit2 - y[i]) * (fit2 - y[i]);
      ssr += (fit2 - ybar) * (fit2 - ybar);
    }
    const df = n - 2;
    this.r2 = yybar !== 0 ? ssr / yybar : 0;
    this.svar = df > 0 ? rss / df : NaN;
    this.svar1 = xxbar !== 0 ? this.svar / xxbar : NaN;
    this.svar0 = n > 0 && xxbar !== 0 ? this.svar / n + xbar * xbar * this.svar1 : NaN;
  }
  interceptStdErr() {
    return Math.sqrt(this.svar0);
  }
  slopeStdErr() {
    return Math.sqrt(this.svar1);
  }
  predict(x) {
    return this.slope * x + this.intercept;
  }
  toString() {
    return `y = ${this.slope.toFixed(4)} * x + ${this.intercept.toFixed(4)} (R\xB2 = ${this.r2.toFixed(4)})`;
  }
};

// src/algorithms/math/statistics/StatisticsMath.js
var StatisticsMath_exports = {};
__export(StatisticsMath_exports, {
  computeStatistic: () => computeStatistic,
  covariance: () => covariance,
  default: () => stats_default,
  iqr: () => iqr,
  kurtosis: () => kurtosis,
  mean: () => mean,
  median: () => median,
  minMax: () => minMax,
  minority: () => minority,
  mode: () => mode,
  percentile: () => percentile,
  skewness: () => skewness,
  stdDev: () => stdDev,
  sum: () => sum,
  summarize: () => summarize,
  variance: () => variance,
  variety: () => variety
});

// src/algorithms/math/statistics/StatisticsCoefficients.js
var StatisticsCoefficients_exports = {};
__export(StatisticsCoefficients_exports, {
  betacf: () => betacf,
  betai: () => betai,
  default: () => StatisticsCoefficients_default,
  gammln: () => gammln,
  kendallTau: () => kendallTau,
  pearson: () => pearson,
  spearman: () => spearman
});
function gammln(xx) {
  const cof = [
    76.18009172947146,
    -86.50532032941678,
    24.01409824083091,
    -1.231739572450155,
    0.001208650973866179,
    -5395239384953e-18
  ];
  let y = xx;
  let x = xx;
  let tmp = x + 5.5;
  tmp -= (x + 0.5) * Math.log(tmp);
  let ser = 1.000000000190015;
  for (let j = 0; j < 6; j++) ser += cof[j] / ++y;
  return -tmp + Math.log(2.5066282746310007 * ser / x);
}
function betacf(a, b, x) {
  const MAXIT = 100;
  const EPS = 3e-7;
  const FPMIN = 1e-30;
  const qab = a + b;
  const qap = a + 1;
  const qam = a - 1;
  let c = 1;
  let d = 1 - qab * x / qap;
  if (Math.abs(d) < FPMIN) d = FPMIN;
  d = 1 / d;
  let h = d;
  for (let m = 1; m <= MAXIT; m++) {
    const m2 = 2 * m;
    let aa = m * (b - m) * x / ((qam + m2) * (a + m2));
    d = 1 + aa * d;
    if (Math.abs(d) < FPMIN) d = FPMIN;
    c = 1 + aa / c;
    if (Math.abs(c) < FPMIN) c = FPMIN;
    d = 1 / d;
    h *= d * c;
    aa = -(a + m) * (qab + m) * x / ((a + m2) * (qap + m2));
    d = 1 + aa * d;
    if (Math.abs(d) < FPMIN) d = FPMIN;
    c = 1 + aa / c;
    if (Math.abs(c) < FPMIN) c = FPMIN;
    d = 1 / d;
    const del = d * c;
    h *= del;
    if (Math.abs(del - 1) < EPS) break;
  }
  return h;
}
function betai(a, b, x) {
  if (x < 0 || x > 1) return NaN;
  const bt = x === 0 || x === 1 ? 0 : Math.exp(gammln(a + b) - gammln(a) - gammln(b) + a * Math.log(x) + b * Math.log(1 - x));
  if (x < (a + 1) / (a + b + 2)) return bt * betacf(a, b, x) / a;
  return 1 - bt * betacf(b, a, 1 - x) / b;
}
function pearson(x, y) {
  const n = Math.min(x.length, y.length);
  if (n < 2) return NaN;
  let sx = 0, sy = 0;
  for (let i = 0; i < n; i++) {
    sx += x[i];
    sy += y[i];
  }
  const mx = sx / n, my = sy / n;
  let num = 0, dx2 = 0, dy2 = 0;
  for (let i = 0; i < n; i++) {
    const dx = x[i] - mx;
    const dy = y[i] - my;
    num += dx * dy;
    dx2 += dx * dx;
    dy2 += dy * dy;
  }
  const den = Math.sqrt(dx2 * dy2);
  return den === 0 ? 0 : num / den;
}
function rankArray(arr) {
  const indexed = arr.map((v, i2) => ({ v, i: i2 })).sort((a, b) => a.v - b.v);
  const ranks = new Array(arr.length);
  let i = 0;
  while (i < indexed.length) {
    let j = i;
    while (j + 1 < indexed.length && indexed[j + 1].v === indexed[i].v) j++;
    const avgRank = (i + j) / 2 + 1;
    for (let k = i; k <= j; k++) ranks[indexed[k].i] = avgRank;
    i = j + 1;
  }
  return ranks;
}
function spearman(x, y) {
  return pearson(rankArray(x), rankArray(y));
}
function kendallTau(x, y) {
  const n = Math.min(x.length, y.length);
  if (n < 2) return NaN;
  let concordant = 0, discordant = 0;
  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      const dx = x[i] - x[j];
      const dy = y[i] - y[j];
      if (dx * dy > 0) concordant++;
      else if (dx * dy < 0) discordant++;
    }
  }
  return (concordant - discordant) / (0.5 * n * (n - 1));
}
var StatisticsCoefficients_default = { gammln, betacf, betai, pearson, spearman, kendallTau };

// src/algorithms/math/statistics/StatisticAlgorithm.js
var StatisticAlgorithm_exports = {};
__export(StatisticAlgorithm_exports, {
  correlationAnalysis: () => correlationAnalysis,
  crispnessIndex: () => crispnessIndex,
  crossTabulation: () => crossTabulation,
  default: () => StatisticAlgorithm_default,
  kappaIndex: () => kappaIndex,
  pairedTTest: () => pairedTTest,
  unpairedTTest: () => unpairedTTest
});
function collectPairs(gridA, gridB) {
  if (!isSpatiallyConsistentWith(gridA, gridB)) {
    throw new Error("I raster di input devono avere la stessa estensione e risoluzione.");
  }
  const a = [], b = [];
  for (let i = 0; i < gridA.data.length; i++) {
    const va = gridA.data[i];
    const vb = gridB.data[i];
    if (!gridA.isNoData(va) && !gridB.isNoData(vb)) {
      a.push(va);
      b.push(vb);
    }
  }
  return { a, b };
}
function crossTabulation(gridA, gridB) {
  const { a, b } = collectPairs(gridA, gridB);
  const classesA = Array.from(new Set(a)).sort((x, y) => x - y);
  const classesB = Array.from(new Set(b)).sort((x, y) => x - y);
  const idxA = new Map(classesA.map((v, i) => [v, i]));
  const idxB = new Map(classesB.map((v, i) => [v, i]));
  const matrix = Array.from({ length: classesA.length }, () => new Array(classesB.length).fill(0));
  for (let i = 0; i < a.length; i++) {
    matrix[idxA.get(a[i])][idxB.get(b[i])]++;
  }
  return { classesA, classesB, matrix, total: a.length };
}
function kappaIndex(gridA, gridB) {
  const { classesA, classesB, matrix, total } = crossTabulation(gridA, gridB);
  const all = Array.from(/* @__PURE__ */ new Set([...classesA, ...classesB])).sort((x, y) => x - y);
  const idxA = new Map(classesA.map((v, i) => [v, i]));
  const idxB = new Map(classesB.map((v, i) => [v, i]));
  let po = 0, pe = 0;
  for (const cls of all) {
    const r = idxA.get(cls);
    const c = idxB.get(cls);
    if (r !== void 0 && c !== void 0) po += matrix[r][c];
    const rowSum = r !== void 0 ? matrix[r].reduce((s, v) => s + v, 0) : 0;
    const colSum = c !== void 0 ? matrix.reduce((s, row) => s + row[c], 0) : 0;
    pe += rowSum / total * (colSum / total);
  }
  const Po = total > 0 ? po / total : 0;
  const kappa = 1 - pe !== 0 ? (Po - pe) / (1 - pe) : 1;
  return { kappa, overallAccuracy: Po, expectedAgreement: pe, total };
}
function pairedTTest(gridA, gridB) {
  const { a, b } = collectPairs(gridA, gridB);
  const n = a.length;
  if (n < 2) throw new Error("Servono almeno 2 coppie valide per il test t.");
  const diffs = a.map((v, i) => v - b[i]);
  const meanDiff = mean(diffs);
  const sdDiff = stdDev(diffs, true);
  const se = sdDiff / Math.sqrt(n);
  const t = se !== 0 ? meanDiff / se : 0;
  const df = n - 1;
  const pValue = betai(0.5 * df, 0.5, df / (df + t * t));
  return { n, df, meanDiff, sdDiff, tStatistic: t, pValue };
}
function unpairedTTest(gridA, gridB) {
  const a = [], b = [];
  for (const v of gridA.data) if (!gridA.isNoData(v)) a.push(v);
  for (const v of gridB.data) if (!gridB.isNoData(v)) b.push(v);
  const na = a.length, nb = b.length;
  const ma = mean(a), mb = mean(b);
  const va = variance(a, true), vb = variance(b, true);
  const se = Math.sqrt(va / na + vb / nb);
  const t = se !== 0 ? (ma - mb) / se : 0;
  const num = Math.pow(va / na + vb / nb, 2);
  const den = Math.pow(va / na, 2) / (na - 1) + Math.pow(vb / nb, 2) / (nb - 1);
  const df = den !== 0 ? num / den : na + nb - 2;
  const pValue = betai(0.5 * df, 0.5, df / (df + t * t));
  return { na, nb, meanA: ma, meanB: mb, varA: va, varB: vb, df, tStatistic: t, pValue };
}
function crispnessIndex(grid) {
  let imageTotal = 0;
  let imageN = 0;
  for (const v of grid.data) {
    if (!grid.isNoData(v)) {
      imageTotal += v;
      imageN++;
    }
  }
  if (imageN === 0) return { crispness: NaN, mean: NaN };
  const imageAverage = imageTotal / imageN;
  let s = 0;
  for (const v of grid.data) {
    if (!grid.isNoData(v)) s += Math.abs(v - imageAverage);
  }
  return { crispness: s / imageN, mean: imageAverage, count: imageN };
}
function correlationAnalysis(gridA, gridB) {
  const { a, b } = collectPairs(gridA, gridB);
  const r = pearson(a, b);
  return {
    n: a.length,
    pearson: r,
    r2: r * r,
    spearman: spearman(a, b),
    kendallTau: a.length <= 2e3 ? kendallTau(a, b) : NaN
  };
}
var StatisticAlgorithm_default = {
  crossTabulation,
  kappaIndex,
  pairedTTest,
  unpairedTTest,
  crispnessIndex,
  correlationAnalysis
};

// src/algorithms/overlaytools/CropRasterAlgorithm.js
function cropRaster(grid, polygon, mode2 = "clip") {
  const masked = clipRasterToPolygon(grid, polygon, mode2 === "erase");
  if (mode2 === "clip") {
    const cropped = cropToValidData(masked);
    cropped.name = `${grid.name}_clip`;
    return cropped;
  }
  masked.name = `${grid.name}_${mode2}`;
  return masked;
}

// src/algorithms/overlaytools/DataOverlayAlgorithm.js
function overlayRasters(grids, method = "mean") {
  if (!grids || grids.length === 0) throw new Error("Fornire almeno un raster.");
  if (!areSpatiallyConsistent(grids)) {
    throw new Error("Tutti i raster devono avere stessa estensione e risoluzione.");
  }
  const ref = grids[0];
  const out = RasterGrid.like(ref, { name: `overlay_${method}` });
  const total = ref.width * ref.height;
  for (let i = 0; i < total; i++) {
    let min = Infinity, max = -Infinity, sum2 = 0, sumSq = 0, cnt = 0;
    for (let k = 0; k < grids.length; k++) {
      const v = grids[k].data[i];
      if (grids[k].isNoData(v)) continue;
      if (v < min) min = v;
      if (v > max) max = v;
      sum2 += v;
      sumSq += v * v;
      cnt++;
    }
    if (cnt === 0) {
      out.data[i] = ref.noData;
      continue;
    }
    switch (method) {
      case "min":
        out.data[i] = min;
        break;
      case "max":
        out.data[i] = max;
        break;
      case "sum":
        out.data[i] = sum2;
        break;
      case "count":
        out.data[i] = cnt;
        break;
      case "stdDev": {
        const m = sum2 / cnt;
        out.data[i] = Math.sqrt(Math.max(0, sumSq / cnt - m * m));
        break;
      }
      case "mean":
      default:
        out.data[i] = sum2 / cnt;
        break;
    }
  }
  return out;
}

// src/algorithms/overlaytools/SampleAlgorithm.js
function samplePoints(grid, points, { method = "nearest", fieldName = "value", band = 0 } = {}) {
  return points.map((p) => {
    const val = sampleInterpolated(grid, p.x, p.y, method, band);
    return { ...p, [fieldName]: grid.isNoData(val) ? null : val };
  });
}

// src/algorithms/overlaytools/DrapeAlgorithm.js
function drapeCoordinates(dem, coords, { method = "bilinear", zOffset = 0 } = {}) {
  return coords.map((pt) => {
    const val = sampleInterpolated(dem, pt.x, pt.y, method);
    return {
      ...pt,
      z: dem.isNoData(val) ? null : val + zOffset
    };
  });
}

// src/algorithms/overlaytools/MosaicAlgorithm.js
function mosaicRasters(grids, options = {}) {
  if (!grids || grids.length === 0) throw new Error("Fornire almeno un raster.");
  const overlap = options.overlap ?? "mean";
  const resampleMethod = options.resampleMethod ?? "nearest";
  const env = unionEnvelopes(grids);
  const csX = options.cellSizeX ?? Math.min(...grids.map((g) => g.cellSizeX));
  const csY = options.cellSizeY ?? Math.min(...grids.map((g) => g.cellSizeY));
  const noData = grids[0].noData;
  const out = RasterGrid.fromEnvelope(env, csX, {
    cellSizeY: csY,
    noData,
    name: "mosaic",
    crs: grids[0].crs
  });
  const width = out.width;
  const height = out.height;
  const counts = overlap === "mean" ? new Uint16Array(width * height) : null;
  for (let r = 0; r < height; r++) {
    const wy = out.envelope.maxY - (r + 0.5) * csY;
    for (let c = 0; c < width; c++) {
      const wx = out.envelope.minX + (c + 0.5) * csX;
      const idx = r * width + c;
      let acc = noData;
      let cnt = 0;
      for (let k = 0; k < grids.length; k++) {
        const g = grids[k];
        if (wx < g.envelope.minX || wx > g.envelope.maxX || wy < g.envelope.minY || wy > g.envelope.maxY) continue;
        const v = sampleInterpolated(g, wx, wy, resampleMethod);
        if (g.isNoData(v)) continue;
        if (cnt === 0) {
          acc = v;
          cnt = 1;
        } else if (overlap === "first") {
          break;
        } else if (overlap === "last") {
          acc = v;
          cnt++;
        } else if (overlap === "min") {
          if (v < acc) acc = v;
          cnt++;
        } else if (overlap === "max") {
          if (v > acc) acc = v;
          cnt++;
        } else {
          acc += v;
          cnt++;
        }
      }
      if (cnt > 0) {
        out.data[idx] = overlap === "mean" ? acc / cnt : acc;
        if (counts) counts[idx] = cnt;
      }
    }
  }
  return out;
}

// src/algorithms/overlaytools/WeightedLayersAlgorithm.js
function weightedLayers(layers, { mode: mode2 = "sum", scaleMin = 1, scaleMax = 10 } = {}) {
  if (!layers || layers.length === 0) throw new Error("Fornire almeno un layer pesato.");
  const grids = layers.map((l) => l.grid);
  if (!areSpatiallyConsistent(grids)) {
    throw new Error("Tutti i raster devono avere stessa estensione e risoluzione.");
  }
  const ref = grids[0];
  const out = RasterGrid.like(ref, { name: `weighted_${mode2}` });
  const total = ref.width * ref.height;
  const stats = mode2 === "overlay" ? grids.map((g) => g.computeStats()) : null;
  const weightSum = layers.reduce((s, l) => s + l.weight, 0) || 1;
  for (let i = 0; i < total; i++) {
    let anyND = false;
    let acc = 0;
    for (let k = 0; k < layers.length; k++) {
      const { grid, weight } = layers[k];
      const raw = grid.data[i];
      if (grid.isNoData(raw)) {
        anyND = true;
        break;
      }
      if (mode2 === "overlay") {
        const st = stats[k];
        const range = st.max - st.min || 1;
        const norm = scaleMin + (raw - st.min) / range * (scaleMax - scaleMin);
        acc += norm * (weight / weightSum);
      } else {
        acc += raw * weight;
      }
    }
    out.data[i] = anyND ? ref.noData : acc;
  }
  return out;
}

// src/algorithms/overlaytools/ZonalStatisticsAlgorithm.js
function zonalStatisticsByRaster(valueGrid, zoneGrid) {
  if (!isSpatiallyConsistentWith(valueGrid, zoneGrid)) {
    throw new Error("Raster valori e raster zone devono essere spazialmente coerenti.");
  }
  const buckets = /* @__PURE__ */ new Map();
  for (let i = 0; i < valueGrid.data.length; i++) {
    const z = zoneGrid.data[i];
    const v = valueGrid.data[i];
    if (zoneGrid.isNoData(z) || valueGrid.isNoData(v)) continue;
    if (!buckets.has(z)) buckets.set(z, []);
    buckets.get(z).push(v);
  }
  return Array.from(buckets.entries()).sort((a, b) => a[0] - b[0]).map(([zone, values]) => ({ zone, ...summarize(values) }));
}
function zonalStatisticsByPolygons(valueGrid, zones) {
  return zones.map(({ id, polygon }) => {
    const clipped = clipRasterToPolygon(valueGrid, polygon, false);
    const values = [];
    for (let i = 0; i < clipped.data.length; i++) {
      const v = clipped.data[i];
      if (!clipped.isNoData(v)) values.push(v);
    }
    return { zone: id, ...summarize(values) };
  });
}

// src/algorithms/rastercreation/DensityAlgorithm.js
function computeDensity(points, envelope, {
  cellSize = 10,
  radius = 50,
  mode: mode2 = "kernel",
  kernel = "quartic"
} = {}) {
  const out = RasterGrid.fromEnvelope(envelope, cellSize, {
    noData: -9999,
    fillValue: 0,
    name: `density_${mode2}`
  });
  const width = out.width;
  const height = out.height;
  const area = Math.PI * radius * radius;
  const r2 = radius * radius;
  for (let r = 0; r < height; r++) {
    const cy = out.envelope.maxY - (r + 0.5) * cellSize;
    for (let c = 0; c < width; c++) {
      const cx = out.envelope.minX + (c + 0.5) * cellSize;
      let val = 0;
      for (let i = 0; i < points.length; i++) {
        const p = points[i];
        const dx = cx - p.x;
        const dy = cy - p.y;
        const d2 = dx * dx + dy * dy;
        if (d2 > r2) continue;
        const w = p.weight ?? 1;
        if (mode2 === "point") {
          val += w / area;
        } else {
          const u = Math.sqrt(d2) / radius;
          val += w * kernelValue(u, kernel) / area;
        }
      }
      out.data[r * width + c] = val;
    }
  }
  return out;
}

// src/algorithms/rastercreation/interpolation/DelaunayTriangulationUtils.js
function circumcircle(a, b, c) {
  const ax = a.x, ay = a.y;
  const bx = b.x, by = b.y;
  const cx = c.x, cy = c.y;
  const d = 2 * (ax * (by - cy) + bx * (cy - ay) + cx * (ay - by));
  if (Math.abs(d) < 1e-12) return null;
  const a2 = ax * ax + ay * ay;
  const b2 = bx * bx + by * by;
  const c2 = cx * cx + cy * cy;
  const ux = (a2 * (by - cy) + b2 * (cy - ay) + c2 * (ay - by)) / d;
  const uy = (a2 * (cx - bx) + b2 * (ax - cx) + c2 * (bx - ax)) / d;
  const r2 = (ux - ax) ** 2 + (uy - ay) ** 2;
  return { x: ux, y: uy, r2 };
}
function triangulateDelaunay(points) {
  const n = points.length;
  if (n < 3) return [];
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const p of points) {
    if (p.x < minX) minX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.x > maxX) maxX = p.x;
    if (p.y > maxY) maxY = p.y;
  }
  const dx = maxX - minX || 1;
  const dy = maxY - minY || 1;
  const dmax = Math.max(dx, dy);
  const midx = (minX + maxX) * 0.5;
  const midy = (minY + maxY) * 0.5;
  const verts = points.slice();
  const s0 = { x: midx - 20 * dmax, y: midy - dmax, z: 0 };
  const s1 = { x: midx, y: midy + 20 * dmax, z: 0 };
  const s2 = { x: midx + 20 * dmax, y: midy - dmax, z: 0 };
  verts.push(s0, s1, s2);
  let triangles = [{ a: n, b: n + 1, c: n + 2, circle: circumcircle(s0, s1, s2) }];
  for (let i = 0; i < n; i++) {
    const p = verts[i];
    const bad = [];
    const good = [];
    for (const tri of triangles) {
      const c = tri.circle;
      if (c && (p.x - c.x) ** 2 + (p.y - c.y) ** 2 <= c.r2 + 1e-10) {
        bad.push(tri);
      } else {
        good.push(tri);
      }
    }
    const edgeMap = /* @__PURE__ */ new Map();
    const addEdge = (u, v) => {
      const key = u < v ? `${u}_${v}` : `${v}_${u}`;
      if (edgeMap.has(key)) edgeMap.delete(key);
      else edgeMap.set(key, [u, v]);
    };
    for (const t of bad) {
      addEdge(t.a, t.b);
      addEdge(t.b, t.c);
      addEdge(t.c, t.a);
    }
    triangles = good;
    for (const [u, v] of edgeMap.values()) {
      const circle = circumcircle(verts[u], verts[v], verts[i]);
      if (circle) triangles.push({ a: u, b: v, c: i, circle });
    }
  }
  return triangles.filter((t) => t.a < n && t.b < n && t.c < n);
}
function barycentricCoords(px, py, a, b, c) {
  const denom = (b.y - c.y) * (a.x - c.x) + (c.x - b.x) * (a.y - c.y);
  if (Math.abs(denom) < 1e-12) return null;
  const u = ((b.y - c.y) * (px - c.x) + (c.x - b.x) * (py - c.y)) / denom;
  const v = ((c.y - a.y) * (px - c.x) + (a.x - c.x) * (py - c.y)) / denom;
  const w = 1 - u - v;
  return { u, v, w };
}

// src/algorithms/rastercreation/interpolation/DelaunayTriangulationAlgorithm.js
function interpolateDelaunay(points, envelope, { cellSize = 10, method = "linear" } = {}) {
  const out = RasterGrid.fromEnvelope(envelope, cellSize, {
    noData: -9999,
    name: `tin_${method}`
  });
  const width = out.width;
  const height = out.height;
  const tris = triangulateDelaunay(points);
  const env = out.envelope;
  for (const t of tris) {
    const a = points[t.a];
    const b = points[t.b];
    const c = points[t.c];
    const minCol = Math.max(0, Math.floor((Math.min(a.x, b.x, c.x) - env.minX) / cellSize));
    const maxCol = Math.min(width - 1, Math.ceil((Math.max(a.x, b.x, c.x) - env.minX) / cellSize));
    const minRow = Math.max(0, Math.floor((env.maxY - Math.max(a.y, b.y, c.y)) / cellSize));
    const maxRow = Math.min(height - 1, Math.ceil((env.maxY - Math.min(a.y, b.y, c.y)) / cellSize));
    for (let r = minRow; r <= maxRow; r++) {
      const wy = env.maxY - (r + 0.5) * cellSize;
      for (let col = minCol; col <= maxCol; col++) {
        const wx = env.minX + (col + 0.5) * cellSize;
        const bc = barycentricCoords(wx, wy, a, b, c);
        if (!bc || bc.u < -1e-6 || bc.v < -1e-6 || bc.w < -1e-6) continue;
        let z;
        switch (method) {
          case "min":
            z = Math.min(a.z, b.z, c.z);
            break;
          case "max":
            z = Math.max(a.z, b.z, c.z);
            break;
          case "mean":
            z = (a.z + b.z + c.z) / 3;
            break;
          case "nearest": {
            const da = (wx - a.x) ** 2 + (wy - a.y) ** 2;
            const db = (wx - b.x) ** 2 + (wy - b.y) ** 2;
            const dc = (wx - c.x) ** 2 + (wy - c.y) ** 2;
            z = da <= db && da <= dc ? a.z : db <= dc ? b.z : c.z;
            break;
          }
          case "linear":
          default:
            z = bc.u * a.z + bc.v * b.z + bc.w * c.z;
            break;
        }
        out.data[r * width + col] = z;
      }
    }
  }
  return out;
}

// src/algorithms/rastercreation/interpolation/IDWInterpolationAlgorithm.js
function interpolateIDW(points, envelope, {
  cellSize = 10,
  power = 2,
  maxNeighbors = 12,
  radius = Infinity,
  smoothing = 0
} = {}) {
  const out = RasterGrid.fromEnvelope(envelope, cellSize, {
    noData: -9999,
    name: "idw_interp"
  });
  const width = out.width;
  const height = out.height;
  const tree = createSqrEuclidTree(2);
  for (const p of points) tree.addPoint([p.x, p.y], p.z);
  tree.build();
  const useRadius = Number.isFinite(radius);
  for (let r = 0; r < height; r++) {
    const wy = out.envelope.maxY - (r + 0.5) * cellSize;
    for (let c = 0; c < width; c++) {
      const wx = out.envelope.minX + (c + 0.5) * cellSize;
      const neighbors = useRadius ? tree.neighborsWithinRange([wx, wy], radius).sort((a, b) => a.distance - b.distance).slice(0, maxNeighbors) : tree.nearestNeighbor([wx, wy], maxNeighbors).map((n) => ({ ...n, distance: Math.sqrt(n.distance) }));
      if (neighbors.length === 0) continue;
      let num = 0, den = 0;
      let exact = null;
      for (const n of neighbors) {
        const d = Math.sqrt(n.distance * n.distance + smoothing * smoothing);
        if (d < 1e-12) {
          exact = n.value;
          break;
        }
        const w = 1 / Math.pow(d, power);
        num += w * n.value;
        den += w;
      }
      out.data[r * width + c] = exact !== null ? exact : den > 0 ? num / den : out.noData;
    }
  }
  return out;
}

// src/algorithms/rastercreation/interpolation/NearestNeighbourAlgorithm.js
function interpolateNearestNeighbour(points, envelope, { cellSize = 10, maxDistance = Infinity } = {}) {
  const out = RasterGrid.fromEnvelope(envelope, cellSize, {
    noData: -9999,
    name: "nn_interp"
  });
  const width = out.width;
  const height = out.height;
  const tree = createSqrEuclidTree(2);
  for (const p of points) tree.addPoint([p.x, p.y], p.z);
  tree.build();
  const maxD2 = Number.isFinite(maxDistance) ? maxDistance * maxDistance : Infinity;
  for (let r = 0; r < height; r++) {
    const wy = out.envelope.maxY - (r + 0.5) * cellSize;
    for (let c = 0; c < width; c++) {
      const wx = out.envelope.minX + (c + 0.5) * cellSize;
      const nn = tree.nearestNeighbor([wx, wy], 1)[0];
      if (nn && nn.distance <= maxD2) {
        out.data[r * width + c] = nn.value;
      }
    }
  }
  return out;
}

// src/algorithms/rastercreation/interpolation/SplineInterpolationAlgorithm.js
function tpsKernel(r2, tension = 0) {
  if (r2 <= 1e-12) return tension;
  return r2 * Math.log(Math.sqrt(r2));
}
function interpolateTPS(points, envelope, { cellSize = 10, regularization = 0.01, maxPoints = 500 } = {}) {
  const n = points.length;
  if (n < 3) throw new Error("Servono almeno 3 punti per Thin-Plate Spline.");
  if (n > maxPoints) {
    throw new Error(
      `TPS riceve ${n} punti (limite di sicurezza ${maxPoints}, complessit\xE0 O(n\xB3)). Usa IDW o Delaunay per campioni pi\xF9 grandi oppure aumenta maxPoints in un Web Worker.`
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
  if (!coeffs) throw new Error("Sistema TPS singolare: verificare presenza di punti duplicati o collineari.");
  const out = RasterGrid.fromEnvelope(envelope, cellSize, {
    noData: -9999,
    name: "tps_interp"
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

// src/algorithms/terrain/bandArithmetics/BandArithmeticIndicesAlgorithm.js
function computeSpectralIndex(indexName, bands) {
  const ref = Object.values(bands).find(Boolean);
  if (!ref) throw new Error("Fornire almeno una banda raster.");
  const out = RasterGrid.like(ref, { name: `index_${indexName}` });
  const total = ref.width * ref.height;
  const get = (grid, i) => grid ? grid.data[i] : NaN;
  const nd = (grid, v) => !grid || grid.isNoData(v);
  for (let i = 0; i < total; i++) {
    const r = get(bands.red, i);
    const g = get(bands.green, i);
    const b = get(bands.blue, i);
    const n = get(bands.nir, i);
    const re = get(bands.redEdge, i);
    const sw = get(bands.swir, i);
    let res = NaN;
    switch (indexName.toUpperCase()) {
      case "NDVI":
        if (!nd(bands.nir, n) && !nd(bands.red, r)) res = (n - r) / (n + r);
        break;
      case "GNDVI":
        if (!nd(bands.nir, n) && !nd(bands.green, g)) res = (n - g) / (n + g);
        break;
      case "TDVI":
        if (!nd(bands.nir, n) && !nd(bands.red, r)) {
          res = 1.5 * ((n - r) / Math.sqrt(n * n + r + 0.5));
        }
        break;
      case "EVI":
        if (!nd(bands.nir, n) && !nd(bands.red, r) && !nd(bands.blue, b)) {
          res = 2.5 * ((n - r) / (n + 6 * r - 7.5 * b + 1));
        }
        break;
      case "GARI":
        if (!nd(bands.nir, n) && !nd(bands.green, g) && !nd(bands.blue, b) && !nd(bands.red, r)) {
          const y = 1.7 * (b - r);
          res = (n - (g - y)) / (n + (g - y));
        }
        break;
      case "VARI":
        if (!nd(bands.green, g) && !nd(bands.red, r) && !nd(bands.blue, b)) {
          res = (g - r) / (g + r - b);
        }
        break;
      case "CIG":
        if (!nd(bands.nir, n) && !nd(bands.green, g) && g !== 0) res = n / g - 1;
        break;
      case "CIRE":
        if (!nd(bands.nir, n) && !nd(bands.redEdge, re) && re !== 0) res = n / re - 1;
        break;
      case "MSAVI2":
        if (!nd(bands.nir, n) && !nd(bands.red, r)) {
          const disc = (2 * n + 1) ** 2 - 8 * (n - r);
          res = disc >= 0 ? 0.5 * (2 * n + 1 - Math.sqrt(disc)) : NaN;
        }
        break;
      case "MTVI2":
        if (!nd(bands.nir, n) && !nd(bands.red, r) && !nd(bands.green, g)) {
          const num = 1.5 * (1.2 * (n - g) - 2.5 * (r - g));
          const den = Math.sqrt((2 * n + 1) ** 2 - (6 * n - 5 * Math.sqrt(Math.max(0, r))) - 0.5);
          res = num / den;
        }
        break;
      case "NDWI":
        if (!nd(bands.green, g) && !nd(bands.nir, n)) res = (g - n) / (g + n);
        break;
      case "OSAVI":
        if (!nd(bands.nir, n) && !nd(bands.red, r)) res = (n - r) / (n + r + 0.16);
        break;
      case "BAI":
        if (!nd(bands.red, r) && !nd(bands.nir, n)) {
          res = 1 / ((0.1 - r) ** 2 + (0.06 - n) ** 2);
        }
        break;
      case "CM":
        if (!nd(bands.swir, sw) && !nd(bands.red, r) && r !== 0) res = sw / r;
        break;
      default:
        throw new Error(`Indice spettrale non supportato: ${indexName}`);
    }
    out.data[i] = Number.isFinite(res) ? res : ref.noData;
  }
  return out;
}

// src/algorithms/terrain/derivates/LocalMorphometryAlgorithm.js
function computeLocalMorphometry(dem, { parameter = "planCurv", radius = 1 } = {}) {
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
      const r2 = 2 * a;
      const t2 = 2 * b;
      const s = cc;
      const p = d;
      const q = e;
      const G = p * p + q * q;
      const K = 1 + G;
      let val = dem.noData;
      switch (parameter) {
        case "slope":
          val = Math.atan(Math.sqrt(G)) * RAD_TO_DEG;
          break;
        case "aspect": {
          let asp = Math.PI / 2 - Math.atan2(q, -p);
          if (asp < 0) asp += 2 * Math.PI;
          val = G < 1e-12 ? -1 : asp * RAD_TO_DEG;
          break;
        }
        case "profileCurv":
          val = G < 1e-12 ? 0 : -(r2 * p * p + 2 * s * p * q + t2 * q * q) / (G * Math.pow(K, 1.5));
          break;
        case "planCurv":
          val = G < 1e-12 ? 0 : -(r2 * q * q - 2 * s * p * q + t2 * p * p) / Math.pow(G, 1.5);
          break;
        case "tangentialCurv":
          val = G < 1e-12 ? 0 : -(r2 * q * q - 2 * s * p * q + t2 * p * p) / (G * Math.sqrt(K));
          break;
        case "meanCurv":
          val = -((1 + q * q) * r2 - 2 * p * q * s + (1 + p * p) * t2) / (2 * Math.pow(K, 1.5));
          break;
        case "gaussianCurv":
          val = (r2 * t2 - s * s) / (K * K);
          break;
        case "maxCurv": {
          const H = -((1 + q * q) * r2 - 2 * p * q * s + (1 + p * p) * t2) / (2 * Math.pow(K, 1.5));
          const Kg = (r2 * t2 - s * s) / (K * K);
          val = H + Math.sqrt(Math.max(0, H * H - Kg));
          break;
        }
        case "minCurv": {
          const H = -((1 + q * q) * r2 - 2 * p * q * s + (1 + p * p) * t2) / (2 * Math.pow(K, 1.5));
          const Kg = (r2 * t2 - s * s) / (K * K);
          val = H - Math.sqrt(Math.max(0, H * H - Kg));
          break;
        }
        case "unsphericity": {
          const H = -((1 + q * q) * r2 - 2 * p * q * s + (1 + p * p) * t2) / (2 * Math.pow(K, 1.5));
          const Kg = (r2 * t2 - s * s) / (K * K);
          val = Math.sqrt(Math.max(0, H * H - Kg));
          break;
        }
        case "rotor":
          val = G < 1e-12 ? 0 : ((p * p - q * q) * s - p * q * (r2 - t2)) / Math.pow(G, 1.5);
          break;
        case "ringCurv":
          val = G < 1e-12 ? 0 : Math.pow((p * p - q * q) * s - p * q * (r2 - t2), 2) / (Math.pow(G, 3) * K);
          break;
        case "accumulationCurv": {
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

// src/algorithms/terrain/derivates/RealAreaAlgorithm.js
function computeRealArea(dem) {
  const slopeRad = computeSlope(dem, { method: "horn", units: "radians" });
  const out = RasterGrid.like(dem, { name: `${dem.name}_real_area` });
  const cellArea2D = Math.abs(dem.cellSizeX * dem.cellSizeY);
  let totalArea2D = 0;
  let totalArea3D = 0;
  for (let i = 0; i < dem.data.length; i++) {
    const s = slopeRad.data[i];
    if (slopeRad.isNoData(s)) continue;
    const cosS = Math.max(1e-6, Math.cos(s));
    const a3d = cellArea2D / cosS;
    out.data[i] = a3d;
    totalArea2D += cellArea2D;
    totalArea3D += a3d;
  }
  return {
    realAreaGrid: out,
    totalArea2D,
    totalArea3D,
    ratio: totalArea2D > 0 ? totalArea3D / totalArea2D : 1
  };
}

// src/algorithms/terrain/landformclassification/LandformClassificationAlgorithm.js
var LandformClassificationAlgorithm_exports = {};
__export(LandformClassificationAlgorithm_exports, {
  classifyDikau1989: () => classifyDikau1989,
  classifyHerrington2000: () => classifyHerrington2000,
  classifyLandform: () => classifyLandform,
  classifyModLindsay: () => classifyModLindsay,
  classifyPennock1987: () => classifyPennock1987,
  classifyWood1996: () => classifyWood1996,
  default: () => LandformClassificationAlgorithm_default
});
function classifyWood1996(dem, { radius = 1, slopeTol = 1, curvTol = 1e-3 } = {}) {
  const slope = computeLocalMorphometry(dem, { parameter: "slope", radius });
  const maxC = computeLocalMorphometry(dem, { parameter: "maxCurv", radius });
  const minC = computeLocalMorphometry(dem, { parameter: "minCurv", radius });
  const plan = computeLocalMorphometry(dem, { parameter: "planCurv", radius });
  const out = RasterGrid.like(dem, { name: `${dem.name}_wood` });
  for (let i = 0; i < dem.data.length; i++) {
    const s = slope.data[i];
    if (slope.isNoData(s)) continue;
    const mx = maxC.data[i];
    const mn = minC.data[i];
    const pl = plan.data[i];
    let cls = 6;
    if (s > slopeTol) {
      if (pl > curvTol) cls = 4;
      else if (pl < -curvTol) cls = 2;
      else cls = 6;
    } else {
      if (mx > curvTol && mn > curvTol) cls = 5;
      else if (mx > curvTol && mn < -curvTol) cls = 3;
      else if (mx < -curvTol && mn < -curvTol) cls = 1;
      else if (mx > curvTol) cls = 4;
      else if (mn < -curvTol) cls = 2;
      else cls = 6;
    }
    out.data[i] = cls;
  }
  return out;
}
function classifyDikau1989(dem, { radius = 1, curvTol = 1e-4 } = {}) {
  const plan = computeLocalMorphometry(dem, { parameter: "planCurv", radius });
  const prof = computeLocalMorphometry(dem, { parameter: "profileCurv", radius });
  const out = RasterGrid.like(dem, { name: `${dem.name}_dikau` });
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
function classifyPennock1987(dem, { radius = 1, slopeTol = 3, planTol = 0.1, profTol = 0.1 } = {}) {
  const slope = computeLocalMorphometry(dem, { parameter: "slope", radius });
  const plan = computeLocalMorphometry(dem, { parameter: "planCurv", radius });
  const prof = computeLocalMorphometry(dem, { parameter: "profileCurv", radius });
  const out = RasterGrid.like(dem, { name: `${dem.name}_pennock` });
  for (let i = 0; i < dem.data.length; i++) {
    const s = slope.data[i];
    const pl = plan.data[i];
    const pr = prof.data[i];
    if (slope.isNoData(s) || plan.isNoData(pl) || prof.isNoData(pr)) continue;
    if (s <= slopeTol) {
      out.data[i] = 7;
      continue;
    }
    const div = pl >= planTol;
    const conv = pl <= -planTol;
    if (pr >= profTol) out.data[i] = div ? 1 : conv ? 2 : 1;
    else if (pr <= -profTol) out.data[i] = div ? 5 : conv ? 6 : 5;
    else out.data[i] = div ? 3 : conv ? 4 : 3;
  }
  return out;
}
function classifyHerrington2000(dem, options = {}) {
  return classifyWood1996(dem, {
    radius: options.radius ?? 2,
    slopeTol: options.slopeTol ?? 2,
    curvTol: options.curvTol ?? 5e-4
  });
}
function classifyModLindsay(dem, { radius = 1, threshold = 0 } = {}) {
  const w = dem.width;
  const h = dem.height;
  const out = RasterGrid.like(dem, { name: `${dem.name}_lindsay` });
  const pairs = [
    [[-radius, 0], [radius, 0]],
    [[0, -radius], [0, radius]],
    [[-radius, -radius], [radius, radius]],
    [[-radius, radius], [radius, -radius]]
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
      if (lowerPairs >= 4) out.data[r * w + c] = 2;
      else if (lowerPairs >= 2) out.data[r * w + c] = 1;
      else if (higherPairs >= 4) out.data[r * w + c] = 5;
      else if (higherPairs >= 2) out.data[r * w + c] = 4;
      else out.data[r * w + c] = 3;
    }
  }
  return out;
}
function classifyLandform(dem, method = "wood", options = {}) {
  switch (method.toLowerCase()) {
    case "dikau":
      return classifyDikau1989(dem, options);
    case "pennock":
      return classifyPennock1987(dem, options);
    case "herrington":
      return classifyHerrington2000(dem, options);
    case "lindsay":
      return classifyModLindsay(dem, options);
    case "wood":
    default:
      return classifyWood1996(dem, options);
  }
}
var LandformClassificationAlgorithm_default = {
  classifyLandform,
  classifyWood1996,
  classifyDikau1989,
  classifyPennock1987,
  classifyHerrington2000,
  classifyModLindsay
};

// src/algorithms/terrain/landformclassification/WeissClassificationAlgorithm.js
function standardize(grid) {
  const st = grid.computeStats();
  const sd = st.stdDev || 1;
  const out = RasterGrid.like(grid, { name: `${grid.name}_z` });
  for (let i = 0; i < grid.data.length; i++) {
    const v = grid.data[i];
    if (!grid.isNoData(v)) out.data[i] = (v - st.mean) / sd;
  }
  return out;
}
function classifyWeiss6(dem, { radius = 3, flatSlopeDeg = 5 } = {}) {
  const tpiZ = standardize(topographicPositionIndex(dem, radius));
  const slope = computeSlope(dem, { units: "degrees" });
  const out = RasterGrid.like(dem, { name: `${dem.name}_weiss6` });
  for (let i = 0; i < dem.data.length; i++) {
    const t = tpiZ.data[i];
    const s = slope.data[i];
    if (tpiZ.isNoData(t) || slope.isNoData(s)) continue;
    if (t > 1) out.data[i] = 6;
    else if (t > 0.5) out.data[i] = 5;
    else if (t >= -0.5) out.data[i] = s <= flatSlopeDeg ? 3 : 4;
    else if (t >= -1) out.data[i] = 2;
    else out.data[i] = 1;
  }
  return out;
}
function classifyWeiss10(dem, { smallRadius = 2, largeRadius = 8, flatSlopeDeg = 5 } = {}) {
  const sZ = standardize(topographicPositionIndex(dem, smallRadius));
  const lZ = standardize(topographicPositionIndex(dem, largeRadius));
  const slope = computeSlope(dem, { units: "degrees" });
  const out = RasterGrid.like(dem, { name: `${dem.name}_weiss10` });
  for (let i = 0; i < dem.data.length; i++) {
    const st = sZ.data[i];
    const lt = lZ.data[i];
    const sl = slope.data[i];
    if (sZ.isNoData(st) || lZ.isNoData(lt) || slope.isNoData(sl)) continue;
    if (st <= -1 && lt <= -1) out.data[i] = 1;
    else if (st <= -1 && lt > -1 && lt < 1) out.data[i] = 2;
    else if (st <= -1 && lt >= 1) out.data[i] = 3;
    else if (st > -1 && st < 1 && lt <= -1) out.data[i] = 4;
    else if (st > -1 && st < 1 && lt > -1 && lt < 1) {
      out.data[i] = sl <= flatSlopeDeg ? 5 : 6;
    } else if (st > -1 && st < 1 && lt >= 1) out.data[i] = 7;
    else if (st >= 1 && lt <= -1) out.data[i] = 8;
    else if (st >= 1 && lt > -1 && lt < 1) out.data[i] = 9;
    else out.data[i] = 10;
  }
  return out;
}

// src/algorithms/terrain/tools/HypsometricAlgorithm.js
function computeHypsometry(dem, { bins = 50 } = {}) {
  const stats = dem.computeStats();
  if (!Number.isFinite(stats.min) || stats.count === 0) {
    throw new Error("DEM privo di celle valide.");
  }
  const range = stats.max - stats.min || 1;
  const counts = new Float64Array(bins);
  const cellArea = Math.abs(dem.cellSizeX * dem.cellSizeY);
  for (let i = 0; i < dem.data.length; i++) {
    const z = dem.data[i];
    if (dem.isNoData(z)) continue;
    let b = Math.floor((z - stats.min) / range * bins);
    if (b >= bins) b = bins - 1;
    if (b < 0) b = 0;
    counts[b]++;
  }
  const curve = [];
  let cumAbove = 0;
  let integral = 0;
  for (let b = bins - 1; b >= 0; b--) {
    cumAbove += counts[b];
    const relArea = cumAbove / stats.count;
    const elev = stats.min + (b + 0.5) / bins * range;
    const relElev = (elev - stats.min) / range;
    curve.push({ elevation: elev, relativeElevation: relElev, areaAbove: cumAbove * cellArea, relativeArea: relArea });
    integral += relElev * (counts[b] / stats.count);
  }
  const area = computeRealArea(dem);
  const slopeStats = computeSlope(dem, { units: "degrees" }).computeStats();
  return {
    minElevation: stats.min,
    maxElevation: stats.max,
    meanElevation: stats.mean,
    elevationRelief: range,
    hypsometricIntegral: integral,
    area2D: area.totalArea2D,
    area3D: area.totalArea3D,
    areaRatio: area.ratio,
    slope: {
      min: slopeStats.min,
      mean: slopeStats.mean,
      max: slopeStats.max
    },
    curve
  };
}

// src/index.js
var VERSION = "1.0.0";
export {
  BooleanBitArray2D,
  DIR_ARCGIS,
  DIR_DEGREE,
  DIR_DX,
  DIR_DY,
  DIR_OPPOSITE,
  DIR_QGIS,
  DataUtils_exports as DataUtils,
  HydroCell,
  ImportRasterDataAlgorithm_exports as ImportRasterData,
  KdTree,
  LASReader,
  LandformClassificationAlgorithm_exports as LandformClassification,
  LinearRegression,
  MathUtils,
  MinHeap,
  PriorityGridCell,
  RasterGrid,
  RasterLayer,
  RasterUtils_exports as RasterUtils,
  StatisticAlgorithm_exports as StatisticAlgorithm,
  StatisticsCoefficients_exports as StatisticsCoefficients,
  StatisticsMath_exports as StatisticsMath,
  stats_exports as StatsCore,
  StringUtils,
  TC_EQUATIONS,
  TopographicIndicesAlgorithm_exports as TopographicIndices,
  VERSION,
  VectorUtils_exports as VectorUtils,
  WorldGridConverter,
  barycentricCoords,
  buildEqualIntervalRules,
  buildQuantileRules,
  classifyLandform,
  classifyModLindsay,
  classifyWeiss10,
  classifyWeiss6,
  compileExpression,
  computeAspect,
  computeCostAnalysis,
  computeCostPathway,
  computeDensity,
  computeDistances,
  computeDownslopeDirs,
  computeFlowAccumD8,
  computeFlowAccumMFD,
  computeFlowDirection,
  computeFlowDistance,
  computeHillShade,
  computeHydrologicIndices,
  computeHypsometry,
  computeIsochrones,
  computeLocalMorphometry,
  computeMultipleViewshed,
  computeRealArea,
  computeSlope,
  computeSpectralIndex,
  computeViewshed,
  computeWatersheds,
  computeWindowDerivatives,
  createChamferTree,
  createChebyshevTree,
  createColourComposite,
  createManhattanTree,
  createSqrEuclidTree,
  createTypedArray,
  createWeightedSqrEuclidTree,
  cropRaster,
  cropToValidData,
  distanceToAllOutlets,
  distanceToOutlet,
  distancesToChannelNetwork,
  drapeCoordinates,
  evaluateRasterAlgebra,
  extractByOutlets,
  extractChannelNetwork,
  findMainStream,
  findOutletsAndSinks,
  focalStatistics,
  forEachWindow3x3,
  gaussianBlur2D,
  gaussianSmooth,
  getGridCoordsFromWorldCoords,
  getNeighborDistances,
  getWorldCoordsFromGridCoords,
  importLASCloud,
  interpolateDelaunay,
  interpolateIDW,
  interpolateNearestNeighbour,
  interpolateTPS,
  invertMatrix,
  leastSquaresSmooth,
  makeGaussianKernel1D,
  meanSmooth,
  mosaicRasters,
  overlayRasters,
  parseCloudASCII,
  parseReclassCSV,
  readValidWindow3x3,
  reclassify,
  reconditionDEM,
  removeHoles,
  removeSinks,
  resampleExtension,
  resampleResolution,
  resolveFlatsGarbrechtMartz,
  sampleInterpolated,
  samplePoints,
  scaleRaster,
  snapPourPoints,
  solveLeastSquares,
  solveLinearSystem,
  splitColourComposite,
  timeOfConcentration,
  traverseUpstream,
  triangulateDelaunay,
  watershedsByRivers,
  weightedLayers,
  zonalStatisticsByPolygons,
  zonalStatisticsByRaster
};
