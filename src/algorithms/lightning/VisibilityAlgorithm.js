/**
 * VisibilityAlgorithm.js
 * Porting di org.openjump.core.rasterimage.algorithms.lightning.VisibilityAlgorithm
 * Analisi di visibilità (Viewshed) per osservatore singolo o multiplo con curvatura terrestre
 * e rifrazione atmosferica opzionale.
 */
import { RasterGrid } from '../../core/RasterGrid.js';
import { WorldGridConverter } from '../../converter/WorldGridConverter.js';

const EARTH_RADIUS = 6371000.0;

/**
 * Calcola viewshed da un singolo punto di osservazione.
 * @param {RasterGrid} dem
 * @param {{x:number,y:number,height?:number}} observer
 * @param {object} [options]
 * @param {number} [options.targetHeight=0]
 * @param {number} [options.radius=Infinity]
 * @param {boolean} [options.useCurvature=true]
 * @param {number} [options.refraction=0.13]
 * @param {'binary'|'heightAboveHorizon'|'distance'} [options.mode='binary']
 * @returns {RasterGrid}
 */
export function computeViewshed(dem, observer, {
  targetHeight = 0,
  radius = Infinity,
  useCurvature = true,
  refraction = 0.13,
  mode = 'binary',
} = {}) {
  const conv = new WorldGridConverter(dem);
  const obsCell = conv.getGridCoordsFromWorldCoords(observer.x, observer.y);
  if (!dem.isInGrid(obsCell.col, obsCell.row)) {
    throw new Error('Il punto di osservazione è fuori dall\'estensione del DEM.');
  }
  const obsElevBase = dem.getValue(obsCell.col, obsCell.row);
  if (dem.isNoData(obsElevBase)) {
    throw new Error('Il punto di osservazione ricade su una cella NoData.');
  }

  const obsZ = obsElevBase + (observer.height ?? 1.7);
  const w = dem.width;
  const h = dem.height;
  const out = RasterGrid.like(dem, { name: `${dem.name}_viewshed` });
  const effEarth = EARTH_RADIUS / (1 - refraction);
  const maxR2 = Number.isFinite(radius) ? radius * radius : Infinity;

  for (let r = 0; r < h; r++) {
    for (let c = 0; c < w; c++) {
      const idx = r * w + c;
      const tzBase = dem.data[idx];
      if (dem.isNoData(tzBase)) continue;
      if (c === obsCell.col && r === obsCell.row) {
        out.data[idx] = mode === 'distance' ? 0 : 1;
        continue;
      }

      const pt = conv.getWorldCoordsFromGridCoords(c, r);
      const dx = pt.x - observer.x;
      const dy = pt.y - observer.y;
      const dist2 = dx * dx + dy * dy;
      if (dist2 > maxR2) continue;

      const dist = Math.sqrt(dist2);
      const drop = useCurvature ? dist2 / (2 * effEarth) : 0;
      const tz = tzBase + targetHeight - drop;
      const targetSlope = (tz - obsZ) / dist;

      // Ray marching lungo la linea di vista
      const steps = Math.max(Math.abs(c - obsCell.col), Math.abs(r - obsCell.row));
      let visible = true;
      let maxObstruction = -Infinity;

      for (let s = 1; s < steps; s++) {
        const t = s / steps;
        const ic = Math.round(obsCell.col + (c - obsCell.col) * t);
        const ir = Math.round(obsCell.row + (r - obsCell.row) * t);
        const izBase = dem.getValue(ic, ir);
        if (dem.isNoData(izBase)) continue;
        const idist = dist * t;
        const idrop = useCurvature ? (idist * idist) / (2 * effEarth) : 0;
        const islope = (izBase - idrop - obsZ) / idist;
        if (islope > maxObstruction) maxObstruction = islope;
        if (islope > targetSlope) {
          visible = false;
          if (mode !== 'heightAboveHorizon') break;
        }
      }

      if (mode === 'distance') {
        out.data[idx] = visible ? dist : dem.noData;
      } else if (mode === 'heightAboveHorizon') {
        const reqZ = obsZ + maxObstruction * dist + drop;
        out.data[idx] = visible ? 0 : Math.max(0, reqZ - (tzBase + targetHeight));
      } else {
        out.data[idx] = visible ? 1 : 0;
      }
    }
  }
  return out;
}

/**
 * Calcola viewshed cumulativa per più osservatori (conteggio o frequenza percentuale).
 */
export function computeMultipleViewshed(dem, observers, options = {}) {
  const { asFrequency = false, ...singleOpts } = options;
  const out = RasterGrid.like(dem, { name: `${dem.name}_multiview`, fillValue: 0 });
  for (const obs of observers) {
    const v = computeViewshed(dem, obs, { ...singleOpts, mode: 'binary' });
    for (let i = 0; i < out.data.length; i++) {
      if (dem.isNoData(dem.data[i])) {
        out.data[i] = dem.noData;
      } else if (!v.isNoData(v.data[i])) {
        out.data[i] += v.data[i];
      }
    }
  }
  if (asFrequency && observers.length > 0) {
    for (let i = 0; i < out.data.length; i++) {
      if (!out.isNoData(out.data[i])) out.data[i] = (out.data[i] / observers.length) * 100;
    }
  }
  return out;
}

export default { computeViewshed, computeMultipleViewshed };
