const mongoose = require('mongoose');
const Sentiment = require('../models/Sentiment');

const buildMatchStage = (projectId, query = {}) => {
  const match = {
    project: new mongoose.Types.ObjectId(projectId),
  };

  if (query.startDate || query.endDate) {
    match.publishedAt = {};
    if (query.startDate) match.publishedAt.$gte = new Date(query.startDate);
    if (query.endDate) match.publishedAt.$lte = new Date(query.endDate);
  }

  const source = query.source || query.platform;
  if (source) {
    const sources = String(source).split(',').map((s) => s.trim()).filter(Boolean);
    if (sources.length === 1) match.source = sources[0];
    else if (sources.length > 1) match.source = { $in: sources };
  }

  if (query.sentiment) {
    const sentiments = String(query.sentiment).split(',').map((s) => s.trim()).filter(Boolean);
    if (sentiments.length === 1) match.sentiment = sentiments[0];
    else if (sentiments.length > 1) match.sentiment = { $in: sentiments };
  }

  if (query.brand) {
    const brands = String(query.brand).split(',').map((s) => s.trim()).filter(Boolean);
    if (brands.length === 1) match.brand = brands[0];
    else if (brands.length > 1) match.brand = { $in: brands };
  }

  if (query.product) {
    match.product = String(query.product).trim();
  }

  if (query.keyword && String(query.keyword).trim()) {
    const escaped = String(query.keyword).trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(escaped, 'i');
    match.$or = [{ cleanedText: regex }, { keywords: regex }, { hashtags: regex }];
  }

  if (query.excludeSpam === 'true') {
    match['spam.isSpam'] = { $ne: true };
  }

  return match;
};

const pct = (part, total) => (total > 0 ? Number(((part / total) * 100).toFixed(1)) : 0);

const getProjectAnalytics = async (projectId, query = {}) => {
  const match = buildMatchStage(projectId, query);

  const [facetResult] = await Sentiment.aggregate([
    { $match: match },
    {
      $facet: {
        summary: [
          {
            $group: {
              _id: null,
              totalPosts: { $sum: 1 },
              positiveCount: { $sum: { $cond: [{ $eq: ['$sentiment', 'Positive'] }, 1, 0] } },
              negativeCount: { $sum: { $cond: [{ $eq: ['$sentiment', 'Negative'] }, 1, 0] } },
              neutralCount: { $sum: { $cond: [{ $eq: ['$sentiment', 'Neutral'] }, 1, 0] } },
              mixedCount: { $sum: { $cond: [{ $eq: ['$sentiment', 'Mixed'] }, 1, 0] } },
              spamCount: { $sum: { $cond: [{ $eq: ['$spam.isSpam', true] }, 1, 0] } },
              avgConfidence: { $avg: '$confidence' },
              avgJoy: { $avg: '$emotions.joy' },
              avgAnger: { $avg: '$emotions.anger' },
              avgSadness: { $avg: '$emotions.sadness' },
              avgFear: { $avg: '$emotions.fear' },
              avgSurprise: { $avg: '$emotions.surprise' },
              avgDisgust: { $avg: '$emotions.disgust' },
            },
          },
        ],
        emotions: [
          { $group: { _id: '$dominantEmotion', count: { $sum: 1 } } },
          { $sort: { count: -1 } },
        ],
        platforms: [
          {
            $group: {
              _id: '$source',
              total: { $sum: 1 },
              Positive: { $sum: { $cond: [{ $eq: ['$sentiment', 'Positive'] }, 1, 0] } },
              Negative: { $sum: { $cond: [{ $eq: ['$sentiment', 'Negative'] }, 1, 0] } },
              Neutral: { $sum: { $cond: [{ $eq: ['$sentiment', 'Neutral'] }, 1, 0] } },
              Mixed: { $sum: { $cond: [{ $eq: ['$sentiment', 'Mixed'] }, 1, 0] } },
            },
          },
          { $sort: { total: -1 } },
        ],
        brands: [
          { $match: { brand: { $nin: ['', null] } } },
          {
            $group: {
              _id: '$brand',
              total: { $sum: 1 },
              Positive: { $sum: { $cond: [{ $eq: ['$sentiment', 'Positive'] }, 1, 0] } },
              Negative: { $sum: { $cond: [{ $eq: ['$sentiment', 'Negative'] }, 1, 0] } },
              Neutral: { $sum: { $cond: [{ $eq: ['$sentiment', 'Neutral'] }, 1, 0] } },
              Mixed: { $sum: { $cond: [{ $eq: ['$sentiment', 'Mixed'] }, 1, 0] } },
              avgConfidence: { $avg: '$confidence' },
            },
          },
          { $sort: { total: -1 } },
        ],
        products: [
          { $match: { product: { $nin: ['', null] } } },
          {
            $group: {
              _id: '$product',
              total: { $sum: 1 },
              Positive: { $sum: { $cond: [{ $eq: ['$sentiment', 'Positive'] }, 1, 0] } },
              Negative: { $sum: { $cond: [{ $eq: ['$sentiment', 'Negative'] }, 1, 0] } },
              Neutral: { $sum: { $cond: [{ $eq: ['$sentiment', 'Neutral'] }, 1, 0] } },
              Mixed: { $sum: { $cond: [{ $eq: ['$sentiment', 'Mixed'] }, 1, 0] } },
            },
          },
          { $sort: { total: -1 } },
        ],
        aspects: [
          { $unwind: '$aspects' },
          {
            $group: {
              _id: '$aspects.aspect',
              total: { $sum: 1 },
              Positive: { $sum: { $cond: [{ $eq: ['$aspects.sentiment', 'Positive'] }, 1, 0] } },
              Negative: { $sum: { $cond: [{ $eq: ['$aspects.sentiment', 'Negative'] }, 1, 0] } },
              Neutral: { $sum: { $cond: [{ $eq: ['$aspects.sentiment', 'Neutral'] }, 1, 0] } },
              Mixed: { $sum: { $cond: [{ $eq: ['$aspects.sentiment', 'Mixed'] }, 1, 0] } },
            },
          },
          { $sort: { total: -1 } },
          { $limit: 12 },
        ],
        languages: [
          { $group: { _id: '$language', count: { $sum: 1 } } },
          { $sort: { count: -1 } },
        ],
      },
    },
  ]);

  const rawSummary = facetResult?.summary?.[0] || {
    totalPosts: 0,
    positiveCount: 0,
    negativeCount: 0,
    neutralCount: 0,
    mixedCount: 0,
    spamCount: 0,
    avgConfidence: 0,
  };

  const total = rawSummary.totalPosts || 0;
  const kpis = {
    totalPosts: total,
    positiveCount: rawSummary.positiveCount || 0,
    negativeCount: rawSummary.negativeCount || 0,
    neutralCount: rawSummary.neutralCount || 0,
    mixedCount: rawSummary.mixedCount || 0,
    spamCount: rawSummary.spamCount || 0,
    positivePercentage: pct(rawSummary.positiveCount || 0, total),
    negativePercentage: pct(rawSummary.negativeCount || 0, total),
    neutralPercentage: pct(rawSummary.neutralCount || 0, total),
    mixedPercentage: pct(rawSummary.mixedCount || 0, total),
    avgConfidence: total ? Number((rawSummary.avgConfidence || 0).toFixed(3)) : 0,
  };

  const sentimentDistribution = [
    { name: 'Positive', value: kpis.positiveCount, percentage: kpis.positivePercentage },
    { name: 'Negative', value: kpis.negativeCount, percentage: kpis.negativePercentage },
    { name: 'Neutral', value: kpis.neutralCount, percentage: kpis.neutralPercentage },
    { name: 'Mixed', value: kpis.mixedCount, percentage: kpis.mixedPercentage },
  ];

  const emotionDistribution = (facetResult?.emotions || []).map((e) => ({
    emotion: e._id || 'neutral',
    count: e.count,
  }));

  const platformComparison = (facetResult?.platforms || []).map((p) => ({
    source: p._id,
    total: p.total,
    Positive: p.Positive,
    Negative: p.Negative,
    Neutral: p.Neutral,
    Mixed: p.Mixed,
    positivePct: pct(p.Positive, p.total),
    negativePct: pct(p.Negative, p.total),
  }));

  const brandComparison = (facetResult?.brands || []).map((b) => ({
    brand: b._id,
    total: b.total,
    Positive: b.Positive,
    Negative: b.Negative,
    Neutral: b.Neutral,
    Mixed: b.Mixed,
    positivePct: pct(b.Positive, b.total),
    negativePct: pct(b.Negative, b.total),
    avgConfidence: Number((b.avgConfidence || 0).toFixed(3)),
  }));

  const productComparison = (facetResult?.products || []).map((p) => ({
    product: p._id,
    total: p.total,
    Positive: p.Positive,
    Negative: p.Negative,
    Neutral: p.Neutral,
    Mixed: p.Mixed,
    positivePct: pct(p.Positive, p.total),
    negativePct: pct(p.Negative, p.total),
  }));

  const aspectBreakdown = (facetResult?.aspects || []).map((a) => ({
    aspect: a._id,
    total: a.total,
    Positive: a.Positive,
    Negative: a.Negative,
    Neutral: a.Neutral,
    Mixed: a.Mixed,
    positivePct: pct(a.Positive, a.total),
    negativePct: pct(a.Negative, a.total),
  }));

  const languages = (facetResult?.languages || []).map((l) => ({
    language: l._id || 'en',
    count: l.count,
  }));

  return {
    kpis,
    sentimentDistribution,
    emotionDistribution,
    platformComparison,
    brandComparison,
    productComparison,
    aspectBreakdown,
    languages,
  };
};

const computeLinearForecast = (series, horizon = 3) => {
  if (!series || series.length < 3) return [];
  const n = series.length;
  const xs = series.map((_, i) => i);
  const sumX = xs.reduce((a, b) => a + b, 0);
  const sumX2 = xs.reduce((a, b) => a + b * b, 0);
  const denom = n * sumX2 - sumX * sumX;
  if (denom === 0) return [];

  const regress = (vals) => {
    const sumY = vals.reduce((a, b) => a + b, 0);
    const sumXY = vals.reduce((a, y, i) => a + i * y, 0);
    const slope = (n * sumXY - sumX * sumY) / denom;
    const intercept = (sumY - slope * sumX) / n;
    return (x) => Math.max(0, Math.min(100, Number((slope * x + intercept).toFixed(1))));
  };

  const predPos = regress(series.map((s) => s.positivePct));
  const predNeg = regress(series.map((s) => s.negativePct));

  const lastDate = new Date(series[series.length - 1].date);
  const validLastDate = !Number.isNaN(lastDate.getTime());

  const out = [];
  for (let step = 1; step <= horizon; step += 1) {
    const idx = n - 1 + step;
    let label = `+${step}d`;
    if (validLastDate) {
      const next = new Date(lastDate);
      next.setUTCDate(next.getUTCDate() + step);
      label = next.toISOString().slice(0, 10);
    }
    out.push({
      date: label,
      positivePct: predPos(idx),
      negativePct: predNeg(idx),
      isForecast: true,
    });
  }
  return out;
};

const getProjectTrends = async (projectId, query = {}) => {
  const match = buildMatchStage(projectId, query);
  const dateFormat = query.granularity === 'hour' ? '%Y-%m-%d %H:00' : '%Y-%m-%d';

  const rows = await Sentiment.aggregate([
    { $match: match },
    {
      $group: {
        _id: { $dateToString: { format: dateFormat, date: '$publishedAt' } },
        total: { $sum: 1 },
        Positive: { $sum: { $cond: [{ $eq: ['$sentiment', 'Positive'] }, 1, 0] } },
        Negative: { $sum: { $cond: [{ $eq: ['$sentiment', 'Negative'] }, 1, 0] } },
        Neutral: { $sum: { $cond: [{ $eq: ['$sentiment', 'Neutral'] }, 1, 0] } },
        Mixed: { $sum: { $cond: [{ $eq: ['$sentiment', 'Mixed'] }, 1, 0] } },
      },
    },
    { $sort: { _id: 1 } },
  ]);

  const trends = rows.map((r) => ({
    date: r._id,
    total: r.total,
    Positive: r.Positive,
    Negative: r.Negative,
    Neutral: r.Neutral,
    Mixed: r.Mixed,
    positivePct: pct(r.Positive, r.total),
    negativePct: pct(r.Negative, r.total),
    netScore: Number((((r.Positive - r.Negative) / Math.max(1, r.total)) * 100).toFixed(1)),
    isForecast: false,
  }));

  const forecast = query.granularity === 'hour' ? [] : computeLinearForecast(trends, 3);

  return { trends, forecast };
};

const getProjectKeywords = async (projectId, query = {}) => {
  const match = buildMatchStage(projectId, query);
  const limit = Math.min(50, Math.max(5, parseInt(query.limit, 10) || 20));

  const [result] = await Sentiment.aggregate([
    { $match: match },
    {
      $facet: {
        keywords: [
          { $unwind: '$keywords' },
          {
            $group: {
              _id: '$keywords',
              count: { $sum: 1 },
              Positive: { $sum: { $cond: [{ $eq: ['$sentiment', 'Positive'] }, 1, 0] } },
              Negative: { $sum: { $cond: [{ $eq: ['$sentiment', 'Negative'] }, 1, 0] } },
              Neutral: { $sum: { $cond: [{ $eq: ['$sentiment', 'Neutral'] }, 1, 0] } },
              Mixed: { $sum: { $cond: [{ $eq: ['$sentiment', 'Mixed'] }, 1, 0] } },
            },
          },
          { $sort: { count: -1 } },
          { $limit: limit },
        ],
        phrases: [
          { $unwind: '$phrases' },
          { $group: { _id: '$phrases', count: { $sum: 1 } } },
          { $sort: { count: -1 } },
          { $limit: limit },
        ],
        hashtags: [
          { $unwind: '$hashtags' },
          {
            $group: {
              _id: '$hashtags',
              count: { $sum: 1 },
              Positive: { $sum: { $cond: [{ $eq: ['$sentiment', 'Positive'] }, 1, 0] } },
              Negative: { $sum: { $cond: [{ $eq: ['$sentiment', 'Negative'] }, 1, 0] } },
            },
          },
          { $sort: { count: -1 } },
          { $limit: limit },
        ],
      },
    },
  ]);

  const keywords = (result?.keywords || []).map((k) => {
    const counts = { Positive: k.Positive, Negative: k.Negative, Neutral: k.Neutral, Mixed: k.Mixed };
    const dominantSentiment = Object.keys(counts).reduce((a, b) => (counts[a] >= counts[b] ? a : b));
    return {
      keyword: k._id,
      count: k.count,
      Positive: k.Positive,
      Negative: k.Negative,
      Neutral: k.Neutral,
      Mixed: k.Mixed,
      dominantSentiment,
    };
  });

  const phrases = (result?.phrases || []).map((p) => ({
    phrase: p._id,
    count: p.count,
  }));

  const hashtags = (result?.hashtags || []).map((h) => ({
    hashtag: h._id,
    count: h.count,
    Positive: h.Positive,
    Negative: h.Negative,
  }));

  return { keywords, phrases, hashtags };
};

module.exports = {
  buildMatchStage,
  getProjectAnalytics,
  getProjectTrends,
  getProjectKeywords,
};
