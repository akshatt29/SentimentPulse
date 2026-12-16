const asyncHandler = require('../utils/asyncHandler');
const analyticsService = require('../services/analyticsService');

const getOverviewAnalytics = asyncHandler(async (req, res) => {
  const data = await analyticsService.getProjectAnalytics(req.project._id, req.query);
  res.status(200).json({
    success: true,
    data,
  });
});

const getTrends = asyncHandler(async (req, res) => {
  const data = await analyticsService.getProjectTrends(req.project._id, req.query);
  res.status(200).json({
    success: true,
    data,
  });
});

const getKeywords = asyncHandler(async (req, res) => {
  const data = await analyticsService.getProjectKeywords(req.project._id, req.query);
  res.status(200).json({
    success: true,
    data,
  });
});

module.exports = {
  getOverviewAnalytics,
  getTrends,
  getKeywords,
};
