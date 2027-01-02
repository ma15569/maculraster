# maculraster.js

**Standalone, zero-dependency** JavaScript library for geospatial raster analysis in the browser, Web Workers, Node.js, Deno, and Bun — designed to be distributed via npm or CDN like Leaflet and Turf.js.

Derived from [RasterTools 4.0](https://sourceforge.net/p/opensit/code/HEAD/tree/Projects/OpenJUMP/RasterTools%204.0/RasterTools%20Libraries/rasterTools/), stripped of all non-Apache-2.0 code and with zero dependencies on DOM, Canvas, Swing, OpenJUMP, color palettes, localization (i18n), or GeoTIFF I/O.

## Live Demo

Try `maculraster.js` interactively in the browser (terrain analysis, hillshade, hydrology, viewshed, interpolation, and raster algebra):

- **[Open interactive demo](https://maculraster-demo.ai.studio)**


## Distributed Files

| File | Format | Recommended Use |
| --- | --- | --- |
| `maculraster.js` | ES Module (readable) | Direct ESM import in modern apps or bundlers |
| `maculraster.min.js` | ES Module (minified) | Production CDN (`jsDelivr` / `unpkg`) |
| `maculraster.global.js` | Global IIFE (`window.MaculRaster`) | Classic `<script>` tag (Leaflet-style) |
| `src/` | Modular ES source files | Tree-shaking, inspection, extension |
| `LICENSE` | Verbatim Apache License 2.0 | Full license terms |
| `README.md` | Documentation | Usage guide and copyright/licensing overview |

## Quick Start

### 1. ES Module (CDN or local)
```js
import {
  RasterGrid,
  computeSlope,
  computeHillShade,
  computeFlowDirection,
  computeFlowAccumD8,
  evaluateRasterAlgebra,
} from './maculraster.js';

const dem = RasterGrid.fromEnvelope(
  { minX: 500000, minY: 4500000, maxX: 501000, maxY: 4501000 },
  10,
  -9999
);
dem.crs = 'EPSG:32632';

const slope = computeSlope(dem, { units: 'degrees' });
const shade = computeHillShade(dem, { azimuth: 315, altitude: 45 });
const fdir = computeFlowDirection(dem);
const facc = computeFlowAccumD8(fdir);
const masked = evaluateRasterAlgebra('a > 20 ? a : -9999', { a: slope });
```

### 2. Global `<script>` Tag
```html
<script src="./maculraster.global.js"></script>
<script>
  const { RasterGrid, computeSlope, VERSION } = window.MaculRaster;
  console.log('maculraster v' + VERSION);
</script>
```

### 3. Separation of Concerns
`maculraster.js` contains **only** numerical data structures and pure raster algorithms.
Host-application features (color ramps, `ImageData` rendering, GeoTIFF/elevation-tile adapters, Web Workers, tool registry, and UI localization) live in the companion **`maculgis-raster`** package.

## Included Algorithmic Domains
- **Core & Data Structures**: `RasterGrid`, `RasterLayer`, `WorldGridConverter`, `matrix`, `stats`, `window`, `MinHeap`, `BooleanBitArray2D`, `KdTree`
- **Terrain Analysis**: slope, aspect, curvature / local morphometry, real surface area (`EPSG:3857`, `EPSG:4326`, projected CRS), TPI/TRI/TWI/SPI, Weiss 6/10, ModLindsay, Wood/Dikau/Pennock/Herrington, hypsometry, band indices (NDVI, NDWI, VARI, EVI, MSAVI2, OSAVI, etc.)
- **Hydrology**: sink fill/breach, DEM reconditioning, flow direction (D8/MFD), flow accumulation (incl. SCA), channel network, main streams, watersheds/subbasins, flow distance, hydrologic indices, isochrones, snap pour points
- **Math & Statistics**: safe expression parser (no `eval`, supports `trunc`), raster algebra, scaling, ordinary least-squares `LinearRegression`, descriptive statistics, and JSON cross-tabulation
- **Distance & Cost**: Euclidean / cost / chamfer / Manhattan distances, cost analysis, least-cost pathway
- **Image Processing & Reclassification**: Gaussian / mean / least-squares smoothing, focal statistics, remove holes, crop valid data, RGB composite/split, resampling, reclassification (plain rule objects)
- **Overlay**: crop, overlay, sample, drape, mosaic, weighted layers, zonal statistics
- **Interpolation & Raster Creation**: IDW, Nearest Neighbour, Delaunay triangulation, Thin-Plate Spline (with `maxPoints` guard), density
- **Point Cloud & ASCII Parsers**: native `DataView`-based `LASReader` (ASPRS LAS 1.0–1.4, formats 0–3 and 6–10), ASCII cloud and grid parsers

## Copyright & Licensing

This package is distributed under the **Apache License, Version 2.0** (see [`LICENSE`](./LICENSE)).

```text
Copyright 2026 Giuseppe Aruta

Licensed under the Apache License, Version 2.0 (the "License");
you may not use this file except in compliance with the License.
You may obtain a copy of the License at

    http://www.apache.org/licenses/LICENSE-2.0
```

### Third-Party Attributions & Provenance Notes
- **Original algorithms & library design**: `Copyright 2026 Giuseppe Aruta` (Apache License 2.0).
- **`src/structures/KdTree.js`**: k-dimensional tree implementation inspired by the permissive `KdTree` design (`Copyright 2009 Rednaxela`, zlib-style license, compatible with Apache 2.0).
- **`src/algorithms/math/statistics/LinearRegression.js`**: clean-room implementation of ordinary least-squares (OLS) linear regression under Apache License 2.0 (`SPDX-License-Identifier: Apache-2.0`).
- **`src/algorithms/data/LASReader.js`**: implemented directly against the public **ASPRS LAS** binary specification using native `ArrayBuffer`/`DataView` (`SPDX-License-Identifier: Apache-2.0`).
- **`src/structures/BooleanBitArray2D.js`**: native `Uint8Array` bitset implementation (`SPDX-License-Identifier: Apache-2.0`).
- **`src/algorithms/math/statistics/StatisticsMath.js`**: pure re-export wrapper over the native `src/core/stats.js` module (`SPDX-License-Identifier: Apache-2.0`).
- **Academic & literature references**: comments mentioning published GIS methods (e.g., Tarboton, Barnes et al. / Lindsay 2016, Weiss, Wood, Chow, Watt & Chow, FAA, Velez, Sheridan, Linsley 1977) refer to mathematical formulas and conventions only — this library contains **no OpenJUMP, JTS, JEP, Sextante, Whitebox GAT, or GPL source code**.
- **Delaunay / image-interpolation background**: the original Java counterpart credited Prof. Dr.-Ing. Martin Schlueter / Dr. Barry Joe (`XYZ2DEM_Importer`, permissive MIT license) and ImageJ (public domain).

## Related Packages
- **`rasterTools.zip`** (Java / Eclipse): algorithm & model source project (`Apache-2.0` core + documented third-party exceptions).
- **`rasterToolsPlugin.zip`** (Java / Eclipse): OpenJUMP plugins, UI, utilities, and resources (`GPL-3.0`).
