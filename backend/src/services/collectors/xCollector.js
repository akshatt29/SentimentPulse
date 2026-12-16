const env = require('../../config/env');
const { CollectorConfigError, requestWithRetry } = require('./httpRetry');

/**
 * Collects recent public posts via the official X API v2 (/2/tweets/search/recent).
 * Requires X_BEARER_TOKEN in backend/.env.
 */
const collectFromX = async (project, { maxResults = 25 } = {}) => {
  if (!env.xBearerToken) {
    throw new CollectorConfigError(
      'x',
      'X API credentials (X_BEARER_TOKEN) are not configured. Configure X_BEARER_TOKEN in backend/.env or use CSV upload / Demo Dataset.'
    );
  }

  const terms = [...(project.keywords || []), ...(project.hashtags || [])].slice(0, 6);
  if (!terms.length) {
    throw new CollectorConfigError('x', 'Add at least one keyword or hashtag to collect from X.');
  }

  const query = `(${terms.map((t) => (t.includes(' ') ? `"${t}"` : t)).join(' OR ')}) -is:retweet`;
  const limit = Math.min(100, Math.max(10, Number(maxResults) || 25));

  const response = await requestWithRetry({
    method: 'GET',
    url: 'https://api.twitter.com/2/tweets/search/recent',
    headers: {
      Authorization: `Bearer ${env.xBearerToken}`,
    },
    params: {
      query,
      max_results: limit,
      'tweet.fields': 'created_at,lang,public_metrics,author_id',
      expansions: 'author_id',
      'user.fields': 'username,name',
    },
  });

  const tweets = response.data?.data || [];
  const users = new Map(
    (response.data?.includes?.users || []).map((u) => [u.id, u])
  );

  return tweets.map((tweet) => {
    const author = users.get(tweet.author_id);
    return {
      source: 'x',
      externalId: tweet.id,
      text: tweet.text,
      authorHandle: author?.username ? `@${author.username}` : 'x_user',
      authorName: author?.name || '',
      brand: project.brands?.[0] || '',
      product: project.products?.[0] || '',
      url: author?.username ? `https://x.com/${author.username}/status/${tweet.id}` : '',
      languageHint: tweet.lang || '',
      publishedAt: tweet.created_at ? new Date(tweet.created_at) : new Date(),
      metrics: {
        likes: tweet.public_metrics?.like_count || 0,
        shares: tweet.public_metrics?.retweet_count || 0,
        comments: tweet.public_metrics?.reply_count || 0,
      },
      isDemo: false,
    };
  });
};

module.exports = { collectFromX };
