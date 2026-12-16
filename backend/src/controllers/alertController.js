const mongoose = require('mongoose');
const Alert = require('../models/Alert');
const Project = require('../models/Project');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { createAlert } = require('../services/alertEngine');

const getAlerts = asyncHandler(async (req, res) => {
  const page = Math.max(1, parseInt(req.query.page, 10) || 1);
  const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 25));
  const skip = (page - 1) * limit;

  const filter = { user: req.user._id };
  if (req.query.projectId && mongoose.Types.ObjectId.isValid(req.query.projectId)) {
    filter.project = req.query.projectId;
  }
  if (req.query.isRead === 'true') filter.isRead = true;
  if (req.query.isRead === 'false') filter.isRead = false;
  if (req.query.type) filter.type = req.query.type;

  const [alerts, total, unreadCount] = await Promise.all([
    Alert.find(filter)
      .populate('project', 'name')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    Alert.countDocuments(filter),
    Alert.countDocuments({ user: req.user._id, isRead: false }),
  ]);

  res.status(200).json({
    success: true,
    data: {
      alerts,
      unreadCount,
      pagination: {
        page,
        limit,
        total,
        pages: Math.ceil(total / limit) || 1,
      },
    },
  });
});

const createManualOrRuleAlert = asyncHandler(async (req, res) => {
  const { projectId, type, severity, title, message, metadata } = req.body;

  const project = await Project.findById(projectId);
  if (!project) {
    throw new ApiError(404, 'Project not found.');
  }
  if (project.owner.toString() !== req.user._id.toString() && req.user.role !== 'admin') {
    throw new ApiError(403, 'You do not have permission to create alerts for this project.');
  }

  const io = req.app.get('io');
  const alert = await createAlert({
    userId: project.owner,
    projectId: project._id,
    type,
    severity: severity || 'warning',
    title,
    message,
    metadata: metadata || {},
    io,
  });

  res.status(201).json({
    success: true,
    message: 'Alert created.',
    data: { alert },
  });
});

const markAlertRead = asyncHandler(async (req, res) => {
  const { id } = req.params;
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new ApiError(400, 'Invalid alert ID.');
  }

  const alert = await Alert.findOneAndUpdate(
    { _id: id, user: req.user._id },
    { $set: { isRead: true } },
    { new: true }
  );

  if (!alert) {
    throw new ApiError(404, 'Alert not found.');
  }

  res.status(200).json({
    success: true,
    data: { alert },
  });
});

const markAllRead = asyncHandler(async (req, res) => {
  await Alert.updateMany({ user: req.user._id, isRead: false }, { $set: { isRead: true } });
  res.status(200).json({
    success: true,
    message: 'All alerts marked as read.',
  });
});

const deleteAlert = asyncHandler(async (req, res) => {
  const { id } = req.params;
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new ApiError(400, 'Invalid alert ID.');
  }
  const deleted = await Alert.findOneAndDelete({ _id: id, user: req.user._id });
  if (!deleted) {
    throw new ApiError(404, 'Alert not found.');
  }
  res.status(200).json({
    success: true,
    message: 'Alert deleted.',
  });
});

module.exports = {
  getAlerts,
  createManualOrRuleAlert,
  markAlertRead,
  markAllRead,
  deleteAlert,
};
