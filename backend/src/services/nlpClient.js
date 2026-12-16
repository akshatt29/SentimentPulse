const axios = require('axios');
const env = require('../config/env');
const logger = require('../config/logger');
const SystemLog = require('../models/SystemLog');

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const postWithRetry = async (url, payload, { retries = 2 } = {}) => {
  let attempt = 0;
  while (true) {
    try {
      const res = await axios.post(url, payload, {
        timeout: env.nlpTimeoutMs,
        headers: { 'Content-Type': 'application/json' },
      });
      return res.data;
    } catch (err) {
      const status = err.response?.status;
      const retryable = !err.response || status >= 500;
      if (!retryable || attempt >= retries) {
        throw err;
      }
      attempt += 1;
      await sleep(300 * attempt);
    }
  }
};

const analyzeSingle = async ({ text, languageHint = null, targetAspects = null, userId = null, projectId = null }) => {
  const started = Date.now();
  try {
    const data = await postWithRetry(`${env.nlpServiceUrl}/api/v1/analyze`, {
      text,
      language_hint: languageHint,
      target_aspects: targetAspects,
    });
    return data;
  } catch (err) {
    const detail = err.response?.data?.detail || err.message;
    logger.error(`NLP single analysis failed: ${detail}`);
    await SystemLog.create({
      level: 'error',
      category: 'nlp',
      user: userId,
      project: projectId,
      endpoint: '/api/v1/analyze',
      method: 'POST',
      statusCode: err.response?.status || 503,
      durationMs: Date.now() - started,
      message: `NLP service error: ${detail}`,
    }).catch(() => {});
    throw new Error(`NLP service unavailable or failed: ${detail}`);
  }
};

const analyzeBatch = async (items, { userId = null, projectId = null } = {}) => {
  if (!items || !items.length) return [];
  const started = Date.now();
  try {
    const data = await postWithRetry(`${env.nlpServiceUrl}/api/v1/analyze/batch`, {
      items: items.map((item) => ({
        id: String(item.id),
        text: item.text,
        language_hint: item.languageHint || null,
        target_aspects: item.targetAspects || null,
      })),
    });
    return data.results || [];
  } catch (err) {
    const detail = err.response?.data?.detail || err.message;
    logger.error(`NLP batch analysis failed: ${detail}`);
    await SystemLog.create({
      level: 'error',
      category: 'nlp',
      user: userId,
      project: projectId,
      endpoint: '/api/v1/analyze/batch',
      method: 'POST',
      statusCode: err.response?.status || 503,
      durationMs: Date.now() - started,
      message: `NLP batch service error: ${detail}`,
    }).catch(() => {});
    throw new Error(`NLP batch service unavailable or failed: ${detail}`);
  }
};

const checkNlpHealth = async () => {
  try {
    const res = await axios.get(`${env.nlpServiceUrl}/health`, { timeout: 3000 });
    return { ok: res.data?.status === 'ok', details: res.data };
  } catch (err) {
    return { ok: false, error: err.message };
  }
};

module.exports = {
  analyzeSingle,
  analyzeBatch,
  checkNlpHealth,
};
