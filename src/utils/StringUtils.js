/**
 * StringUtils.js
 * Porting di org.openjump.core.rasterimage.utils.StringUtils
 */
export function removeAccents(str) {
  if (!str) return '';
  return String(str)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

export function sanitizeIdentifier(str) {
  return removeAccents(str)
    .replace(/[^a-zA-Z0-9_]+/g, '_')
    .replace(/^_+|_+$/g, '');
}

export function formatNumber(val, decimals = 3) {
  if (!Number.isFinite(val)) return 'N/D';
  return Number(val).toFixed(decimals);
}

export function splitLines(text) {
  return String(text ?? '').split(/\r?\n/);
}

export function getExtension(filename) {
  const idx = String(filename ?? '').lastIndexOf('.');
  return idx >= 0 ? filename.slice(idx + 1).toLowerCase() : '';
}

export function stripExtension(filename) {
  const idx = String(filename ?? '').lastIndexOf('.');
  return idx >= 0 ? filename.slice(0, idx) : String(filename ?? '');
}

export const StringUtils = {
  removeAccents,
  sanitizeIdentifier,
  formatNumber,
  splitLines,
  getExtension,
  stripExtension,
};

export default StringUtils;
