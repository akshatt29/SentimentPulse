const axios = require('axios');

class CollectorConfigError extends Error {
  constructor(source, message) {
    super(message);
    this.name = 'CollectorConfigError';
    this.source = source;
    this.statusCode = 400;
  }
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const requestWithRetry = async (config, { retries = 2, baseDelayMs = 600 } = {}) => {
  let attempt = 0;
  while (true) {
    try {
      return await axios({ timeout: 15000, ...config });
    } catch (err) {
      const status = err.response?.status;
      const isRetryable = status === 429 || (status >= 500 && status < 600) || !err.response;
      if (!isRetryable || attempt >= retries) {
        throw err;
      }

      const retryAfterSec = Number(err.response?.headers?.['retry-after']);
      const delayMs = Number.isFinite(retryAfterSec) && retryAfterSec > 0
        ? Math.min(retryAfterSec * 1000, 10000)
        : baseDelayMs * Math.pow(2, attempt);

      attempt += 1;
      await sleep(delayMs);
    }
  }
};

module.exports = {
  CollectorConfigError,
  requestWithRetry,
};
