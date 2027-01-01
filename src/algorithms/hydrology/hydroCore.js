/**
 * algorithms/hydrology/hydroCore.js
 * Nucleo idrologico condiviso: calcola una sola volta le direzioni di flusso D8 compatte (`Int8Array`)
 * e fornisce un attraversamento BFS/stack a monte unificato (`traverseUpstream`).
 *
 * Semplifica e velocizza la pipeline idrologica eliminando la creazione ripetuta di `RasterLayer`
 * e la duplicazione dei cicli BFS tra Watersheds, ElementsByOutlets, WatershedByRivers,
 * DistanceToAllOutlets, DistanceToOutlet e DistancesToChannelNetwork.
 */
import { DIR_DX, DIR_DY, DIR_OPPOSITE } from '../../model/RasterLayer.js';
import { zConvFactor } from '../../utils/RasterUtils.js';

/**
 * Calcola le distanze verso ciascuno degli 8 vicini.
 * @param {import('../../core/RasterGrid.js').RasterGrid} dem
 * @returns {Float64Array}
 */
export function getNeighborDistances(dem) {
  const csX = Math.abs(dem.cellSizeX);
  const csY = Math.abs(dem.cellSizeY);
  const diag = Math.hypot(csX, csY);
  return new Float64Array([csX, diag, csY, diag, csX, diag, csY, diag]);
}

/**
 * Calcola la mappa compatta delle direzioni di flusso D8 (valore 0..7 oppure -1 per sink/outlet/NoData).
 * Se `existingDirs` è già fornito (`Int8Array` di lunghezza `width * height`), lo riusa senza ricalcolare.
 * @param {import('../../core/RasterGrid.js').RasterGrid} dem
 * @param {object} [options]
 * @param {number} [options.zFactor]
 * @param {Int8Array|null} [options.existingDirs=null]
 * @returns {Int8Array}
 */
export function computeDownslopeDirs(dem, { zFactor, existingDirs = null } = {}) {
  if (existingDirs && existingDirs.length === dem.width * dem.height) return existingDirs;

  const w = dem.width;
  const h = dem.height;
  const data = dem.data;
  const zf = zFactor ?? zConvFactor(dem.envelope, dem.crs);
  const dist = getNeighborDistances(dem);
  const dirs = new Int8Array(w * h);
  dirs.fill(-1);

  for (let r = 0; r < h; r++) {
    for (let c = 0; c < w; c++) {
      const idx = r * w + c;
      const z = data[idx];
      if (dem.isNoData(z)) continue;

      let bestDir = -1;
      let maxSlope = 1e-12;
      for (let d = 0; d < 8; d++) {
        const nc = c + DIR_DX[d];
        const nr = r + DIR_DY[d];
        if (nc < 0 || nc >= w || nr < 0 || nr >= h) continue;
        const nz = data[nr * w + nc];
        if (dem.isNoData(nz)) continue;
        const slope = ((z - nz) * zf) / dist[d];
        if (slope > maxSlope) {
          maxSlope = slope;
          bestDir = d;
        }
      }
      dirs[idx] = bestDir;
    }
  }
  return dirs;
}

/**
 * Attraversamento BFS/FIFO a monte unificato sul grafo di drenaggio D8.
 * @param {import('../../core/RasterGrid.js').RasterGrid} dem
 * @param {Int8Array} dirs Mappa direzioni da `computeDownslopeDirs`
 * @param {number[]} seeds Indici lineari (row * width + col) delle celle sorgente
 * @param {(parentIdx: number, childIdx: number, dirFromChild: number, stepDist: number) => boolean|void} onVisit
 *        Chiamata per ogni cella drenante verso `parentIdx` non ancora visitata.
 *        Se restituisce `false`, la cella non viene accodata.
 * @param {Uint8Array|null} [visitedBuf=null] Buffer visited esterno opzionale per multi-seed condivisi
 */
export function traverseUpstream(dem, dirs, seeds, onVisit, visitedBuf = null) {
  const w = dem.width;
  const h = dem.height;
  const dist = getNeighborDistances(dem);
  const visited = visitedBuf ?? new Uint8Array(w * h);
  const queue = [];

  for (let i = 0; i < seeds.length; i++) {
    const s = seeds[i];
    if (s >= 0 && s < w * h && !visited[s] && !dem.isNoData(dem.data[s])) {
      visited[s] = 1;
      queue.push(s);
    }
  }

  let head = 0;
  while (head < queue.length) {
    const cur = queue[head++];
    const cc = cur % w;
    const cr = (cur - cc) / w;

    for (let d = 0; d < 8; d++) {
      const nc = cc + DIR_DX[d];
      const nr = cr + DIR_DY[d];
      if (nc < 0 || nc >= w || nr < 0 || nr >= h) continue;
      const nIdx = nr * w + nc;
      if (visited[nIdx] || dem.isNoData(dem.data[nIdx])) continue;
      if (dirs[nIdx] === DIR_OPPOSITE[d]) {
        const keep = onVisit(cur, nIdx, d, dist[d]);
        if (keep !== false) {
          visited[nIdx] = 1;
          queue.push(nIdx);
        }
      }
    }
  }
}

export default { getNeighborDistances, computeDownslopeDirs, traverseUpstream };
