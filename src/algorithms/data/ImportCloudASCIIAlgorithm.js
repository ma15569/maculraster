/**
 * ImportCloudASCIIAlgorithm.js
 * Porting di org.openjump.core.rasterimage.algorithms.data.ImportCloudASCIIAlgorithm
 * Importa nuvole di punti da testo ASCII (CSV, TXT, XYZ, OFF) con filtri per passo e BBox.
 */
import { splitLines } from '../../utils/StringUtils.js';

/**
 * Analizza una nuvola di punti testuale.
 * @param {string} content Contenuto del file ASCII
 * @param {object} [options]
 * @param {string|RegExp} [options.delimiter=/[,\s;\t]+/]
 * @param {number} [options.xCol=0]
 * @param {number} [options.yCol=1]
 * @param {number} [options.zCol=2]
 * @param {boolean} [options.hasHeader=false]
 * @param {'all'|'everyN'|'bbox'} [options.mode='all']
 * @param {number} [options.everyN=1]
 * @param {{minX:number,minY:number,maxX:number,maxY:number}|null} [options.bbox=null]
 * @param {string} [options.format='xyz'] 'xyz' | 'csv' | 'off'
 * @returns {{points: Array<{x:number,y:number,z:number}>, bounds: object, skipped: number}}
 */
export function parseCloudASCII(content, options = {}) {
  const {
    delimiter = /[,\s;\t]+/,
    xCol = 0,
    yCol = 1,
    zCol = 2,
    hasHeader = false,
    mode = 'all',
    everyN = 1,
    bbox = null,
    format = 'xyz',
  } = options;

  const lines = splitLines(content);
  const points = [];
  let minX = Infinity, minY = Infinity, minZ = Infinity;
  let maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;
  let skipped = 0;

  let startIdx = hasHeader ? 1 : 0;
  let limit = lines.length;

  if (format === 'off') {
    if (lines[0]?.trim().toUpperCase() === 'OFF') {
      const counts = lines[1]?.trim().split(/\s+/).map(Number);
      startIdx = 2;
      if (counts && Number.isFinite(counts[0])) limit = Math.min(lines.length, 2 + counts[0]);
    }
  }

  let validCounter = 0;
  for (let i = startIdx; i < limit; i++) {
    const raw = lines[i].trim();
    if (!raw || raw.startsWith('#') || raw.startsWith('//')) continue;

    if (mode === 'everyN' && everyN > 1 && validCounter % everyN !== 0) {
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
    skipped,
  };
}

export default { parseCloudASCII };
