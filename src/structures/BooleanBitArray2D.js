/**
 * SPDX-License-Identifier: Apache-2.0
 * Copyright 2026 Giuseppe Aruta
 *
 * BooleanBitArray2D.js — griglia booleana compatta (1 bit per cella) su Uint8Array nativo,
 * usata in algoritmi idrologici e morfologici.
 */
export class BooleanBitArray2D {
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
    return ((this.data[byteIndex] >>> bitOffset) & 1) === 1;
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
}

export default BooleanBitArray2D;
