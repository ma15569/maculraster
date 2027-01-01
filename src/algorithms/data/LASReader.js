/**
 * SPDX-License-Identifier: Apache-2.0
 * Copyright 2026 Giuseppe Aruta
 *
 * LASReader.js — lettore binario LiDAR LAS (versioni 1.0–1.4, record format 0–3, 6–10)
 * implementato secondo la specifica pubblica ASPRS LAS su ArrayBuffer/DataView nativi.
 */

export class LASReader {
  /**
   * @param {ArrayBuffer} buffer Contenuto binario del file .las
   */
  constructor(buffer) {
    this.buffer = buffer;
    this.view = new DataView(buffer);
    this.header = this._readHeader();
  }

  _readAscii(offset, length) {
    let out = '';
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
    if (signature !== 'LASF') {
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
      xScale, yScale, zScale,
      xOffset, yOffset, zOffset,
      minX, maxX, minY, maxY, minZ, maxZ,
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
      returnNumber = flags & 0x0f;
      numReturns = (flags >>> 4) & 0x0f;
      classification = v.getUint8(base + 16);
    } else {
      returnNumber = flags & 0x07;
      numReturns = (flags >>> 3) & 0x07;
      classification = v.getUint8(base + 15) & 0x1f;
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
}

export default LASReader;
