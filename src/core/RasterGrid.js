/**
 * RasterGrid — Struttura dati raster leggera compatibile con MaculGIS.
 * Sostituisce org.openjump.core.rasterimage.RasterImageLayer e Sextante RasterLayerWrapper.
 *
 * Un'istanza può essere costruita da array tipizzati (Float32Array / Float64Array / Int32Array / Uint8Array)
 * o adattata da un oggetto raster MaculGIS tramite `RasterGrid.fromMaculGIS(layer)`.
 *
 * Convenzione coordinate:
 *  - row = 0 è la riga superiore (maxY / North)
 *  - col = 0 è la colonna sinistra (minX / West)
 *  - index = row * width + col
 */
export class RasterGrid {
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
    name = 'raster',
    crs = null,
    dataType = 'float32',
    fillValue = NaN,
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
      maxY: envelope.maxY,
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
    return new RasterGrid({
      width: overrides.width ?? source.width,
      height: overrides.height ?? source.height,
      envelope: overrides.envelope ?? source.envelope,
      noData: overrides.noData ?? source.noData,
      bands: overrides.bands ?? 1,
      name: overrides.name ?? `${source.name}_out`,
      crs: overrides.crs ?? source.crs,
      dataType: overrides.dataType ?? 'float32',
      fillValue: overrides.fillValue ?? (overrides.noData ?? source.noData),
      data: overrides.data ?? null,
      bandData: overrides.bandData ?? null,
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
      minY: envelope.maxY - height * csY,
    };
    return new RasterGrid({
      width,
      height,
      envelope: alignedEnv,
      noData: options.noData ?? -9999,
      fillValue: options.fillValue,
      name: options.name ?? 'raster',
      crs: options.crs ?? null,
      dataType: options.dataType ?? 'float32',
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
    const dataType = options.dataType ?? 'float32';
    const data = createTypedArray(dataType, width * height);
    for (let r = 0; r < height; r++) {
      const row = matrix[r];
      for (let c = 0; c < width; c++) {
        data[r * width + c] = row[c];
      }
    }
    return new RasterGrid({
      width,
      height,
      data,
      envelope,
      noData: options.noData ?? -9999,
      name: options.name ?? 'raster',
      crs: options.crs ?? null,
      dataType,
    });
  }

  /**
   * Adattatore generico per layer raster nativi MaculGIS (senza accoppiamento diretto).
   * @param {object} layer Oggetto con width/height (o cols/rows), data (o getBand(b)), envelope/bounds, noData.
   * @returns {RasterGrid}
   */
  static fromMaculGIS(layer) {
    if (layer instanceof RasterGrid) return layer;
    const width = layer.width ?? layer.cols ?? layer.ncols;
    const height = layer.height ?? layer.rows ?? layer.nrows;
    const envelope = layer.envelope ?? {
      minX: layer.minX ?? layer.bounds?.minX ?? 0,
      minY: layer.minY ?? layer.bounds?.minY ?? 0,
      maxX: layer.maxX ?? layer.bounds?.maxX ?? width,
      maxY: layer.maxY ?? layer.bounds?.maxY ?? height,
    };
    const bandData = Array.isArray(layer.bandData)
      ? layer.bandData
      : Array.isArray(layer.bandsData)
        ? layer.bandsData
        : null;
    return new RasterGrid({
      width,
      height,
      data: layer.data ?? (typeof layer.getBand === 'function' ? layer.getBand(0) : null),
      bandData,
      bands: layer.bands ?? bandData?.length ?? 1,
      envelope,
      noData: layer.noData ?? layer.noDataValue ?? -9999,
      name: layer.name ?? 'maculgis_raster',
      crs: layer.crs ?? layer.epsg ?? null,
      dataType: layer.dataType ?? 'float32',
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
    return new RasterGrid({
      width: this.width,
      height: this.height,
      data: copyData,
      bandData: copyBands,
      bands: this.bands,
      envelope: { ...this.envelope },
      noData: this.noData,
      name: this.name,
      crs: this.crs,
      dataType: this.dataType,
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
    let sum = 0;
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
      sum += v;
      sumSq += v * v;
      count++;
    }
    if (count === 0) {
      return { min: NaN, max: NaN, mean: NaN, stdDev: NaN, variance: NaN, sum: 0, count: 0, noDataCount };
    }
    const mean = sum / count;
    const variance = Math.max(0, sumSq / count - mean * mean);
    return { min, max, mean, stdDev: Math.sqrt(variance), variance, sum, count, noDataCount };
  }
}

/**
 * Crea un TypedArray del tipo richiesto.
 * @param {string} dataType
 * @param {number|number[]} lengthOrData
 */
export function createTypedArray(dataType, lengthOrData) {
  switch (dataType) {
    case 'float64':
      return new Float64Array(lengthOrData);
    case 'int32':
      return new Int32Array(lengthOrData);
    case 'uint16':
      return new Uint16Array(lengthOrData);
    case 'uint8':
      return new Uint8Array(lengthOrData);
    case 'float32':
    default:
      return new Float32Array(lengthOrData);
  }
}

export default RasterGrid;
