/**
 * FlowDirectionAlgorithm.js
 * Porting di org.openjump.core.rasterimage.algorithms.hydrology.FlowDirectionAlgorithm
 * Codifiche supportate: 'qgis' (Tarboton 1..8), 'arcgis' (1..128), 'degree' (0..359), 'openklem' (0..7).
 *
 * Opzioni di risoluzione delle aree piatte (`flatResolution`):
 * - 'none' (default): comportamento D8/RHO8 standard (celle piatte lasciate a 0 / -1).
 * - 'garbrecht-martz': algoritmo fedele a Garbrecht & Martz (1997) / Barnes et al. (2014)
 *   con doppio gradiente BFS O(N) (away from higher terrain + toward lower terrain),
 *   garantito privo di cicli e O(N) anche su grandi raster.
 */
import { RasterGrid } from '../../core/RasterGrid.js';
import { RasterLayer, DIR_DX, DIR_DY, DIR_QGIS, DIR_ARCGIS, DIR_DEGREE } from '../../model/RasterLayer.js';
import { computeDownslopeDirs, getNeighborDistances } from './hydroCore.js';

/**
 * Risolve le aree piatte in una mappa di direzioni D8 (`Int8Array` 0..7, -1 = irrisolta/outlet/NoData)
 * applicando il doppio gradiente topologico di Garbrecht & Martz (1997) nella formulazione
 * lineare O(N) di Barnes et al. (2014): `combined = 2 * towardLower + awayFromHigher`.
 *
 * Nota: le celle chiuse senza alcuno sbocco verso quote inferiori (sink non riempiti)
 * restano a `-1`. Eseguire prima `removeSinks(dem, { minSlope: 0 })` per riempire le depressioni
 * mantenendo le aree piatte pronte per Garbrecht & Martz.
 *
 * @param {RasterGrid} dem Griglia DEM
 * @param {Int8Array} dirs Mappa direzioni D8 iniziale (modificata in-place e restituita)
 * @param {object} [options]
 * @param {number} [options.elevTol=1e-9] Tolleranza di quota per considerare adiacenti due celle sullo stesso piano
 * @param {boolean} [options.edgeOutlets=false] Se true, considera outlet le celle piatte sul bordo/adiacenti a NoData
 * @returns {Int8Array}
 */
export function resolveFlatsGarbrechtMartz(dem, dirs, { elevTol = 1e-9, edgeOutlets = false } = {}) {
  const w = dem.width;
  const h = dem.height;
  const total = w * h;
  const data = dem.data;
  const dist = getNeighborDistances(dem);

  const labels = new Int32Array(total);
  const toward = new Uint32Array(total);
  const queue = new Int32Array(total);

  // Passo 1: identifica le celle piatte sul bordo inferiore (adiacenti a celle già risolte <= quota)
  // e, se richiesto, le celle piatte sul bordo del raster / adiacenti a NoData.
  let tail = 0;
  let nextLabel = 1;
  for (let r = 0; r < h; r++) {
    for (let c = 0; c < w; c++) {
      const idx = r * w + c;
      if (dirs[idx] !== -1) continue;
      const z = data[idx];
      if (dem.isNoData(z)) continue;

      let isLowEdge = false;
      let isBorder = r === 0 || c === 0 || r === h - 1 || c === w - 1;

      for (let d = 0; d < 8; d++) {
        const nc = c + DIR_DX[d];
        const nr = r + DIR_DY[d];
        if (nc < 0 || nc >= w || nr < 0 || nr >= h) {
          isBorder = true;
          continue;
        }
        const nIdx = nr * w + nc;
        const nz = data[nIdx];
        if (dem.isNoData(nz)) {
          isBorder = true;
          continue;
        }
        // Vicino pre-risolto (labels === 0 e dirs >= 0) con quota uguale o inferiore
        if (labels[nIdx] === 0 && dirs[nIdx] >= 0 && nz <= z + elevTol) {
          isLowEdge = true;
        }
      }

      if (isLowEdge || (edgeOutlets && isBorder)) {
        toward[idx] = 1;
        queue[tail++] = idx;
      }
    }
  }

  if (tail === 0) return dirs;

  // Passo 2: BFS multi-sorgente `toward` su tutte le celle piatte raggiungibili dalle lowEdges.
  let head = 0;
  while (head < tail) {
    const cur = queue[head++];
    const cc = cur % w;
    const cr = (cur - cc) / w;
    const curZ = data[cur];
    const nextDist = toward[cur] + 1;

    for (let d = 0; d < 8; d++) {
      const nc = cc + DIR_DX[d];
      const nr = cr + DIR_DY[d];
      if (nc < 0 || nc >= w || nr < 0 || nr >= h) continue;
      const nIdx = nr * w + nc;
      if (dirs[nIdx] !== -1 || toward[nIdx] !== 0) continue;
      const nz = data[nIdx];
      if (dem.isNoData(nz)) continue;
      if (Math.abs(nz - curZ) <= elevTol) {
        toward[nIdx] = nextDist;
        queue[tail++] = nIdx;
      }
    }
  }

  const labeledCount = tail;

  // Etichetta ogni componente piatta connessa con un unico ID (anche se possiede più outlet separati),
  // così il gradiente `away` è continuo su tutta la piana.
  const compQueue = new Int32Array(labeledCount);
  for (let i = 0; i < labeledCount; i++) {
    const startIdx = queue[i];
    if (labels[startIdx] !== 0) continue;
    const lbl = nextLabel++;
    labels[startIdx] = lbl;
    let ch = 0;
    let ct = 0;
    compQueue[ct++] = startIdx;

    while (ch < ct) {
      const cur = compQueue[ch++];
      const cc = cur % w;
      const cr = (cur - cc) / w;
      const curZ = data[cur];
      for (let d = 0; d < 8; d++) {
        const nc = cc + DIR_DX[d];
        const nr = cr + DIR_DY[d];
        if (nc < 0 || nc >= w || nr < 0 || nr >= h) continue;
        const nIdx = nr * w + nc;
        if (toward[nIdx] === 0 || labels[nIdx] !== 0) continue;
        if (Math.abs(data[nIdx] - curZ) <= elevTol) {
          labels[nIdx] = lbl;
          compQueue[ct++] = nIdx;
        }
      }
    }
  }

  // Passo 3: gradiente "away from higher terrain" tramite BFS multi-sorgente
  // dalle celle piatte adiacenti a celle strettamente più alte.
  const distAway = new Uint32Array(total);
  const compMaxAway = new Uint32Array(nextLabel);
  let awayTail = 0;
  const awayQueue = compQueue; // riusa il buffer già allocato

  for (let i = 0; i < labeledCount; i++) {
    const idx = queue[i];
    const cc = idx % w;
    const cr = (idx - cc) / w;
    const curZ = data[idx];
    const curLbl = labels[idx];
    let isHighEdge = false;

    for (let d = 0; d < 8; d++) {
      const nc = cc + DIR_DX[d];
      const nr = cr + DIR_DY[d];
      if (nc < 0 || nc >= w || nr < 0 || nr >= h) continue;
      const nIdx = nr * w + nc;
      const nz = data[nIdx];
      if (dem.isNoData(nz)) continue;
      if (nz > curZ + elevTol) {
        isHighEdge = true;
        break;
      }
    }

    if (isHighEdge) {
      distAway[idx] = 1;
      if (compMaxAway[curLbl] < 1) compMaxAway[curLbl] = 1;
      awayQueue[awayTail++] = idx;
    }
  }

  let awayHead = 0;
  while (awayHead < awayTail) {
    const cur = awayQueue[awayHead++];
    const cc = cur % w;
    const cr = (cur - cc) / w;
    const curLbl = labels[cur];
    const nextDist = distAway[cur] + 1;

    for (let d = 0; d < 8; d++) {
      const nc = cc + DIR_DX[d];
      const nr = cr + DIR_DY[d];
      if (nc < 0 || nc >= w || nr < 0 || nr >= h) continue;
      const nIdx = nr * w + nc;
      if (labels[nIdx] !== curLbl || distAway[nIdx] !== 0) continue;
      distAway[nIdx] = nextDist;
      if (nextDist > compMaxAway[curLbl]) compMaxAway[curLbl] = nextDist;
      awayQueue[awayTail++] = nIdx;
    }
  }

  // Passo 4: assegna la direzione di flusso D8 su tutte le celle piatte etichettate.
  // - Per `toward === 1` (lowEdge): punta direttamente al vicino pre-risolto più basso (o resta -1 se outlet di bordo).
  // - Per `toward >= 2`: massimizza (combined(cur) - combined(n)) / dist[d],
  //   dove combined = 2 * toward + away (con away = maxAway - distAway).
  //   Poiché |away(n) - away(cur)| <= 1, esiste sempre almeno un vicino con combined strettamente minore:
  //   garanzia matematica di assenza di cicli e minimi locali.
  for (let i = 0; i < labeledCount; i++) {
    const idx = queue[i];
    const cc = idx % w;
    const cr = (idx - cc) / w;
    const curLbl = labels[idx];
    const curT = toward[idx];

    if (curT === 1) {
      const curZ = data[idx];
      let bestDir = -1;
      let bestZ = Infinity;
      let bestDist = Infinity;

      for (let d = 0; d < 8; d++) {
        const nc = cc + DIR_DX[d];
        const nr = cr + DIR_DY[d];
        if (nc < 0 || nc >= w || nr < 0 || nr >= h) continue;
        const nIdx = nr * w + nc;
        if (labels[nIdx] !== 0 || dirs[nIdx] < 0) continue;
        const nz = data[nIdx];
        if (dem.isNoData(nz) || nz > curZ + elevTol) continue;
        if (nz < bestZ - 1e-12 || (Math.abs(nz - bestZ) <= 1e-12 && dist[d] < bestDist)) {
          bestZ = nz;
          bestDist = dist[d];
          bestDir = d;
        }
      }

      if (bestDir !== -1) {
        dirs[idx] = bestDir;
      }
      continue;
    }

    const maxAway = compMaxAway[curLbl];
    const curAway = maxAway > 0 && distAway[idx] > 0 ? maxAway - distAway[idx] : 0;
    const curComb = 2 * curT + curAway;

    let bestDir = -1;
    let bestSlope = -Infinity;

    for (let d = 0; d < 8; d++) {
      const nc = cc + DIR_DX[d];
      const nr = cr + DIR_DY[d];
      if (nc < 0 || nc >= w || nr < 0 || nr >= h) continue;
      const nIdx = nr * w + nc;
      if (labels[nIdx] !== curLbl) continue;

      const nAway = maxAway > 0 && distAway[nIdx] > 0 ? maxAway - distAway[nIdx] : 0;
      const nComb = 2 * toward[nIdx] + nAway;
      if (nComb >= curComb) continue;

      const slope = (curComb - nComb) / dist[d];
      if (slope > bestSlope) {
        bestSlope = slope;
        bestDir = d;
      }
    }

    if (bestDir !== -1) {
      dirs[idx] = bestDir;
    }
  }

  return dirs;
}

/**
 * Calcola la mappa delle direzioni di flusso.
 * @param {RasterGrid} dem DEM idrologicamente corretto (privo di sink)
 * @param {object} [options]
 * @param {'qgis'|'arcgis'|'degree'|'openklem'} [options.scheme='qgis']
 * @param {'D8'|'RHO8'} [options.method='D8']
 * @param {'none'|'garbrecht-martz'} [options.flatResolution='none'] Metodo di risoluzione aree piatte
 * @param {number} [options.elevTol=1e-9] Tolleranza quota per aree piatte (solo `garbrecht-martz`)
 * @param {boolean} [options.edgeOutlets=false] Se true, le celle piatte sul bordo possono fungere da outlet (solo `garbrecht-martz`)
 * @returns {RasterGrid}
 */
export function computeFlowDirection(
  dem,
  {
    scheme = 'qgis',
    method = 'D8',
    flatResolution = 'none',
    elevTol = 1e-9,
    edgeOutlets = false,
  } = {}
) {
  const w = dem.width;
  const h = dem.height;
  const out = RasterGrid.like(dem, { name: `${dem.name}_fdir_${scheme}` });

  let dirs;
  if (method === 'RHO8') {
    const layer = new RasterLayer(dem, { hydroMethod: 'RHO8' });
    dirs = new Int8Array(w * h);
    for (let r = 0; r < h; r++) {
      for (let c = 0; c < w; c++) {
        dirs[r * w + c] = layer.getDirToNextDownslopeCell(c, r);
      }
    }
  } else {
    dirs = computeDownslopeDirs(dem);
  }

  if (flatResolution === 'garbrecht-martz') {
    resolveFlatsGarbrechtMartz(dem, dirs, { elevTol, edgeOutlets });
  }

  const noData = dem.noData;
  const data = dem.data;
  const outData = out.data;

  for (let i = 0; i < data.length; i++) {
    if (dem.isNoData(data[i])) {
      outData[i] = noData;
      continue;
    }
    const d = dirs[i];
    switch (scheme) {
      case 'arcgis': outData[i] = d >= 0 ? DIR_ARCGIS[d] : 0; break;
      case 'degree': outData[i] = d >= 0 ? DIR_DEGREE[d] : -1; break;
      case 'openklem': outData[i] = d; break;
      case 'qgis':
      default: outData[i] = d >= 0 ? DIR_QGIS[d] : 0; break;
    }
  }

  return out;
}

export default { computeFlowDirection, resolveFlatsGarbrechtMartz };
