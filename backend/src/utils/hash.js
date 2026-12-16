const crypto = require('crypto');

const normalizeForHash = (text = '') =>
  String(text)
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();

const computeContentHash = (text, source = '') => {
  const normalized = `${String(source).toLowerCase()}::${normalizeForHash(text)}`;
  return crypto.createHash('sha256').update(normalized).digest('hex');
};

const sanitizeText = (text = '') =>
  String(text)
    .replace(/\u0000/g, '')
    .trim()
    .slice(0, 5000);

module.exports = {
  normalizeForHash,
  computeContentHash,
  sanitizeText,
};
