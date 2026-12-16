const env = require('../../config/env');
const { CollectorConfigError, requestWithRetry } = require('./httpRetry');

/**
 * Collects public video comments via the official YouTube Data API v3.
 * Requires YOUTUBE_API_KEY in backend/.env.
 */
const collectFromYouTube = async (project, { maxResults = 25 } = {}) => {
  if (!env.youtubeApiKey) {
    throw new CollectorConfigError(
      'youtube',
      'YouTube Data API key (YOUTUBE_API_KEY) is not configured. Configure it in backend/.env or use CSV upload / Demo Dataset.'
    );
  }

  const queryTerms = [...(project.keywords || []), ...(project.products || [])].slice(0, 4);
  if (!queryTerms.length) {
    throw new CollectorConfigError('youtube', 'Add at least one keyword or product name to search YouTube.');
  }

  const searchRes = await requestWithRetry({
    method: 'GET',
    url: 'https://www.googleapis.com/youtube/v3/search',
    params: {
      part: 'snippet',
      q: queryTerms.join(' '),
      type: 'video',
      maxResults: 3,
      order: 'relevance',
      key: env.youtubeApiKey,
    },
  });

  const videos = searchRes.data?.items || [];
  const collected = [];
  const perVideoLimit = Math.max(5, Math.ceil((Number(maxResults) || 25) / Math.max(1, videos.length)));

  for (const video of videos) {
    const videoId = video.id?.videoId;
    if (!videoId) continue;

    try {
      const commentsRes = await requestWithRetry({
        method: 'GET',
        url: 'https://www.googleapis.com/youtube/v3/commentThreads',
        params: {
          part: 'snippet',
          videoId,
          maxResults: Math.min(50, perVideoLimit),
          textFormat: 'plainText',
          order: 'time',
          key: env.youtubeApiKey,
        },
      });

      const threads = commentsRes.data?.items || [];
      for (const thread of threads) {
        const topComment = thread.snippet?.topLevelComment?.snippet;
        if (!topComment?.textDisplay) continue;
        collected.push({
          source: 'youtube',
          externalId: thread.id,
          text: topComment.textDisplay,
          authorHandle: topComment.authorDisplayName || 'youtube_viewer',
          authorName: topComment.authorDisplayName || '',
          brand: project.brands?.[0] || '',
          product: project.products?.[0] || '',
          url: `https://www.youtube.com/watch?v=${videoId}`,
          publishedAt: topComment.publishedAt ? new Date(topComment.publishedAt) : new Date(),
          metrics: {
            likes: topComment.likeCount || 0,
            shares: 0,
            comments: thread.snippet?.totalReplyCount || 0,
          },
          isDemo: false,
        });
      }
    } catch (err) {
      // Comments may be disabled on individual videos (403 commentsDisabled); skip gracefully
      if (err.response?.status !== 403) {
        throw err;
      }
    }
  }

  return collected.slice(0, Number(maxResults) || 25);
};

module.exports = { collectFromYouTube };
