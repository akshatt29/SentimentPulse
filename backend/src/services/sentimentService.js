const Post = require('../models/Post');
const Sentiment = require('../models/Sentiment');
const nlpClient = require('./nlpClient');
const { evaluateProjectAlerts } = require('./alertEngine');
const logger = require('../config/logger');

const CHUNK_SIZE = 25;

const chunkArray = (arr, size) => {
  const chunks = [];
  for (let i = 0; i < arr.length; i += size) {
    chunks.push(arr.slice(i, i + size));
  }
  return chunks;
};

const analyzeAndStorePosts = async (posts, { project = null, io = null } = {}) => {
  if (!posts || !posts.length) {
    return { analyzedCount: 0, failedCount: 0, sentiments: [] };
  }

  const targetAspects = project?.products?.length ? ['camera', 'battery', 'display', 'performance', 'price'] : null;
  const chunks = chunkArray(posts, CHUNK_SIZE);

  let analyzedCount = 0;
  let failedCount = 0;
  const storedSentiments = [];

  for (const chunk of chunks) {
    const postIds = chunk.map((p) => p._id);
    await Post.updateMany({ _id: { $in: postIds } }, { $set: { analysisStatus: 'processing', analysisError: '' } });

    try {
      const results = await nlpClient.analyzeBatch(
        chunk.map((p) => ({
          id: p._id.toString(),
          text: p.text,
          languageHint: p.languageHint || null,
          targetAspects,
        })),
        {
          userId: chunk[0].owner,
          projectId: chunk[0].project,
        }
      );

      const resultById = new Map(results.map((r) => [String(r.id), r]));

      for (const post of chunk) {
        const res = resultById.get(post._id.toString());
        if (!res) {
          failedCount += 1;
          await Post.updateOne(
            { _id: post._id },
            { $set: { analysisStatus: 'failed', analysisError: 'Missing NLP result for post.' } }
          );
          continue;
        }

        const sentimentDoc = await Sentiment.findOneAndUpdate(
          { post: post._id },
          {
            $set: {
              post: post._id,
              project: post.project,
              owner: post.owner,
              source: post.source,
              brand: post.brand || '',
              product: post.product || '',
              publishedAt: post.publishedAt,
              cleanedText: res.cleaned_text || '',
              language: res.language || 'en',
              sentiment: res.sentiment,
              confidence: res.confidence,
              scores: {
                positive: res.scores?.positive ?? 0,
                negative: res.scores?.negative ?? 0,
                neutral: res.scores?.neutral ?? 0,
              },
              dominantEmotion: res.dominant_emotion || 'neutral',
              emotions: {
                joy: res.emotions?.joy ?? 0,
                anger: res.emotions?.anger ?? 0,
                sadness: res.emotions?.sadness ?? 0,
                fear: res.emotions?.fear ?? 0,
                surprise: res.emotions?.surprise ?? 0,
                disgust: res.emotions?.disgust ?? 0,
              },
              keywords: res.keywords || [],
              phrases: res.phrases || [],
              hashtags: res.hashtags || [],
              aspects: (res.aspects || []).map((a) => ({
                aspect: a.aspect,
                sentiment: a.sentiment,
                confidence: a.confidence,
                snippet: a.snippet || '',
              })),
              spam: {
                isSpam: Boolean(res.spam?.is_spam),
                score: res.spam?.score ?? 0,
                reasons: res.spam?.reasons || [],
              },
              modelVersion: res.model_version || '',
              processingTimeMs: res.processing_time_ms || 0,
              isDemo: Boolean(post.isDemo),
            },
          },
          { upsert: true, new: true, runValidators: true }
        );

        await Post.updateOne(
          { _id: post._id },
          { $set: { analysisStatus: 'completed', analysisError: '' } }
        );

        analyzedCount += 1;
        storedSentiments.push(sentimentDoc);

        if (io) {
          io.to(`project:${post.project.toString()}`).emit('post:analyzed', {
            projectId: post.project.toString(),
            post: {
              ...post.toObject(),
              analysisStatus: 'completed',
              sentiment: sentimentDoc.toObject(),
            },
          });
        }
      }
    } catch (err) {
      logger.warn(`NLP chunk failed for project ${chunk[0].project}: ${err.message}`);
      failedCount += chunk.length;
      await Post.updateMany(
        { _id: { $in: postIds } },
        { $set: { analysisStatus: 'failed', analysisError: err.message } }
      );
    }
  }

  if (analyzedCount > 0 && project) {
    await evaluateProjectAlerts(project, { io }).catch((err) =>
      logger.warn(`Alert evaluation error: ${err.message}`)
    );
  }

  return {
    analyzedCount,
    failedCount,
    sentiments: storedSentiments,
  };
};

module.exports = { analyzeAndStorePosts };
