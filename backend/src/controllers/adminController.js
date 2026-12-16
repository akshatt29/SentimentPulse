const mongoose = require('mongoose');
const User = require('../models/User');
const Project = require('../models/Project');
const Post = require('../models/Post');
const Sentiment = require('../models/Sentiment');
const Alert = require('../models/Alert');
const Report = require('../models/Report');
const SystemLog = require('../models/SystemLog');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const nlpClient = require('../services/nlpClient');
const { listDemoDatasets } = require('../services/collectors/demoCollector');

const getAdminOverview = asyncHandler(async (_req, res) => {
  const [
    totalUsers,
    activeUsers,
    totalProjects,
    totalPosts,
    totalSentiments,
    totalAlerts,
    totalReports,
    errorCount,
    apiUsageAgg,
    nlpHealth,
  ] = await Promise.all([
    User.countDocuments(),
    User.countDocuments({ isActive: true }),
    Project.countDocuments(),
    Post.countDocuments(),
    Sentiment.countDocuments(),
    Alert.countDocuments(),
    Report.countDocuments(),
    SystemLog.countDocuments({ level: 'error' }),
    SystemLog.aggregate([
      { $group: { _id: '$category', count: { $sum: 1 }, errors: { $sum: { $cond: [{ $eq: ['$level', 'error'] }, 1, 0] } } } },
      { $sort: { count: -1 } },
    ]),
    nlpClient.checkNlpHealth(),
  ]);

  res.status(200).json({
    success: true,
    data: {
      totals: {
        users: totalUsers,
        activeUsers,
        projects: totalProjects,
        posts: totalPosts,
        sentiments: totalSentiments,
        alerts: totalAlerts,
        reports: totalReports,
        errors: errorCount,
      },
      apiUsage: apiUsageAgg.map((a) => ({
        category: a._id,
        totalEvents: a.count,
        errorCount: a.errors,
      })),
      nlpStatus: nlpHealth,
    },
  });
});

const getUsers = asyncHandler(async (req, res) => {
  const page = Math.max(1, parseInt(req.query.page, 10) || 1);
  const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 20));
  const skip = (page - 1) * limit;

  const [users, total] = await Promise.all([
    User.find().sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
    User.countDocuments(),
  ]);

  const userIds = users.map((u) => u._id);
  const projectCounts = await Project.aggregate([
    { $match: { owner: { $in: userIds } } },
    { $group: { _id: '$owner', count: { $sum: 1 } } },
  ]);
  const projMap = new Map(projectCounts.map((p) => [p._id.toString(), p.count]));

  res.status(200).json({
    success: true,
    data: {
      users: users.map((u) => {
        const { password: _pw, __v: _v, ...safe } = u;
        return { ...safe, projectCount: projMap.get(u._id.toString()) || 0 };
      }),
      pagination: { page, limit, total, pages: Math.ceil(total / limit) || 1 },
    },
  });
});

const updateUserStatusOrRole = asyncHandler(async (req, res) => {
  const { id } = req.params;
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new ApiError(400, 'Invalid user ID.');
  }

  const { isActive, role } = req.body;
  if (id === req.user._id.toString() && isActive === false) {
    throw new ApiError(400, 'Administrators cannot deactivate their own account.');
  }

  const updates = {};
  if (typeof isActive === 'boolean') updates.isActive = isActive;
  if (role && ['user', 'admin'].includes(role)) updates.role = role;

  const updated = await User.findByIdAndUpdate(id, updates, { new: true });
  if (!updated) {
    throw new ApiError(404, 'User not found.');
  }

  res.status(200).json({
    success: true,
    message: 'User updated successfully.',
    data: { user: updated.toJSON() },
  });
});

const getAllProjects = asyncHandler(async (req, res) => {
  const page = Math.max(1, parseInt(req.query.page, 10) || 1);
  const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 20));
  const skip = (page - 1) * limit;

  const [projects, total] = await Promise.all([
    Project.find()
      .populate('owner', 'name email role')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    Project.countDocuments(),
  ]);

  res.status(200).json({
    success: true,
    data: {
      projects,
      pagination: { page, limit, total, pages: Math.ceil(total / limit) || 1 },
    },
  });
});

const getSystemLogs = asyncHandler(async (req, res) => {
  const page = Math.max(1, parseInt(req.query.page, 10) || 1);
  const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 30));
  const skip = (page - 1) * limit;

  const filter = {};
  if (req.query.level && ['info', 'warn', 'error'].includes(req.query.level)) {
    filter.level = req.query.level;
  }
  if (req.query.category && ['api', 'nlp', 'collector', 'auth', 'system'].includes(req.query.category)) {
    filter.category = req.query.category;
  }

  const [logs, total] = await Promise.all([
    SystemLog.find(filter)
      .populate('user', 'name email')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    SystemLog.countDocuments(filter),
  ]);

  res.status(200).json({
    success: true,
    data: {
      logs,
      pagination: { page, limit, total, pages: Math.ceil(total / limit) || 1 },
    },
  });
});

const getDatasetsAdmin = asyncHandler(async (_req, res) => {
  res.status(200).json({
    success: true,
    data: {
      datasets: listDemoDatasets(),
    },
  });
});

module.exports = {
  getAdminOverview,
  getUsers,
  updateUserStatusOrRole,
  getAllProjects,
  getSystemLogs,
  getDatasetsAdmin,
};
