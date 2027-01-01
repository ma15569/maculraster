/**
 * VectorUtils.js
 * Porting di org.openjump.core.rasterimage.utils.VectorUtils
 * Helper geometrici puri JS (nessuna dipendenza da JTS): bounding box, convex hull,
 * point-in-polygon, rasterizzazione semplice e utilità coordinate.
 */

export function computeBounds(points) {
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const p of points) {
    if (p.x < minX) minX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.x > maxX) maxX = p.x;
    if (p.y > maxY) maxY = p.y;
  }
  return { minX, minY, maxX, maxY };
}

/**
 * Calcola il Convex Hull 2D tramite algoritmo Andrew's Monotone Chain.
 * @param {Array<{x: number, y: number}>} points
 * @returns {Array<{x: number, y: number}>} Poligono chiuso in senso antiorario
 */
export function convexHull(points) {
  if (points.length <= 2) return points.slice();
  const pts = points.slice().sort((a, b) => (a.x === b.x ? a.y - b.y : a.x - b.x));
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

/**
 * Test point-in-polygon (ray casting) per un anello chiuso [{x,y},...].
 */
export function pointInRing(x, y, ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = ring[i].x, yi = ring[i].y;
    const xj = ring[j].x, yj = ring[j].y;
    const intersect = (yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi + 1e-18) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

/**
 * Test point-in-polygon con eventuali fori { outer: Point[], holes?: Point[][] }.
 */
export function pointInPolygon(x, y, polygon) {
  const outer = Array.isArray(polygon) ? polygon : polygon.outer;
  if (!outer || !pointInRing(x, y, outer)) return false;
  if (!Array.isArray(polygon) && Array.isArray(polygon.holes)) {
    for (const hole of polygon.holes) {
      if (pointInRing(x, y, hole)) return false;
    }
  }
  return true;
}

/**
 * Area con segno di un anello poligonale (formula Shoelace).
 */
export function ringArea(ring) {
  let area = 0;
  for (let i = 0, n = ring.length; i < n; i++) {
    const p1 = ring[i];
    const p2 = ring[(i + 1) % n];
    area += p1.x * p2.y - p2.x * p1.y;
  }
  return area * 0.5;
}

/**
 * Distanza media 2D tra punti consecutivi di una lista.
 */
export function getAverage2DDistance(coords) {
  if (coords.length < 2) return 0;
  let total = 0;
  for (let i = 1; i < coords.length; i++) {
    total += Math.hypot(coords[i].x - coords[i - 1].x, coords[i].y - coords[i - 1].y);
  }
  return total / (coords.length - 1);
}

/**
 * Densifica i vertici di una polilinea aggiungendo punti ogni `maxSegmentLength`.
 */
export function multiplyVertices(line, maxSegmentLength) {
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

export default {
  computeBounds,
  convexHull,
  pointInRing,
  pointInPolygon,
  ringArea,
  getAverage2DDistance,
  multiplyVertices,
};
