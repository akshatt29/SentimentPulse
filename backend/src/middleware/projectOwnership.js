const mongoose = require('mongoose');
const Project = require('../models/Project');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');

/**
 * Loads the target project and verifies that the authenticated user owns it
 * (or is an administrator). Expects `:id` or `:projectId` in req.params.
 */
const requireProjectAccess = asyncHandler(async (req, _res, next) => {
  const projectId = req.params.projectId || req.params.id;
  if (!projectId || !mongoose.Types.ObjectId.isValid(projectId)) {
    throw new ApiError(400, 'Invalid project ID format.');
  }

  const project = await Project.findById(projectId);
  if (!project) {
    throw new ApiError(404, 'Project not found.');
  }

  const isOwner = project.owner.toString() === req.user._id.toString();
  const isAdmin = req.user.role === 'admin';

  if (!isOwner && !isAdmin) {
    throw new ApiError(403, 'You do not have permission to access this project.');
  }

  req.project = project;
  next();
});

module.exports = { requireProjectAccess };
