const Post = require('../models/Post');
const Project = require('../models/Project');
const SystemLog = require('../models/SystemLog');
const { computeContentHash, sanitizeText } = require('../utils/hash');
const { collectFromX } = require('./collectors/xCollector');
const { collectFromMeta } = require('./collectors/metaCollector');
const { collectFromYouTube } = require('./collectors/youtubeCollector');
const { collectFromDemoDataset } = require('./collectors/demoCollector');
const { enqueueAnalysis } = require('./queue/analysisQueue');
const { createAlert } = require('./alertEngine');

const ingestRecords = async (project, rawRecords, { io = null, immediateAnalyze = true } = {}) => {
  const insertedPosts = [];
  let duplicateCount = 0;
  let invalidCount = 0;

  for (const raw of rawRecords) {
    const cleanText = sanitizeText(raw.text);
    if (!cleanText || cleanText.length < 2) {
      invalidCount += 1;
      continue;
    }

    const source = raw.source || 'manual';
    const contentHash = computeContentHash(cleanText, source);

    try {
      const post = await Post.create({
        project: project._id,
        owner: project.owner,
        source,
        externalId: raw.externalId || null,
        contentHash,
        text: cleanText,
        authorHandle: raw.authorHandle || 'anonymous',
        authorName: raw.authorName || '',
        brand: raw.brand || project.brands?.[0] || '',
        product: raw.product || project.products?.[0] || '',
        url: raw.url || '',
        languageHint: raw.languageHint || '',
        metrics: {
          likes: raw.metrics?.likes || 0,
          shares: raw.metrics?.shares || 0,
          comments: raw.metrics?.comments || 0,
        },
        publishedAt: raw.publishedAt ? new Date(raw.publishedAt) : new Date(),
        collectedAt: new Date(),
        analysisStatus: 'pending',
        isDemo: Boolean(raw.isDemo),
      });
      insertedPosts.push(post);
    } catch (err) {
      if (err.code === 11000) {
        duplicateCount += 1;
      } else {
        invalidCount += 1;
      }
    }
  }

  let analysisResult = { mode: 'none', analyzedCount: 0, failedCount: 0, sentiments: [] };
  if (insertedPosts.length > 0) {
    analysisResult = await enqueueAnalysis({
      project,
      posts: insertedPosts,
      io,
      immediate: immediateAnalyze,
    });
  }

  return {
    totalReceived: rawRecords.length,
    insertedCount: insertedPosts.length,
    duplicateCount,
    invalidCount,
    posts: insertedPosts,
    analysis: analysisResult,
  };
};

const runCollectionForProject = async (project, { sources, datasetId, limit = 25, io = null } = {}) => {
  const targetSources = sources && sources.length ? sources : project.sources;
  const projectRoom = `project:${project._id.toString()}`;

  project.collectionStatus.state = 'running';
  project.collectionStatus.lastRunAt = new Date();
  project.collectionStatus.totalRuns = (project.collectionStatus.totalRuns || 0) + 1;
  await project.save();

  if (io) {
    io.to(projectRoom).emit('collection:status', {
      projectId: project._id.toString(),
      state: 'running',
      sources: targetSources,
    });
  }

  const collectedRecords = [];
  const sourceErrors = [];

  for (const source of targetSources) {
    try {
      if (source === 'x') {
        const items = await collectFromX(project, { maxResults: limit });
        collectedRecords.push(...items);
      } else if (source === 'meta') {
        const items = await collectFromMeta(project, { maxResults: limit });
        collectedRecords.push(...items);
      } else if (source === 'youtube') {
        const items = await collectFromYouTube(project, { maxResults: limit });
        collectedRecords.push(...items);
      } else if (source === 'demo') {
        const items = collectFromDemoDataset(project, { datasetId, limit });
        collectedRecords.push(...items);
      }
    } catch (err) {
      const errMsg = err.response?.data?.detail || err.response?.data?.error?.message || err.message;
      sourceErrors.push({ source, message: errMsg });

      await SystemLog.create({
        level: 'error',
        category: 'collector',
        user: project.owner,
        project: project._id,
        endpoint: `/collectors/${source}`,
        method: 'GET',
        statusCode: err.response?.status || err.statusCode || 500,
        message: `[${source}] ${errMsg}`,
      }).catch(() => {});

      await createAlert({
        userId: project.owner,
        projectId: project._id,
        type: 'collection_error',
        severity: 'warning',
        title: `Data collection failed for "${source.toUpperCase()}"`,
        message: errMsg,
        metadata: { source },
        io,
      }).catch(() => {});
    }
  }

  const ingestion = await ingestRecords(project, collectedRecords, { io, immediateAnalyze: true });

  const hasErrors = sourceErrors.length > 0;
  project.collectionStatus.state = hasErrors && ingestion.insertedCount === 0 ? 'error' : 'idle';
  project.collectionStatus.lastError = hasErrors
    ? sourceErrors.map((e) => `${e.source}: ${e.message}`).join(' | ')
    : '';
  if (!hasErrors || ingestion.insertedCount > 0) {
    project.collectionStatus.lastSuccessAt = new Date();
  }
  project.collectionStatus.totalCollected =
    (project.collectionStatus.totalCollected || 0) + ingestion.insertedCount;

  project.history.push({
    action: 'collection_run',
    details: `Sources [${targetSources.join(', ')}]: inserted ${ingestion.insertedCount}, duplicates ${ingestion.duplicateCount}, errors ${sourceErrors.length}`,
    actor: project.owner,
    timestamp: new Date(),
  });
  await project.save();

  if (io) {
    io.to(projectRoom).emit('collection:status', {
      projectId: project._id.toString(),
      state: project.collectionStatus.state,
      insertedCount: ingestion.insertedCount,
      duplicateCount: ingestion.duplicateCount,
      errors: sourceErrors,
    });
  }

  return {
    ...ingestion,
    errors: sourceErrors,
    collectionStatus: project.collectionStatus,
  };
};

module.exports = {
  ingestRecords,
  runCollectionForProject,
};
