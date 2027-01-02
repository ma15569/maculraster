/**
 * maculraster.js — Standalone pure-JavaScript raster analysis library.
 * Zero dependencies. Runs in Browser, Web Workers, Deno, Bun, and Node.js.
 *
 * No DOM, no Canvas, no UI color palettes, no i18n, no GeoTIFF/file IO.
 * Designed for CDN / ESM / npm distribution alongside Leaflet, Turf.js, or OpenLayers.
 */

export const VERSION = '1.0.0';

// Core & Models
export { RasterGrid, createTypedArray } from './core/RasterGrid.js';
export { solveLinearSystem, solveLeastSquares, invertMatrix } from './core/matrix.js';
export * as StatsCore from './core/stats.js';
export { readValidWindow3x3, computeWindowDerivatives, forEachWindow3x3 } from './core/window.js';
export { HydroCell, MinHeap } from './model/HydroCell.js';
export { PriorityGridCell } from './model/PriorityGridCell.js';
export { RasterLayer, DIR_DX, DIR_DY, DIR_ARCGIS, DIR_QGIS, DIR_DEGREE, DIR_OPPOSITE } from './model/RasterLayer.js';
export { WorldGridConverter, getWorldCoordsFromGridCoords, getGridCoordsFromWorldCoords } from './converter/WorldGridConverter.js';

// Data Structures
export { BooleanBitArray2D } from './structures/BooleanBitArray2D.js';
export { KdTree, createSqrEuclidTree, createWeightedSqrEuclidTree, createManhattanTree, createChebyshevTree, createChamferTree } from './structures/KdTree.js';

// Pure Utilities
export { MathUtils } from './utils/MathUtils.js';
export { StringUtils } from './utils/StringUtils.js';
export * as DataUtils from './utils/DataUtils.js';
export * as RasterUtils from './utils/RasterUtils.js';
export * as VectorUtils from './utils/VectorUtils.js';

// Data & Point Cloud Parsers
export { LASReader } from './algorithms/data/LASReader.js';
export { parseCloudASCII } from './algorithms/data/ImportCloudASCIIAlgorithm.js';
export { importLASCloud } from './algorithms/data/ImportCloudBinaryAlgorithm.js';
export * as ImportRasterData from './algorithms/data/ImportRasterDataAlgorithm.js';

// Distance & Cost
export { computeDistances } from './algorithms/distance/DistancesAlgorithm.js';
export { computeCostAnalysis } from './algorithms/distance/CostAnalysisAlgorithm.js';
export { computeCostPathway } from './algorithms/distance/CostPathwayAlgorithm.js';

// Hydrology
export { getNeighborDistances, computeDownslopeDirs, traverseUpstream } from './algorithms/hydrology/hydroCore.js';
export { removeSinks } from './algorithms/hydrology/RemoveSinksAlgorithm.js';
export { findOutletsAndSinks } from './algorithms/hydrology/FindOutletsAndSinksAlgorithm.js';
export { reconditionDEM } from './algorithms/hydrology/ReconditioningDEMAlgorithm.js';
export { computeFlowDirection, resolveFlatsGarbrechtMartz } from './algorithms/hydrology/FlowDirectionAlgorithm.js';
export { computeFlowAccumD8 } from './algorithms/hydrology/FlowAccumD8Algorithm.js';
export { computeFlowAccumMFD } from './algorithms/hydrology/FlowAccumMFDAlgorithm.js';
export { extractChannelNetwork } from './algorithms/hydrology/ChannelNetworkAlgorithm.js';
export { findMainStream } from './algorithms/hydrology/FindMainStreamsAlgorithm.js';
export { computeWatersheds } from './algorithms/hydrology/WatershedsAlgorithm.js';
export { extractByOutlets } from './algorithms/hydrology/ElementsByOutletsAlgorithm.js';
export { watershedsByRivers } from './algorithms/hydrology/WatershedByRiversAlgorithm.js';
export { computeFlowDistance, distanceToAllOutlets } from './algorithms/hydrology/DistanceToAllOutletsAlgorithm.js';
export { distanceToOutlet } from './algorithms/hydrology/DistanceToOutletAlgorithm.js';
export { distancesToChannelNetwork } from './algorithms/hydrology/DistancesToChannelNetworkAlgorithm.js';
export { computeHydrologicIndices } from './algorithms/hydrology/HydrologicIndicesAlgorithm.js';
export { timeOfConcentration, TC_EQUATIONS } from './algorithms/hydrology/IsochronesUtils.js';
export { computeIsochrones } from './algorithms/hydrology/IsochronesAlgorithm.js';
export { snapPourPoints } from './algorithms/hydrology/SnapPourPointsAlgorithm.js';

// Image Processing & Reclassification
export { makeGaussianKernel1D, gaussianBlur2D } from './algorithms/imageprocessing/GaussianBlur.js';
export { gaussianSmooth, leastSquaresSmooth, meanSmooth } from './algorithms/imageprocessing/SmoothAlgorithm.js';
export { cropToValidData } from './algorithms/imageprocessing/CropToValidDataAlgorithm.js';
export { createColourComposite } from './algorithms/imageprocessing/CreateColourCompositeAlgorithm.js';
export { splitColourComposite } from './algorithms/imageprocessing/SplitColourCompositeAlgorithm.js';
export { focalStatistics } from './algorithms/imageprocessing/FocalStatisticsAlgorithm.js';
export { removeHoles } from './algorithms/imageprocessing/RemoveHolesAlgorithm.js';
export { sampleInterpolated } from './algorithms/imageprocessing/ResampleInterpolation.js';
export { resampleExtension } from './algorithms/imageprocessing/ResampleExtensionAlgorithm.js';
export { resampleResolution } from './algorithms/imageprocessing/ResampleResolutionAlgorithm.js';
export { reclassify, buildEqualIntervalRules, buildQuantileRules, parseReclassCSV } from './algorithms/reclasstools/ReclassAlgorithm.js';

// Lighting & Visibility
export { computeHillShade } from './algorithms/lightning/HillShadeAlgorithm.js';
export { computeViewshed, computeMultipleViewshed } from './algorithms/lightning/VisibilityAlgorithm.js';

// Math & Statistics
export { compileExpression } from './algorithms/math/ExpressionParser.js';
export { evaluateRasterAlgebra } from './algorithms/math/RasterAlgebraAlgorithm.js';
export { scaleRaster } from './algorithms/math/RasterScalingAlgorithm.js';
export { LinearRegression } from './algorithms/math/statistics/LinearRegression.js';
export * as StatisticsMath from './algorithms/math/statistics/StatisticsMath.js';
export * as StatisticsCoefficients from './algorithms/math/statistics/StatisticsCoefficients.js';
export * as StatisticAlgorithm from './algorithms/math/statistics/StatisticAlgorithm.js';

// Overlay Tools
export { cropRaster } from './algorithms/overlaytools/CropRasterAlgorithm.js';
export { overlayRasters } from './algorithms/overlaytools/DataOverlayAlgorithm.js';
export { samplePoints } from './algorithms/overlaytools/SampleAlgorithm.js';
export { drapeCoordinates } from './algorithms/overlaytools/DrapeAlgorithm.js';
export { mosaicRasters } from './algorithms/overlaytools/MosaicAlgorithm.js';
export { weightedLayers } from './algorithms/overlaytools/WeightedLayersAlgorithm.js';
export { zonalStatisticsByRaster, zonalStatisticsByPolygons } from './algorithms/overlaytools/ZonalStatisticsAlgorithm.js';

// Raster Creation & Interpolation
export { computeDensity } from './algorithms/rastercreation/DensityAlgorithm.js';
export { triangulateDelaunay, barycentricCoords } from './algorithms/rastercreation/interpolation/DelaunayTriangulationUtils.js';
export { interpolateDelaunay } from './algorithms/rastercreation/interpolation/DelaunayTriangulationAlgorithm.js';
export { interpolateIDW } from './algorithms/rastercreation/interpolation/IDWInterpolationAlgorithm.js';
export { interpolateNearestNeighbour } from './algorithms/rastercreation/interpolation/NearestNeighbourAlgorithm.js';
export { interpolateTPS } from './algorithms/rastercreation/interpolation/SplineInterpolationAlgorithm.js';

// Terrain Analysis
export { computeSpectralIndex } from './algorithms/terrain/bandArithmetics/BandArithmeticIndicesAlgorithm.js';
export { computeSlope, computeAspect } from './algorithms/terrain/derivates/PrimaryDerivatesAlgorithm.js';
export { computeLocalMorphometry } from './algorithms/terrain/derivates/LocalMorphometryAlgorithm.js';
export { computeRealArea } from './algorithms/terrain/derivates/RealAreaAlgorithm.js';
export * as TopographicIndices from './algorithms/terrain/indices/TopographicIndicesAlgorithm.js';
export * as LandformClassification from './algorithms/terrain/landformclassification/LandformClassificationAlgorithm.js';
export { classifyLandform, classifyModLindsay } from './algorithms/terrain/landformclassification/LandformClassificationAlgorithm.js';
export { classifyWeiss6, classifyWeiss10 } from './algorithms/terrain/landformclassification/WeissClassificationAlgorithm.js';
export { computeHypsometry } from './algorithms/terrain/tools/HypsometricAlgorithm.js';
