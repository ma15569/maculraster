/**
 * ImportCloudBinaryAlgorithm.js
 * Porting di org.openjump.core.rasterimage.algorithms.data.ImportCloudBinaryAlgorithm
 * Wrapper per l'importazione di nuvole di punti LiDAR binarie (.las).
 */
import { LASReader } from './LASReader.js';

/**
 * Legge un file LAS da ArrayBuffer restituendo header e array punti filtrati.
 * @param {ArrayBuffer} buffer
 * @param {object} [options]
 * @param {number} [options.step=1]
 * @param {number[]|null} [options.classifications=null]
 * @param {object|null} [options.envelope=null]
 * @param {number} [options.maxPoints=Infinity]
 */
export function importLASCloud(buffer, options = {}) {
  const reader = new LASReader(buffer);
  const points = reader.readAllPoints(options);
  return {
    header: reader.header,
    points,
    count: points.length,
  };
}

export default { importLASCloud };
