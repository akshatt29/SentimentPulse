const mongoose = require('mongoose');
const Project = require('../models/Project');
const Post = require('../models/Post');
const Sentiment = require('../models/Sentiment');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { parseCsvBuffer } = require('../services/collectors/csvCollector');
const { listDemoDatasets } = require('../services/collectors/demoCollector');
const { ingestRecords, runCollectionForProject } = require('../services/ingestionService');

const loadAuthorizedProject = async (projectId, user) => {
  if (!projectId || !mongoose.Types.ObjectId.isValid(projectId)) {
    throw new ApiError(400, 'Valid projectId is required.');
  }
  const project = await Project.findById(projectId);
  if (!project) {
    throw new ApiError(404, 'Project not found.');
  }
  if (project.owner.toString() !== user._id.toString() && user.role !== 'admin') {
    throw new ApiError(403, 'You do not have permission to access this project.');
  }
  return project;
};

const collectData = asyncHandler(async (req, res) => {
  const { projectId, sources, datasetId, limit } = req.body;
  const project = await loadAuthorizedProject(projectId, req.user);
  const io = req.app.get('io');

  const result = await runCollectionForProject(project, {
    sources,
    datasetId,
    limit: limit || 25,
    io,
  });

  res.status(200).json({
    success: true,
    message:
      result.errors.length > 0 && result.insertedCount === 0
        ? 'Collection completed with source errors.'
        : `Collected ${result.insertedCount} new posts (${result.duplicateCount} duplicates skipped).`,
    data: {
      totalReceived: result.totalReceived,
      insertedCount: result.insertedCount,
      duplicateCount: result.duplicateCount,
      invalidCount: result.invalidCount,
      analysis: {
        mode: result.analysis.mode,
        analyzedCount: result.analysis.analyzedCount || 0,
        failedCount: result.analysis.failedCount || 0,
      },
      errors: result.errors,
      collectionStatus: result.collectionStatus,
    },
  });
});

const uploadCsv = asyncHandler(async (req, res) => {
  const { projectId, brand, product, isDemo } = req.body;
  const project = await loadAuthorizedProject(projectId, req.user);

  if (!req.file) {
    throw new ApiError(400, 'Please upload a CSV file using field name "file".');
  }

  const { records, errors } = parseCsvBuffer(req.file.buffer, {
    defaultSource: 'csv',
    defaultBrand: brand || project.brands?.[0] || '',
    defaultProduct: product || project.products?.[0] || '',
    isDemo: String(isDemo).toLowerCase() === 'true',
  });

  if (!records.length) {
    throw new ApiError(400, errors[0]?.message || 'No valid rows found in CSV.', errors);
  }

  const io = req.app.get('io');
  const ingestion = await ingestRecords(project, records, { io, immediateAnalyze: true });

  project.collectionStatus.lastRunAt = new Date();
  project.collectionStatus.lastSuccessAt = new Date();
  project.collectionStatus.totalCollected =
    (project.collectionStatus.totalCollected || 0) + ingestion.insertedCount;
  project.history.push({
    action: 'csv_upload',
    details: `Uploaded "${req.file.originalname}": inserted ${ingestion.insertedCount}, duplicates ${ingestion.duplicateCount}, row warnings ${errors.length}`,
    actor: req.user._id,
    timestamp: new Date(),
  });
  await project.save();

  res.status(201).json({
    success: true,
    message: `Imported ${ingestion.insertedCount} posts from CSV (${ingestion.duplicateCount} duplicates skipped).`,
    data: {
      fileName: req.file.originalname,
      totalRows: records.length,
      insertedCount: ingestion.insertedCount,
      duplicateCount: ingestion.duplicateCount,
      invalidCount: ingestion.invalidCount,
      validationWarnings: errors,
      analysis: {
        mode: ingestion.analysis.mode,
        analyzedCount: ingestion.analysis.analyzedCount || 0,
        failedCount: ingestion.analysis.failedCount || 0,
      },
    },
  });
});

const ingestManual = asyncHandler(async (req, res) => {
  const { projectId, entries } = req.body;
  const project = await loadAuthorizedProject(projectId, req.user);
  const io = req.app.get('io');

  const records = entries.map((entry) => ({
    source: 'manual',
    text: entry.text,
    brand: entry.brand || project.brands?.[0] || '',
    product: entry.product || project.products?.[0] || '',
    authorHandle: entry.authorHandle || req.user.name,
    publishedAt: entry.publishedAt ? new Date(entry.publishedAt) : new Date(),
    isDemo: false,
  }));

  const ingestion = await ingestRecords(project, records, { io, immediateAnalyze: true });

  res.status(201).json({
    success: true,
    message: `Added ${ingestion.insertedCount} manual post(s).`,
    data: {
      insertedCount: ingestion.insertedCount,
      duplicateCount: ingestion.duplicateCount,
      posts: ingestion.posts,
      analysis: {
        mode: ingestion.analysis.mode,
        analyzedCount: ingestion.analysis.analyzedCount || 0,
        failedCount: ingestion.analysis.failedCount || 0,
      },
    },
  });
});

const getDemoDatasets = asyncHandler(async (_req, res) => {
  res.status(200).json({
    success: true,
    data: { datasets: listDemoDatasets() },
  });
});

const getPostsByProject = asyncHandler(async (req, res) => {
  const project = req.project;
  const page = Math.max(1, parseInt(req.query.page, 10) || 1);
  const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 20));
  const skip = (page - 1) * limit;

  const postMatch = { project: project._id };
  if (req.query.source) {
    postMatch.source = req.query.source;
  }
  if (req.query.brand) {
    postMatch.brand = req.query.brand;
  }
  if (req.query.status) {
    postMatch.analysisStatus = req.query.status;
  }
  if (req.query.startDate || req.query.endDate) {
    postMatch.publishedAt = {};
    if (req.query.startDate) postMatch.publishedAt.$gte = new Date(req.query.startDate);
    if (req.query.endDate) postMatch.publishedAt.$lte = new Date(req.query.endDate);
  }
  if (req.query.search) {
    const regex = new RegExp(req.query.search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    postMatch.$or = [{ text: regex }, { authorHandle: regex }, { brand: regex }, { product: regex }];
  }

  // If filtering by sentiment or spam, filter via Sentiment collection first
  if (req.query.sentiment || req.query.spamOnly === 'true') {
    const sentMatch = { project: project._id };
    if (req.query.sentiment) sentMatch.sentiment = req.query.sentiment;
    if (req.query.spamOnly === 'true') sentMatch['spam.isSpam'] = true;
    const matchingSentiments = await Sentiment.find(sentMatch).select('post').lean();
    postMatch._id = { $in: matchingSentiments.map((s) => s.post) };
  }

  const [posts, total] = await Promise.all([
    Post.find(postMatch).sort({ publishedAt: -1, createdAt: -1 }).skip(skip).limit(limit).lean(),
    Post.countDocuments(postMatch),
  ]);

  const sentiments = await Sentiment.find({ post: { $in: posts.map((p) => p._id) } }).lean();
  const sentimentMap = new Map(sentiments.map((s) => [s.post.toString(), s]));

  const items = posts.map((p) => ({
    ...p,
    sentiment: sentimentMap.get(p._id.toString()) || null,
  }));

  res.status(200).json({
    success: true,
    data: {
      posts: items,
      pagination: {
        page,
        limit,
        total,
        pages: Math.ceil(total / limit) || 1,
      },
    },
  });
});

module.exports = {
  collectData,
  uploadCsv,
  ingestManual,
  getDemoDatasets,
  getPostsByProject,
};
