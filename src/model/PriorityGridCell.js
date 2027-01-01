/**
 * PriorityGridCell.js
 * Porting di org.openjump.core.rasterimage.model.PriorityGridCell
 *
 * FIX rispetto al sorgente Java:
 * Nel Java originale `elevMultiplier` non veniva mai inizializzato (rimaneva 0).
 * Qui viene passato opzionalmente al costruttore con default 1e4.
 */
export class PriorityGridCell {
  /**
   * @param {number} row
   * @param {number} col
   * @param {number} z
   * @param {number} [z2=0]
   * @param {number} [flatIndex=0]
   * @param {number} [elevMultiplier=10000]
   */
  constructor(row, col, z, z2 = 0, flatIndex = 0, elevMultiplier = 10000) {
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
}

export default PriorityGridCell;
