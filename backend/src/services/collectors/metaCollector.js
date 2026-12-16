const env = require('../../config/env');
const { CollectorConfigError, requestWithRetry } = require('./httpRetry');

/**
 * Collects authorized public media/comments via the official Meta Graph API.
 * Uses documented Instagram Graph API hashtag/media permissions (instagram_basic, pages_read_engagement).
 */
const collectFromMeta = async (project, { maxResults = 25 } = {}) => {
  if (!env.metaAccessToken || !env.metaIgBusinessAccountId) {
    throw new CollectorConfigError(
      'meta',
      'Meta Graph API credentials (META_ACCESS_TOKEN and META_IG_BUSINESS_ACCOUNT_ID) are not configured. Configure them in backend/.env or use CSV upload / Demo Dataset.'
    );
  }

  const rawTag = (project.hashtags?.[0] || project.keywords?.[0] || '').replace(/^#/, '').replace(/\s+/g, '');
  if (!rawTag) {
    throw new CollectorConfigError('meta', 'Add at least one hashtag or keyword to query Meta Graph API.');
  }

  const searchRes = await requestWithRetry({
    method: 'GET',
    url: 'https://graph.facebook.com/v21.0/ig_hashtag_search',
    params: {
      user_id: env.metaIgBusinessAccountId,
      q: rawTag,
      access_token: env.metaAccessToken,
    },
  });

  const hashtagId = searchRes.data?.data?.[0]?.id;
  if (!hashtagId) {
    return [];
  }

  const mediaRes = await requestWithRetry({
    method: 'GET',
    url: `https://graph.facebook.com/v21.0/${hashtagId}/recent_media`,
    params: {
      user_id: env.metaIgBusinessAccountId,
      fields: 'id,caption,timestamp,like_count,comments_count,permalink',
      limit: Math.min(50, Number(maxResults) || 25),
      access_token: env.metaAccessToken,
    },
  });

  const items = mediaRes.data?.data || [];
  return items
    .filter((item) => item.caption && item.caption.trim())
    .map((item) => ({
      source: 'meta',
      externalId: item.id,
      text: item.caption,
      authorHandle: 'meta_public',
      brand: project.brands?.[0] || '',
      product: project.products?.[0] || '',
      url: item.permalink || '',
      publishedAt: item.timestamp ? new Date(item.timestamp) : new Date(),
      metrics: {
        likes: item.like_count || 0,
        shares: 0,
        comments: item.comments_count || 0,
      },
      isDemo: false,
    }));
};

module.exports = { collectFromMeta };
