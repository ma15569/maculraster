/**
 * DelaunayTriangulationUtils.js
 * Porting di org.openjump.core.rasterimage.algorithms.rastercreation.interpolation.DelaunayTriangulationUtils
 * Triangolazione di Delaunay 2D pura JS (algoritmo Bowyer-Watson) per interpolazione TIN.
 */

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

/**
 * Calcola la triangolazione di Delaunay di un insieme di punti [{x, y, z}].
 * @returns {Array<{a: number, b: number, c: number, circle: object}>}
 */
export function triangulateDelaunay(points) {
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

    const edgeMap = new Map();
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

/**
 * Calcola le coordinate baricentriche di (px, py) rispetto al triangolo (a, b, c).
 */
export function barycentricCoords(px, py, a, b, c) {
  const denom = (b.y - c.y) * (a.x - c.x) + (c.x - b.x) * (a.y - c.y);
  if (Math.abs(denom) < 1e-12) return null;
  const u = ((b.y - c.y) * (px - c.x) + (c.x - b.x) * (py - c.y)) / denom;
  const v = ((c.y - a.y) * (px - c.x) + (a.x - c.x) * (py - c.y)) / denom;
  const w = 1 - u - v;
  return { u, v, w };
}

export default { triangulateDelaunay, barycentricCoords };
