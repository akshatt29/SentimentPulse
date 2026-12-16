const env = require('../../config/env');
const logger = require('../../config/logger');
const Post = require('../../models/Post');
const Project = require('../../models/Project');
const { analyzeAndStorePosts } = require('../sentimentService');

let bullQueue = null;
let bullWorker = null;

/**
 * Initializes BullMQ + Redis when REDIS_ENABLED=true; otherwise uses an
 * in-process async queue so local setups without Redis remain fully functional.
 */
const initQueue = (io = null) => {
  if (!env.redisEnabled || bullQueue) return;

  try {
    const { Queue, Worker } = require('bullmq');
    const IORedis = require('ioredis');
    const connection = new IORedis(env.redisUrl, { maxRetriesPerRequest: null });

    bullQueue = new Queue('sentiment-analysis', { connection });
    bullWorker = new Worker(
      'sentiment-analysis',
      async (job) => {
        const { projectId, postIds } = job.data;
        const [project, posts] = await Promise.all([
          Project.findById(projectId),
          Post.find({ _id: { $in: postIds } }),
        ]);
        if (!posts.length) return { analyzedCount: 0 };
        return analyzeAndStorePosts(posts, { project, io });
      },
      { connection }
    );

    bullWorker.on('failed', (job, err) => {
      logger.error(`BullMQ job ${job?.id} failed: ${err.message}`);
    });
    logger.info('BullMQ Redis queue initialized');
  } catch (err) {
    logger.warn(`Redis/BullMQ unavailable (${err.message}); falling back to in-process queue.`);
    bullQueue = null;
  }
};

const enqueueAnalysis = async ({ project, posts, io = null, immediate = true }) => {
  if (!posts || !posts.length) {
    return { mode: 'none', analyzedCount: 0, failedCount: 0, sentiments: [] };
  }

  if (env.redisEnabled && bullQueue && !immediate) {
    const job = await bullQueue.add('analyze-posts', {
      projectId: project._id.toString(),
      postIds: posts.map((p) => p._id.toString()),
    });
    return { mode: 'bullmq', jobId: job.id, queuedCount: posts.length };
  }

  if (!immediate) {
    setImmediate(async () => {
      try {
        await analyzeAndStorePosts(posts, { project, io });
      } catch (err) {
        logger.error(`Background in-process analysis failed: ${err.message}`);
      }
    });
    return { mode: 'in-memory-async', queuedCount: posts.length };
  }

  const result = await analyzeAndStorePosts(posts, { project, io });
  return { mode: 'inline', ...result };
};

const closeQueue = async () => {
  if (bullWorker) await bullWorker.close();
  if (bullQueue) await bullQueue.close();
  bullWorker = null;
  bullQueue = null;
};

module.exports = {
  initQueue,
  enqueueAnalysis,
  closeQueue,
};
