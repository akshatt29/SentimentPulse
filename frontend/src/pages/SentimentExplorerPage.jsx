import { useCallback, useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, Compass, Search } from 'lucide-react';
import { postsApi } from '../api/endpoints';
import { useProjects } from '../context/ProjectContext';
import { useToast } from '../context/ToastContext';
import {
  Card,
  EmptyState,
  EmotionBadge,
  LoadingSkeleton,
  PageHeader,
  SentimentBadge,
} from '../components/common/UiKit';
import { formatDateTime, getApiErrorMessage } from '../utils/formatters';

export default function SentimentExplorerPage() {
  const { selectedProjectId, selectedProject } = useProjects();
  const { showToast } = useToast();

  const [posts, setPosts] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, pages: 1, total: 0 });
  const [loading, setLoading] = useState(false);
  const [filters, setFilters] = useState({
    search: '',
    sentiment: '',
    source: '',
    brand: '',
    spamOnly: false,
    page: 1,
  });

  const loadPosts = useCallback(async () => {
    if (!selectedProjectId) return;
    setLoading(true);
    try {
      const params = { page: filters.page, limit: 15 };
      if (filters.search) params.search = filters.search;
      if (filters.sentiment) params.sentiment = filters.sentiment;
      if (filters.source) params.source = filters.source;
      if (filters.brand) params.brand = filters.brand;
      if (filters.spamOnly) params.spamOnly = 'true';

      const res = await postsApi.listByProject(selectedProjectId, params);
      setPosts(res.data.data.posts || []);
      setPagination(res.data.data.pagination || { page: 1, pages: 1, total: 0 });
    } catch (err) {
      showToast(getApiErrorMessage(err, 'Failed to load posts.'), 'error');
    } finally {
      setLoading(false);
    }
  }, [selectedProjectId, filters, showToast]);

  useEffect(() => {
    loadPosts();
  }, [loadPosts]);

  if (!selectedProjectId) {
    return (
      <EmptyState
        icon={Compass}
        title="No project selected"
        description="Select a project to explore collected posts and sentiment classifications."
      />
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Sentiment Explorer"
        subtitle={`Browse ${pagination.total} collected posts & NLP classifications for "${selectedProject?.name}"`}
      />

      <Card className="p-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 text-sm">
          <div className="relative lg:col-span-2">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              value={filters.search}
              onChange={(e) => setFilters({ ...filters, search: e.target.value, page: 1 })}
              placeholder="Search post text, author, or brand..."
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 pl-9 pr-3 py-2"
            />
          </div>

          <select
            value={filters.sentiment}
            onChange={(e) => setFilters({ ...filters, sentiment: e.target.value, page: 1 })}
            className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2"
          >
            <option value="">All Sentiments</option>
            <option value="Positive">Positive</option>
            <option value="Negative">Negative</option>
            <option value="Neutral">Neutral</option>
            <option value="Mixed">Mixed</option>
          </select>

          <select
            value={filters.source}
            onChange={(e) => setFilters({ ...filters, source: e.target.value, page: 1 })}
            className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2"
          >
            <option value="">All Sources</option>
            <option value="x">X</option>
            <option value="meta">Meta</option>
            <option value="youtube">YouTube</option>
            <option value="csv">CSV</option>
            <option value="manual">Manual</option>
            <option value="demo">Demo</option>
          </select>

          <label className="flex items-center gap-2 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 cursor-pointer">
            <input
              type="checkbox"
              checked={filters.spamOnly}
              onChange={(e) => setFilters({ ...filters, spamOnly: e.target.checked, page: 1 })}
              className="rounded text-brand-600"
            />
            <span>Spam Flagged Only</span>
          </label>
        </div>
      </Card>

      {loading ? (
        <LoadingSkeleton rows={6} />
      ) : posts.length === 0 ? (
        <EmptyState
          icon={Compass}
          title="No posts match your search"
          description="Try clearing filters or ingesting new data for this project."
        />
      ) : (
        <div className="space-y-3">
          {posts.map((post) => {
            const s = post.sentiment;
            return (
              <Card key={post._id} className="p-5 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 font-semibold uppercase text-slate-700 dark:text-slate-300">
                      {post.source}
                    </span>
                    {post.brand && <span>Brand: <strong>{post.brand}</strong></span>}
                    {post.product && <span>Product: <strong>{post.product}</strong></span>}
                    <span>{post.authorHandle}</span>
                    {post.isDemo && (
                      <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300">
                        Demo
                      </span>
                    )}
                  </div>
                  <span>{formatDateTime(post.publishedAt)}</span>
                </div>

                <p className="text-sm text-slate-800 dark:text-slate-200 leading-relaxed">
                  {post.text}
                </p>

                {s ? (
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <SentimentBadge sentiment={s.sentiment} />
                    <EmotionBadge emotion={s.dominantEmotion} />
                    <span className="text-xs text-slate-500">
                      Confidence: <strong>{(s.confidence * 100).toFixed(1)}%</strong>
                    </span>
                    <span className="text-xs text-slate-500 uppercase">Lang: {s.language}</span>
                    {s.spam?.isSpam && (
                      <span className="px-2 py-0.5 rounded-full text-xs bg-rose-100 text-rose-700 dark:bg-rose-500/20 dark:text-rose-300">
                        Suspicious / Spam ({(s.spam.score * 100).toFixed(0)}%)
                      </span>
                    )}
                    {(s.aspects || []).map((a, i) => (
                      <span
                        key={i}
                        className="px-2 py-0.5 rounded-md bg-brand-50 dark:bg-brand-500/15 text-brand-700 dark:text-brand-300 text-xs"
                      >
                        {a.aspect}: {a.sentiment}
                      </span>
                    ))}
                  </div>
                ) : (
                  <span className="text-xs text-slate-400">
                    Analysis status: {post.analysisStatus}
                  </span>
                )}
              </Card>
            );
          })}

          <div className="flex items-center justify-between pt-2 text-sm">
            <span className="text-slate-500">
              Page {pagination.page} of {pagination.pages} ({pagination.total} posts)
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={pagination.page <= 1}
                onClick={() => setFilters((f) => ({ ...f, page: f.page - 1 }))}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 disabled:opacity-40"
              >
                <ChevronLeft className="w-4 h-4" /> Prev
              </button>
              <button
                type="button"
                disabled={pagination.page >= pagination.pages}
                onClick={() => setFilters((f) => ({ ...f, page: f.page + 1 }))}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 disabled:opacity-40"
              >
                Next <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
