const { parse } = require('csv-parse/sync');

const VALID_SOURCES = new Set(['x', 'meta', 'youtube', 'csv', 'manual', 'demo']);

const pickField = (row, keys) => {
  for (const k of keys) {
    if (row[k] !== undefined && row[k] !== null && String(row[k]).trim() !== '') {
      return String(row[k]).trim();
    }
  }
  return '';
};

const parseCsvBuffer = (bufferOrString, { defaultSource = 'csv', defaultBrand = '', defaultProduct = '', isDemo = false } = {}) => {
  const rawContent = Buffer.isBuffer(bufferOrString)
    ? bufferOrString.toString('utf8')
    : String(bufferOrString || '');

  if (!rawContent.trim()) {
    return { records: [], errors: [{ row: 0, message: 'CSV file is empty.' }] };
  }

  let rows;
  try {
    rows = parse(rawContent, {
      columns: true,
      skip_empty_lines: true,
      trim: true,
      bom: true,
    });
  } catch (err) {
    return { records: [], errors: [{ row: 0, message: `Invalid CSV format: ${err.message}` }] };
  }

  if (!rows.length) {
    return { records: [], errors: [{ row: 0, message: 'CSV contains headers but no data rows.' }] };
  }

  const records = [];
  const errors = [];

  rows.forEach((row, idx) => {
    const rowNumber = idx + 2; // Account for 1-based index + header line
    const text = pickField(row, ['text', 'review', 'comment', 'content', 'message', 'post']);

    if (!text) {
      errors.push({ row: rowNumber, message: 'Missing required text/review/comment field.' });
      return;
    }

    const rawSource = pickField(row, ['source', 'platform']).toLowerCase();
    const source = VALID_SOURCES.has(rawSource) ? rawSource : defaultSource;

    const rawDate = pickField(row, ['publishedAt', 'published_at', 'date', 'created_at', 'timestamp']);
    let publishedAt = new Date();
    if (rawDate) {
      const parsedDate = new Date(rawDate);
      if (Number.isNaN(parsedDate.getTime())) {
        errors.push({ row: rowNumber, message: `Invalid date value "${rawDate}", defaulted to current time.` });
      } else {
        publishedAt = parsedDate;
      }
    }

    const toInt = (val) => {
      const n = parseInt(val, 10);
      return Number.isFinite(n) && n >= 0 ? n : 0;
    };

    records.push({
      source,
      externalId: pickField(row, ['externalId', 'external_id', 'id']) || null,
      text,
      authorHandle: pickField(row, ['authorHandle', 'author_handle', 'author', 'username']) || 'csv_import',
      authorName: pickField(row, ['authorName', 'author_name']),
      brand: pickField(row, ['brand']) || defaultBrand,
      product: pickField(row, ['product']) || defaultProduct,
      url: pickField(row, ['url', 'link']),
      languageHint: pickField(row, ['language', 'lang']),
      publishedAt,
      metrics: {
        likes: toInt(pickField(row, ['likes', 'like_count'])),
        shares: toInt(pickField(row, ['shares', 'retweets', 'retweet_count'])),
        comments: toInt(pickField(row, ['comments', 'replies', 'reply_count'])),
      },
      isDemo,
    });
  });

  return { records, errors };
};

module.exports = { parseCsvBuffer };
