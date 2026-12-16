const Alert = require('../models/Alert');
const Sentiment = require('../models/Sentiment');

const emitAlert = (io, alert) => {
  if (!io || !alert) return;
  io.to(`user:${alert.user.toString()}`).emit('alert:new', { alert });
  io.to(`project:${alert.project.toString()}`).emit('alert:new', { alert });
};

const createAlert = async ({ userId, projectId, type, severity = 'warning', title, message, metadata = {}, io = null }) => {
  const alert = await Alert.create({
    user: userId,
    project: projectId,
    type,
    severity,
    title,
    message,
    metadata,
  });
  emitAlert(io, alert);
  return alert;
};

/**
 * Evaluates negative sentiment threshold and trending keyword rules for a project.
 */
const evaluateProjectAlerts = async (project, { io = null } = {}) => {
  if (!project || project.alertConfig?.enableRealTimeAlerts === false) {
    return [];
  }

  const createdAlerts = [];
  const minPosts = project.alertConfig?.minPostsForAlert || 10;
  const negThreshold = project.alertConfig?.negativeThresholdPercent || 40;
  const trendingMin = project.alertConfig?.trendingKeywordMinCount || 5;

  const [totals] = await Sentiment.aggregate([
    { $match: { project: project._id } },
    {
      $group: {
        _id: null,
        total: { $sum: 1 },
        negative: { $sum: { $cond: [{ $eq: ['$sentiment', 'Negative'] }, 1, 0] } },
      },
    },
  ]);

  if (totals && totals.total >= minPosts) {
    const negativePct = Number(((totals.negative / totals.total) * 100).toFixed(1));
    if (negativePct >= negThreshold) {
      const recentWindow = new Date(Date.now() - 60 * 60 * 1000);
      const existing = await Alert.findOne({
        project: project._id,
        type: 'negative_spike',
        createdAt: { $gte: recentWindow },
      });
      if (!existing) {
        const alert = await createAlert({
          userId: project.owner,
          projectId: project._id,
          type: 'negative_spike',
          severity: negativePct >= negThreshold + 15 ? 'critical' : 'warning',
          title: `Negative sentiment spike on "${project.name}"`,
          message: `Negative sentiment reached ${negativePct}% (${totals.negative}/${totals.total} posts), exceeding your ${negThreshold}% threshold.`,
          metadata: { negativePct, totalPosts: totals.total, negativeCount: totals.negative },
          io,
        });
        createdAlerts.push(alert);
      }
    }
  }

  const topKeywords = await Sentiment.aggregate([
    { $match: { project: project._id } },
    { $unwind: '$keywords' },
    { $group: { _id: '$keywords', count: { $sum: 1 } } },
    { $match: { count: { $gte: trendingMin } } },
    { $sort: { count: -1 } },
    { $limit: 3 },
  ]);

  for (const kw of topKeywords) {
    const recentWindow = new Date(Date.now() - 6 * 60 * 60 * 1000);
    const existingKw = await Alert.findOne({
      project: project._id,
      type: 'trending_keyword',
      'metadata.keyword': kw._id,
      createdAt: { $gte: recentWindow },
    });
    if (!existingKw) {
      const alert = await createAlert({
        userId: project.owner,
        projectId: project._id,
        type: 'trending_keyword',
        severity: 'info',
        title: `Trending keyword detected: "${kw._id}"`,
        message: `Keyword "${kw._id}" appeared in ${kw.count} analyzed posts for "${project.name}".`,
        metadata: { keyword: kw._id, count: kw.count },
        io,
      });
      createdAlerts.push(alert);
    }
  }

  return createdAlerts;
};

module.exports = {
  createAlert,
  evaluateProjectAlerts,
};
