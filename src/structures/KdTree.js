/**
 * SPDX-License-Identifier: Apache-2.0
 * Copyright 2026 Giuseppe Aruta
 *
 * KdTree.js — albero k-dimensionale per ricerche spaziali nearest-neighbor/range
 * (ispirato allo schema permissivo KdTree, Copyright 2009 Rednaxela, licenza zlib-style).
 * Supporta metriche: SqrEuclid, WeightedSqrEuclid, Manhattan, WeightedManhattan, Chamfer, Chebyshev.
 */

export class KdTree {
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
      right: this._buildNode(items.slice(mid), depth + 1),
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
      const q = dx >= 0 ? (dy >= 0 ? 0 : 3) : dy >= 0 ? 1 : 2;
      quads[q].push(p);
    }
    const out = [];
    for (const q of quads) {
      q.sort((a, b) => a.distance - b.distance);
      out.push(...q.slice(0, maxPerQuadrant));
    }
    return out;
  }
}

export function sqrEuclidDistance(a, b) {
  let s = 0;
  for (let i = 0; i < a.length; i++) {
    const d = a[i] - b[i];
    s += d * d;
  }
  return s;
}

export function manhattanDistance(a, b) {
  let s = 0;
  for (let i = 0; i < a.length; i++) s += Math.abs(a[i] - b[i]);
  return s;
}

export function chebyshevDistance(a, b) {
  let m = 0;
  for (let i = 0; i < a.length; i++) {
    const d = Math.abs(a[i] - b[i]);
    if (d > m) m = d;
  }
  return m;
}

export function chamferDistance(a, b) {
  const dx = Math.abs((a[0] ?? 0) - (b[0] ?? 0));
  const dy = Math.abs((a[1] ?? 0) - (b[1] ?? 0));
  const min = Math.min(dx, dy);
  const max = Math.max(dx, dy);
  return min * 1.4142135623730951 + (max - min);
}

export function createSqrEuclidTree(dimensions = 2) {
  return new KdTree(dimensions, 24, sqrEuclidDistance);
}

export function createWeightedSqrEuclidTree(dimensions, weights) {
  return new KdTree(dimensions, 24, (a, b) => {
    let s = 0;
    for (let i = 0; i < a.length; i++) {
      const d = a[i] - b[i];
      s += (weights[i] ?? 1) * d * d;
    }
    return s;
  });
}

export function createManhattanTree(dimensions = 2) {
  return new KdTree(dimensions, 24, manhattanDistance);
}

export function createChebyshevTree(dimensions = 2) {
  return new KdTree(dimensions, 24, chebyshevDistance);
}

export function createChamferTree(dimensions = 2) {
  return new KdTree(dimensions, 24, chamferDistance);
}

export default KdTree;
