const multer = require('multer');
const path = require('path');
const env = require('../config/env');
const ApiError = require('../utils/ApiError');

const storage = multer.memoryStorage();

const fileFilter = (_req, file, cb) => {
  const ext = path.extname(file.originalname || '').toLowerCase();
  const allowedMimes = ['text/csv', 'application/vnd.ms-excel', 'text/plain', 'application/csv'];
  if (ext === '.csv' || allowedMimes.includes(file.mimetype)) {
    return cb(null, true);
  }
  return cb(new ApiError(400, 'Only .csv files are supported for dataset upload.'));
};

const csvUpload = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: env.maxCsvSizeMb * 1024 * 1024,
  },
});

module.exports = { csvUpload };
