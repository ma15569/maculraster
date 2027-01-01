/**
 * SplitColourCompositeAlgorithm.js
 * Porting di org.openjump.core.rasterimage.algorithms.imageprocessing.SplitColourCompositeAlgorithm
 * Divide un RasterGrid multibanda in singoli RasterGrid monobanda.
 */
import { RasterGrid } from '../../core/RasterGrid.js';

/**
 * @param {RasterGrid} grid
 * @param {string[]} [bandNames=['R','G','B','A']]
 * @returns {RasterGrid[]}
 */
export function splitColourComposite(grid, bandNames = ['R', 'G', 'B', 'A']) {
  const count = grid.bandData ? grid.bandData.length : grid.bands;
  const out = [];
  for (let b = 0; b < count; b++) {
    const src = grid.getBand(b);
    const label = bandNames[b] ?? `band_${b + 1}`;
    out.push(new RasterGrid({
      width: grid.width,
      height: grid.height,
      data: src.slice(),
      bands: 1,
      envelope: { ...grid.envelope },
      noData: grid.noData,
      name: `${grid.name}_${label}`,
      crs: grid.crs,
      dataType: grid.dataType,
    }));
  }
  return out;
}

export default { splitColourComposite };
