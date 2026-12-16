import { useEffect, useState } from 'react';
import { TrendingUp } from 'lucide-react';
import { analyticsApi } from '../api/endpoints';
import { useProjects } from '../context/ProjectContext';
import { useToast } from '../context/ToastContext';
import {
  Card,
  EmptyState,
  LoadingSkeleton,
  PageHeader,
} from '../components/common/UiKit';
import {
  EmotionDistributionChart,
  KeywordBarChart,
  SentimentBarChart,
  SentimentTrendChart,
} from '../components/charts/SentimentCharts';
import { getApiErrorMessage } from '../utils/formatters';

export default function AdvancedAnalyticsPage() {
  const { selectedProjectId, selectedProject } = useProjects();
  const { showToast } = useToast();

  const [loading, setLoading] = useState(false);
  const [overview, setOverview] = useState(null);
  const [trendsData, setTrendsData] = useState({ trends: [], forecast: [] });
  const [keywordsData, setKeywordsData] = useState({ keywords: [], phrases: [], hashtags: [] });

  useEffect(() => {
    if (!selectedProjectId) return;
    setLoading(true);
    Promise.all([
      analyticsApi.overview(selectedProjectId),
      analyticsApi.trends(selectedProjectId),
      analyticsApi.keywords(selectedProjectId),
    ])
      .then(([ov, tr, kw]) => {
        setOverview(ov.data.data);
        setTrendsData(tr.data.data);
        setKeywordsData(kw.data.data);
      })
      .catch((err) => showToast(getApiErrorMessage(err, 'Failed to load advanced analytics.'), 'error'))
      .finally(() => setLoading(false));
  }, [selectedProjectId, showToast]);

  if (!selectedProjectId) {
    return (
      <EmptyState
        icon={TrendingUp}
        title="No project selected"
        description="Select a project to view aspect-based sentiment, trending topics, emotions, and trend forecasting."
      />
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Advanced NLP Analytics"
        subtitle={`Aspect-based opinions, emotion drivers, trending hashtags, and trend forecast for "${selectedProject?.name}"`}
      />

      {loading ? (
        <LoadingSkeleton rows={6} />
      ) : (
        <>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <SentimentTrendChart
              trends={trendsData.trends || []}
              forecast={trendsData.forecast || []}
              showForecast
            />
            <SentimentBarChart
              data={overview?.aspectBreakdown || []}
              xKey="aspect"
              title="Aspect-Based Sentiment Analysis (ABSA)"
              subtitle="Positive vs. Negative opinions per product/service attribute"
              exportName="aspect-sentiment"
            />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <EmotionDistributionChart data={overview?.emotionDistribution || []} />
            <KeywordBarChart data={keywordsData.keywords || []} />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card className="p-5">
              <h3 className="text-sm font-semibold mb-3">Trending Hashtags</h3>
              {(keywordsData.hashtags || []).length === 0 ? (
                <p className="text-sm text-slate-400">No hashtags detected yet.</p>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {keywordsData.hashtags.map((h) => (
                    <div
                      key={h.hashtag}
                      className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-800 text-xs flex items-center gap-2"
                    >
                      <span className="font-semibold text-brand-600 dark:text-brand-400">
                        {h.hashtag}
                      </span>
                      <span className="text-slate-500">({h.count})</span>
                    </div>
                  ))}
                </div>
              )}
            </Card>

            <Card className="p-5">
              <h3 className="text-sm font-semibold mb-3">Important Multi-Word Phrases</h3>
              {(keywordsData.phrases || []).length === 0 ? (
                <p className="text-sm text-slate-400">No key phrases extracted yet.</p>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {keywordsData.phrases.map((p) => (
                    <span
                      key={p.phrase}
                      className="px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs"
                    >
                      {p.phrase} <strong>({p.count})</strong>
                    </span>
                  ))}
                </div>
              )}
            </Card>
          </div>
        </>
      )}
    </div>
  );
}
