const Project = require('../models/Project');
const Post = require('../models/Post');
const Sentiment = require('../models/Sentiment');
const Alert = require('../models/Alert');
const Report = require('../models/Report');
const asyncHandler = require('../utils/asyncHandler');

const createProject = asyncHandler(async (req, res) => {
  const {
    name,
    description,
    keywords,
    hashtags,
    brands,
    products,
    sources,
    collectionIntervalMinutes,
    alertConfig,
    isDemoMode,
  } = req.body;

  const project = await Project.create({
    owner: req.user._id,
    name,
    description: description || '',
    keywords: keywords || [],
    hashtags: hashtags || [],
    brands: brands || [],
    products: products || [],
    sources: sources && sources.length ? sources : ['csv', 'manual', 'demo'],
    collectionIntervalMinutes: collectionIntervalMinutes || 15,
    alertConfig: alertConfig || {},
    isDemoMode: Boolean(isDemoMode),
    history: [
      {
        action: 'created',
        details: `Project "${name}" created`,
        actor: req.user._id,
        timestamp: new Date(),
      },
    ],
  });

  res.status(201).json({
    success: true,
    message: 'Project created successfully.',
    data: { project },
  });
});

const getProjects = asyncHandler(async (req, res) => {
  const page = Math.max(1, parseInt(req.query.page, 10) || 1);
  const limit = Math.min(50, Math.max(1, parseInt(req.query.limit, 10) || 12));
  const skip = (page - 1) * limit;

  const filter = { owner: req.user._id };
  if (req.query.status && ['active', 'paused', 'archived'].includes(req.query.status)) {
    filter.status = req.query.status;
  }
  if (req.query.search) {
    const regex = new RegExp(req.query.search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    filter.$or = [{ name: regex }, { description: regex }, { keywords: regex }, { brands: regex }];
  }

  const [projects, total] = await Promise.all([
    Project.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
    Project.countDocuments(filter),
  ]);

  const projectIds = projects.map((p) => p._id);
  const [postCounts, sentimentBreakdown] = await Promise.all([
    Post.aggregate([
      { $match: { project: { $in: projectIds } } },
      { $group: { _id: '$project', count: { $sum: 1 } } },
    ]),
    Sentiment.aggregate([
      { $match: { project: { $in: projectIds } } },
      {
        $group: {
          _id: { project: '$project', sentiment: '$sentiment' },
          count: { $sum: 1 },
        },
      },
    ]),
  ]);

  const postMap = new Map(postCounts.map((item) => [item._id.toString(), item.count]));
  const sentimentMap = new Map();
  for (const row of sentimentBreakdown) {
    const pid = row._id.project.toString();
    if (!sentimentMap.has(pid)) {
      sentimentMap.set(pid, { Positive: 0, Negative: 0, Neutral: 0, Mixed: 0 });
    }
    sentimentMap.get(pid)[row._id.sentiment] = row.count;
  }

  const enriched = projects.map((p) => ({
    ...p,
    stats: {
      totalPosts: postMap.get(p._id.toString()) || 0,
      sentiments: sentimentMap.get(p._id.toString()) || {
        Positive: 0,
        Negative: 0,
        Neutral: 0,
        Mixed: 0,
      },
    },
  }));

  res.status(200).json({
    success: true,
    data: {
      projects: enriched,
      pagination: {
        page,
        limit,
        total,
        pages: Math.ceil(total / limit) || 1,
      },
    },
  });
});

const getProjectById = asyncHandler(async (req, res) => {
  const project = req.project;

  const [totalPosts, sentimentAgg] = await Promise.all([
    Post.countDocuments({ project: project._id }),
    Sentiment.aggregate([
      { $match: { project: project._id } },
      { $group: { _id: '$sentiment', count: { $sum: 1 } } },
    ]),
  ]);

  const sentiments = { Positive: 0, Negative: 0, Neutral: 0, Mixed: 0 };
  for (const row of sentimentAgg) {
    sentiments[row._id] = row.count;
  }

  res.status(200).json({
    success: true,
    data: {
      project: {
        ...project.toJSON(),
        stats: { totalPosts, sentiments },
      },
    },
  });
});

const updateProject = asyncHandler(async (req, res) => {
  const project = req.project;
  const editableFields = [
    'name',
    'description',
    'keywords',
    'hashtags',
    'brands',
    'products',
    'sources',
    'collectionIntervalMinutes',
    'alertConfig',
    'status',
    'isDemoMode',
  ];

  const changedFields = [];
  for (const field of editableFields) {
    if (req.body[field] !== undefined) {
      if (field === 'alertConfig' && typeof req.body.alertConfig === 'object') {
        project.alertConfig = {
          ...project.alertConfig.toObject(),
          ...req.body.alertConfig,
        };
      } else {
        project[field] = req.body[field];
      }
      changedFields.push(field);
    }
  }

  if (changedFields.length > 0) {
    project.history.push({
      action: 'updated',
      details: `Updated fields: ${changedFields.join(', ')}`,
      actor: req.user._id,
      timestamp: new Date(),
    });
    if (project.history.length > 50) {
      project.history = project.history.slice(-50);
    }
  }

  await project.save();

  res.status(200).json({
    success: true,
    message: 'Project updated successfully.',
    data: { project },
  });
});

const deleteProject = asyncHandler(async (req, res) => {
  const projectId = req.project._id;

  await Promise.all([
    Sentiment.deleteMany({ project: projectId }),
    Post.deleteMany({ project: projectId }),
    Alert.deleteMany({ project: projectId }),
    Report.deleteMany({ project: projectId }),
    Project.deleteOne({ _id: projectId }),
  ]);

  res.status(200).json({
    success: true,
    message: 'Project and all associated records deleted successfully.',
  });
});

module.exports = {
  createProject,
  getProjects,
  getProjectById,
  updateProject,
  deleteProject,
};
