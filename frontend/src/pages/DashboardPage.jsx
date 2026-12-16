import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Database,
  FolderPlus,
  MessageSquareText,
  MinusCircle,
  Percent,
  RefreshCw,
  Search,
  ThumbsDown,
  ThumbsUp,
} from 'lucide-react';
import { analyticsApi } from '../api/endpoints';
import { useProjects } from '../context/ProjectContext';
import { useSocket } from '../context/SocketContext';
import { useToast } from '../context/ToastContext';
import {
  Card,
  EmptyState,
  KpiCard,
  LoadingSkeleton,
  PageHeader,
} from '../components/common/UiKit';
import {
  EmotionDistributionChart,
  KeywordBarChart,
  SentimentBarChart,
  SentimentDonutChart,
  SentimentTrendChart,
} from '../components/charts/SentimentCharts';
import { getApiErrorMessage } from '../utils/formatters';

export default function DashboardPage() {
  const { projects, selectedProject, selectedProjectId, selectProject } = useProjects();
  const { socket, joinProject, leaveProject } = useSocket();
  const { showToast } = useToast();

  const [filters, setFilters] = useState({
    source: '',
    sentiment: '',
    keyword: '',
    startDate: '',
    endDate: '',
  });
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [loading, setLoading] = useState(false);
  const [overview, setOverview] = useState(null);
  const [trendsData, setTrendsData] = useState({ trends: [], forecast: [] });
  const [keywordsData, setKeywordsData] = useState({ keywords: [], phrases: [], hashtags: [] });

  const fetchAnalytics = useCallback(async () => {
    if (!selectedProjectId) return;
    setLoading(true);
    try {
      const params = {};
      if (filters.source) params.source = filters.source;
      if (filters.sentiment) params.sentiment = filters.sentiment;
      if (filters.keyword) params.keyword = filters.keyword;
      if (filters.startDate) params.startDate = filters.startDate;
      if (filters.endDate) params.endDate = filters.endDate;

      const [ovRes, trRes, kwRes] = await Promise.all([
        analyticsApi.overview(selectedProjectId, params),
        analyticsApi.trends(selectedProjectId, params),
        analyticsApi.keywords(selectedProjectId, params),
      ]);
      setOverview(ovRes.data.data);
      setTrendsData(trRes.data.data);
      setKeywordsData(kwRes.data.data);
    } catch (err) {
      showToast(getApiErrorMessage(err, 'Failed to load dashboard analytics.'), 'error');
    } finally {
      setLoading(false);
    }
  }, [selectedProjectId, filters, showToast]);

  useEffect(() => {
    fetchAnalytics();
  }, [fetchAnalytics]);

  useEffect(() => {
    if (!selectedProjectId || !socket || !autoRefresh) return undefined;
    joinProject(selectedProjectId);
    const onAnalyzed = () => fetchAnalytics();
    socket.on('post:analyzed', onAnalyzed);
    socket.on('analytics:updated', onAnalyzed);
    return () => {
      socket.off('post:analyzed', onAnalyzed);
      socket.off('analytics:updated', onAnalyzed);
      leaveProject(selectedProjectId);
    };
  }, [selectedProjectId, socket, autoRefresh, joinProject, leaveProject, fetchAnalytics]);

  if (projects.length === 0) {
    return (
      <EmptyState
        icon={FolderPlus}
        title="Create your first sentiment project"
        description="Set up keywords, brands, and data sources to start collecting and analyzing real-time social sentiment."
        action={
          <Link
            to="/projects/new"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-sm font-semibold"
          >
            Create Project
          </Link>
        }
      />
    );
  }

  const kpis = overview?.kpis || {
    totalPosts: 0,
    positiveCount: 0,
    negativeCount: 0,
    neutralCount: 0,
    positivePercentage: 0,
    negativePercentage: 0,
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Analytics Dashboard"
        subtitle={
          selectedProject
            ? `Real-time aggregated insights for "${selectedProject.name}"`
            : 'Select a project'
        }
        actions={
          <>
            <label className="inline-flex items-center gap-2 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-medium cursor-pointer">
              <input
                type="checkbox"
                checked={autoRefresh}
                onChange={(e) => setAutoRefresh(e.target.checked)}
                className="rounded text-brand-600"
              />
              Auto-update
            </label>
            <button
              type="button"
              onClick={fetchAnalytics}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-sm font-medium"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </button>
            <Link
              to="/data-collection"
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-sm font-medium"
            >
              <Database className="w-4 h-4" />
              Ingest Data
            </Link>
          </>
        }
      />

      {/* Filter Bar */}
      <Card className="p-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
          <select
            value={selectedProjectId}
            onChange={(e) => selectProject(e.target.value)}
            className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm"
          >
            {projects.map((p) => (
              <option key={p._id} value={p._id}>
                {p.name}
              </option>
            ))}
          </select>

          <select
            value={filters.source}
            onChange={(e) => setFilters({ ...filters, source: e.target.value })}
            className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm"
          >
            <option value="">All Platforms</option>
            <option value="x">X (Twitter)</option>
            <option value="meta">Meta</option>
            <option value="youtube">YouTube</option>
            <option value="csv">CSV</option>
            <option value="manual">Manual</option>
            <option value="demo">Demo</option>
          </select>

          <select
            value={filters.sentiment}
            onChange={(e) => setFilters({ ...filters, sentiment: e.target.value })}
            className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm"
          >
            <option value="">All Sentiments</option>
            <option value="Positive">Positive</option>
            <option value="Negative">Negative</option>
            <option value="Neutral">Neutral</option>
            <option value="Mixed">Mixed</option>
          </select>

          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              value={filters.keyword}
              onChange={(e) => setFilters({ ...filters, keyword: e.target.value })}
              placeholder="Filter keyword..."
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 pl-9 pr-3 py-2 text-sm"
            />
          </div>

          <input
            type="date"
            value={filters.startDate}
            onChange={(e) => setFilters({ ...filters, startDate: e.target.value })}
            aria-label="Start date"
            className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm"
          />

          <input
            type="date"
            value={filters.endDate}
            onChange={(e) => setFilters({ ...filters, endDate: e.target.value })}
            aria-label="End date"
            className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm"
          />
        </div>
      </Card>

      {loading && !overview ? (
        <LoadingSkeleton rows={5} />
      ) : kpis.totalPosts === 0 ? (
        <EmptyState
          icon={Database}
          title="No analyzed posts match these filters"
          description="Upload a CSV dataset, add manual entries, load the preloaded demonstration dataset, or connect an official social media API."
          action={
            <Link
              to="/data-collection"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-sm font-semibold"
            >
              Go to Data Collection
            </Link>
          }
        />
      ) : (
        <>
          {/* 6 KPI Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
            <KpiCard title="Total Posts" value={kpis.totalPosts} icon={MessageSquareText} tone="indigo" />
            <KpiCard title="Positive Posts" value={kpis.positiveCount} icon={ThumbsUp} tone="emerald" />
            <KpiCard title="Negative Posts" value={kpis.negativeCount} icon={ThumbsDown} tone="rose" />
            <KpiCard title="Neutral Posts" value={kpis.neutralCount} icon={MinusCircle} tone="slate" />
            <KpiCard
              title="Positive %"
              value={`${kpis.positivePercentage}%`}
              subtitle={`Avg conf ${(kpis.avgConfidence * 100).toFixed(0)}%`}
              icon={Percent}
              tone="emerald"
            />
            <KpiCard
              title="Negative %"
              value={`${kpis.negativePercentage}%`}
              subtitle={`${kpis.mixedCount} mixed`}
              icon={Percent}
              tone="rose"
            />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <SentimentDonutChart data={overview?.sentimentDistribution || []} />
            <SentimentTrendChart trends={trendsData.trends || []} />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <SentimentBarChart data={overview?.platformComparison || []} xKey="source" />
            <EmotionDistributionChart data={overview?.emotionDistribution || []} />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <KeywordBarChart data={keywordsData.keywords || []} />
            <SentimentBarChart
              data={overview?.brandComparison || []}
              xKey="brand"
              title="Brand Sentiment Comparison"
              subtitle="Sentiment volume across monitored brands"
              exportName="brand-comparison"
            />
          </div>
        </>
      )}
    </div>
  );
}
