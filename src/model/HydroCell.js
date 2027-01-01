/**
 * HydroCell.js
 * Porting di org.openjump.core.rasterimage.model.HydroCell
 * Rappresenta una cella ordinabile per quota o accumulo in algoritmi idrologici.
 */
export class HydroCell {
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
    return other instanceof HydroCell && this.x === other.x && this.y === other.y;
  }

  toString() {
    return `HydroCell(x=${this.x}, y=${this.y}, z=${this.z})`;
  }
}

/**
 * Min-Heap binario generico per algoritmi Priority-Flood, Dijkstra e rimozione depressioni.
 */
export class MinHeap {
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
      const parent = (idx - 1) >> 1;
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
}

export default HydroCell;
