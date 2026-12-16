const dotenv = require('dotenv');
const path = require('path');

dotenv.config({ path: path.resolve(process.cwd(), '.env') });

const parseBool = (val, fallback = false) => {
  if (val === undefined || val === null || val === '') return fallback;
  return String(val).toLowerCase() === 'true';
};

const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  port: Number(process.env.PORT) || 5000,
  clientUrl: process.env.CLIENT_URL || 'http://localhost:5173',
  mongoUri: process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/sentimentpulse',
  jwtSecret: process.env.JWT_SECRET || 'dev_only_change_in_production_sentimentpulse_secret',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  nlpServiceUrl: (process.env.NLP_SERVICE_URL || 'http://127.0.0.1:8000').replace(/\/+$/, ''),
  nlpTimeoutMs: Number(process.env.NLP_TIMEOUT_MS) || 30000,
  redisEnabled: parseBool(process.env.REDIS_ENABLED, false),
  redisUrl: process.env.REDIS_URL || 'redis://127.0.0.1:6379',
  xBearerToken: process.env.X_BEARER_TOKEN || '',
  metaAccessToken: process.env.META_ACCESS_TOKEN || '',
  metaIgBusinessAccountId: process.env.META_IG_BUSINESS_ACCOUNT_ID || '',
  youtubeApiKey: process.env.YOUTUBE_API_KEY || '',
  rateLimitWindowMs: Number(process.env.RATE_LIMIT_WINDOW_MS) || 15 * 60 * 1000,
  rateLimitMax: Number(process.env.RATE_LIMIT_MAX) || 300,
  maxCsvSizeMb: Number(process.env.MAX_CSV_SIZE_MB) || 10,
};

module.exports = env;
