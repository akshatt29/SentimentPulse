const mongoose = require('mongoose');
const Project = require('../models/Project');
const Post = require('../models/Post');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const nlpClient = require('../services/nlpClient');
const { analyzeAndStorePosts } = require('../services/sentimentService');

const analyzeSentiment = asyncHandler(async (req, res) => {
  const { text, projectId, languageHint, targetAspects } = req.body;

  // Mode 1: Analyze and store pending posts for a project
  if (projectId && !text) {
    if (!mongoose.Types.ObjectId.isValid(projectId)) {
      throw new ApiError(400, 'Invalid projectId.');
    }
    const project = await Project.findById(projectId);
    if (!project) {
      throw new ApiError(404, 'Project not found.');
    }
    if (project.owner.toString() !== req.user._id.toString() && req.user.role !== 'admin') {
      throw new ApiError(403, 'You do not have permission to access this project.');
    }

    const pendingPosts = await Post.find({
      project: project._id,
      analysisStatus: { $in: ['pending', 'failed'] },
    }).limit(100);

    const io = req.app.get('io');
    const result = await analyzeAndStorePosts(pendingPosts, { project, io });

    return res.status(200).json({
      success: true,
      message: `Analyzed ${result.analyzedCount} pending post(s).`,
      data: {
        analyzedCount: result.analyzedCount,
        failedCount: result.failedCount,
      },
    });
  }

  // Mode 2: Ad-hoc single text analysis through the Python NLP service
  if (!text || !text.trim()) {
    throw new ApiError(400, 'Provide either "text" or "projectId" to analyze.');
  }

  const analysis = await nlpClient.analyzeSingle({
    text: text.trim(),
    languageHint: languageHint || null,
    targetAspects: Array.isArray(targetAspects) ? targetAspects : null,
    userId: req.user._id,
    projectId: projectId || null,
  });

  return res.status(200).json({
    success: true,
    data: { analysis },
  });
});

module.exports = { analyzeSentiment };
