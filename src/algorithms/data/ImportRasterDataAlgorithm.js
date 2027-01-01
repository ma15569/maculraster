/**
 * ImportRasterDataAlgorithm.js
 * Porting di org.openjump.core.rasterimage.algorithms.data.ImportRasterDataAlgorithm
 * Parser puri JavaScript per formati raster testuali e binari non GeoTIFF:
 *  - ESRI Arc/Info ASCII Grid (.asc)
 *  - Surfer ASCII Grid (.grd)
 *  - GRASS ASCII Grid (.txt)
 *  - ESRI Float (.flt + .hdr)
 *  - SRTM HGT (.hgt 1°x1° int16 big-endian)
 *
 * NOTA: I file GeoTIFF e le immagini standard sono gestiti nativamente da MaculGIS.
 */
import { RasterGrid } from '../../core/RasterGrid.js';
import { splitLines } from '../../utils/StringUtils.js';

/**
 * Parser ESRI Arc/Info ASCII Grid (.asc).
 * @param {string} text
 * @param {string} [name='asc_raster']
 * @returns {RasterGrid}
 */
export function parseArcASCIIGrid(text, name = 'asc_raster') {
  const lines = splitLines(text).filter((l) => l.trim().length > 0);
  const header = {};
  let dataStart = 0;

  for (let i = 0; i < Math.min(10, lines.length); i++) {
    const tokens = lines[i].trim().split(/\s+/);
    const key = tokens[0].toLowerCase();
    if (['ncols', 'nrows', 'xllcorner', 'yllcorner', 'xllcenter', 'yllcenter', 'cellsize', 'nodata_value'].includes(key)) {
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
    name,
  });
}

/**
 * Parser Surfer ASCII Grid (DSAA .grd).
 */
export function parseSurferASCIIGrid(text, name = 'surfer_grid') {
  const lines = splitLines(text).filter((l) => l.trim().length > 0);
  if (lines[0]?.trim().toUpperCase() !== 'DSAA') {
    throw new Error('Header Surfer DSAA non valido.');
  }
  const [width, height] = lines[1].trim().split(/\s+/).map(Number);
  const [minX, maxX] = lines[2].trim().split(/\s+/).map(Number);
  const [minY, maxY] = lines[3].trim().split(/\s+/).map(Number);
  const noData = 1.70141e38;
  const data = new Float32Array(width * height);
  const tokens = [];
  for (let i = 5; i < lines.length; i++) {
    tokens.push(...lines[i].trim().split(/\s+/));
  }
  // Surfer ASCII memorizza dalla riga inferiore (sud) a quella superiore (nord)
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
    name,
  });
}

/**
 * Parser GRASS ASCII Grid.
 */
export function parseGrassASCIIGrid(text, name = 'grass_grid') {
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
  const nullVal = header.null ?? '*';
  const noData = -9999;
  const data = new Float32Array(width * height);
  let k = 0;
  for (let i = idxLine; i < lines.length && k < data.length; i++) {
    const parts = lines[i].trim().split(/\s+/);
    for (const p of parts) {
      if (k >= data.length) break;
      data[k++] = p === nullVal ? noData : (parseFloat(p) || 0);
    }
  }
  return new RasterGrid({
    width,
    height,
    data,
    envelope: { minX: west, minY: south, maxX: east, maxY: north },
    noData,
    name,
  });
}

/**
 * Parser ESRI Float binary (.flt) con header (.hdr).
 */
export function parseEsriFloatGrid(hdrText, fltBuffer, name = 'flt_grid') {
  const header = {};
  for (const line of splitLines(hdrText)) {
    const tokens = line.trim().split(/\s+/);
    if (tokens.length >= 2) header[tokens[0].toLowerCase()] = tokens[1];
  }
  const width = parseInt(header.ncols, 10);
  const height = parseInt(header.nrows, 10);
  const cs = parseFloat(header.cellsize);
  const noData = parseFloat(header.nodata_value ?? '-9999');
  const minX = parseFloat(header.xllcorner ?? header.xllcenter ?? '0');
  const minY = parseFloat(header.yllcorner ?? header.yllcenter ?? '0');
  const littleEndian = (header.byteorder ?? 'lsbfirst').toLowerCase() !== 'msbfirst';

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
    name,
  });
}

/**
 * Parser SRTM HGT (1°x1°, int16 big-endian, 1201x1201 SRTM3 o 3601x3601 SRTM1).
 */
export function parseSRTMHgt(buffer, { lat, lon, name = 'srtm_hgt' }) {
  const count = buffer.byteLength / 2;
  const size = Math.round(Math.sqrt(count));
  if (size * size !== count) {
    throw new Error('Dimensione file HGT non riconosciuta.');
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
    crs: 'EPSG:4326',
  });
}

export default {
  parseArcASCIIGrid,
  parseSurferASCIIGrid,
  parseGrassASCIIGrid,
  parseEsriFloatGrid,
  parseSRTMHgt,
};
