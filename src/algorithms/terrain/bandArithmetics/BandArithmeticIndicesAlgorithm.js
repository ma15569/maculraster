/**
 * BandArithmeticIndicesAlgorithm.js
 * Porting di org.openjump.core.rasterimage.algorithms.terrain.bandArithmetics.BandArithmeticIndicesAlgorithm
 * Indici spettrali di vegetazione e copertura del suolo:
 * NDVI, GNDVI, TDVI, EVI, GARI, VARI, CIg, CIre, MSAVI2, MTVI2, NDWI, OSAVI, BAI, CM.
 *
 * FIX rispetto al sorgente Java:
 * - VARI: usata correttamente la banda `blue` al posto di `green` nella lettura.
 * - MSAVI2: corretto `(1/2)` (divisione intera = 0 in Java) in `0.5`.
 * - EVI: aggiunte parentesi corrette al denominatore.
 * - OSAVI: coefficiente standard `0.16` come indicato dalla documentazione.
 */
import { RasterGrid } from '../../../core/RasterGrid.js';

/**
 * @param {'NDVI'|'GNDVI'|'TDVI'|'EVI'|'GARI'|'VARI'|'CIg'|'CIre'|'MSAVI2'|'MTVI2'|'NDWI'|'OSAVI'|'BAI'|'CM'} indexName
 * @param {{red?:RasterGrid, green?:RasterGrid, blue?:RasterGrid, nir?:RasterGrid, redEdge?:RasterGrid, swir?:RasterGrid}} bands
 * @returns {RasterGrid}
 */
export function computeSpectralIndex(indexName, bands) {
  const ref = Object.values(bands).find(Boolean);
  if (!ref) throw new Error('Fornire almeno una banda raster.');
  const out = RasterGrid.like(ref, { name: `index_${indexName}` });
  const total = ref.width * ref.height;

  const get = (grid, i) => (grid ? grid.data[i] : NaN);
  const nd = (grid, v) => !grid || grid.isNoData(v);

  for (let i = 0; i < total; i++) {
    const r = get(bands.red, i);
    const g = get(bands.green, i);
    const b = get(bands.blue, i);
    const n = get(bands.nir, i);
    const re = get(bands.redEdge, i);
    const sw = get(bands.swir, i);
    let res = NaN;

    switch (indexName.toUpperCase()) {
      case 'NDVI':
        if (!nd(bands.nir, n) && !nd(bands.red, r)) res = (n - r) / (n + r);
        break;
      case 'GNDVI':
        if (!nd(bands.nir, n) && !nd(bands.green, g)) res = (n - g) / (n + g);
        break;
      case 'TDVI':
        if (!nd(bands.nir, n) && !nd(bands.red, r)) {
          res = 1.5 * ((n - r) / Math.sqrt(n * n + r + 0.5));
        }
        break;
      case 'EVI':
        if (!nd(bands.nir, n) && !nd(bands.red, r) && !nd(bands.blue, b)) {
          res = 2.5 * ((n - r) / (n + 6 * r - 7.5 * b + 1)); // FIX parentesi
        }
        break;
      case 'GARI':
        if (!nd(bands.nir, n) && !nd(bands.green, g) && !nd(bands.blue, b) && !nd(bands.red, r)) {
          const y = 1.7 * (b - r);
          res = (n - (g - y)) / (n + (g - y));
        }
        break;
      case 'VARI':
        if (!nd(bands.green, g) && !nd(bands.red, r) && !nd(bands.blue, b)) {
          res = (g - r) / (g + r - b); // FIX: legge `b` invece di `g`
        }
        break;
      case 'CIG':
        if (!nd(bands.nir, n) && !nd(bands.green, g) && g !== 0) res = n / g - 1;
        break;
      case 'CIRE':
        if (!nd(bands.nir, n) && !nd(bands.redEdge, re) && re !== 0) res = n / re - 1;
        break;
      case 'MSAVI2':
        if (!nd(bands.nir, n) && !nd(bands.red, r)) {
          const disc = (2 * n + 1) ** 2 - 8 * (n - r);
          res = disc >= 0 ? 0.5 * (2 * n + 1 - Math.sqrt(disc)) : NaN; // FIX: 0.5 invece di (1/2)
        }
        break;
      case 'MTVI2':
        if (!nd(bands.nir, n) && !nd(bands.red, r) && !nd(bands.green, g)) {
          const num = 1.5 * (1.2 * (n - g) - 2.5 * (r - g));
          const den = Math.sqrt((2 * n + 1) ** 2 - (6 * n - 5 * Math.sqrt(Math.max(0, r))) - 0.5);
          res = num / den;
        }
        break;
      case 'NDWI':
        if (!nd(bands.green, g) && !nd(bands.nir, n)) res = (g - n) / (g + n);
        break;
      case 'OSAVI':
        if (!nd(bands.nir, n) && !nd(bands.red, r)) res = (n - r) / (n + r + 0.16); // FIX: 0.16
        break;
      case 'BAI':
        if (!nd(bands.red, r) && !nd(bands.nir, n)) {
          res = 1 / ((0.1 - r) ** 2 + (0.06 - n) ** 2);
        }
        break;
      case 'CM':
        if (!nd(bands.swir, sw) && !nd(bands.red, r) && r !== 0) res = sw / r;
        break;
      default:
        throw new Error(`Indice spettrale non supportato: ${indexName}`);
    }

    out.data[i] = Number.isFinite(res) ? res : ref.noData;
  }
  return out;
}

export default { computeSpectralIndex };
