import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Play, Radio, Square, Zap } from 'lucide-react';
import { postsApi } from '../api/endpoints';
import { useProjects } from '../context/ProjectContext';
import { useSocket } from '../context/SocketContext';
import {
  Card,
  EmptyState,
  EmotionBadge,
  KpiCard,
  PageHeader,
  SentimentBadge,
} from '../components/common/UiKit';
import { formatDateTime } from '../utils/formatters';

export default function LiveMonitoringPage() {
  const { selectedProject, selectedProjectId } = useProjects();
  const { socket, connected, joinProject, leaveProject } = useSocket();

  const [liveFeed, setLiveFeed] = useState([]);
  const [collectionState, setCollectionState] = useState('idle');
  const [demoRunning, setDemoRunning] = useState(false);
  const [liveStats, setLiveStats] = useState({ total: 0, Positive: 0, Negative: 0, Neutral: 0, Mixed: 0 });

  useEffect(() => {
    if (!selectedProjectId) return;
    postsApi
      .listByProject(selectedProjectId, { limit: 12 })
      .then((res) => {
        const items = res.data.data.posts || [];
        setLiveFeed(items);
      })
      .catch(() => {});
  }, [selectedProjectId]);

  useEffect(() => {
    if (!socket || !selectedProjectId) return undefined;
    joinProject(selectedProjectId);

    const onPostAnalyzed = ({ post }) => {
      if (!post) return;
      setLiveFeed((prev) => [post, ...prev.filter((p) => p._id !== post._id)].slice(0, 40));
      const label = post.sentiment?.sentiment;
      if (label) {
        setLiveStats((prev) => ({
          ...prev,
          total: prev.total + 1,
          [label]: (prev[label] || 0) + 1,
        }));
      }
    };

    const onCollectionStatus = (payload) => {
      setCollectionState(payload.state || 'idle');
    };

    const onDemoStatus = (payload) => {
      setDemoRunning(Boolean(payload.running));
    };

    socket.on('post:analyzed', onPostAnalyzed);
    socket.on('collection:status', onCollectionStatus);
    socket.on('demo:stream:status', onDemoStatus);

    return () => {
      socket.off('post:analyzed', onPostAnalyzed);
      socket.off('collection:status', onCollectionStatus);
      socket.off('demo:stream:status', onDemoStatus);
      leaveProject(selectedProjectId);
    };
  }, [socket, selectedProjectId, joinProject, leaveProject]);

  if (!selectedProjectId) {
    return (
      <EmptyState
        icon={Radio}
        title="No project selected"
        description="Select a project to monitor real-time incoming posts and sentiment updates."
        action={
          <Link to="/projects" className="px-4 py-2 rounded-xl bg-brand-600 text-white text-sm font-medium">
            Manage Projects
          </Link>
        }
      />
    );
  }

  const startDemoStream = () => {
    if (!socket) return;
    socket.emit('demo:stream:start', { projectId: selectedProjectId, intervalMs: 2500 });
  };

  const stopDemoStream = () => {
    if (!socket) return;
    socket.emit('demo:stream:stop', { projectId: selectedProjectId });
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Real-Time Monitoring"
        subtitle={`Live Socket.IO stream for "${selectedProject?.name}"`}
        actions={
          <div className="flex items-center gap-2.5">
            <span
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold ${
                connected
                  ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300'
                  : 'bg-rose-50 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300'
              }`}
            >
              Socket: {connected ? 'Connected' : 'Disconnected'}
            </span>
            <span className="px-3 py-1.5 rounded-xl text-xs font-medium bg-slate-100 dark:bg-slate-800 capitalize">
              Collector: {collectionState}
            </span>
          </div>
        }
      />

      {/* Explicit Demo Mode Banner */}
      <Card className="p-4 border-amber-200 dark:border-amber-500/30 bg-amber-50/60 dark:bg-amber-500/5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex items-start gap-3">
          <Zap className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
          <div>
            <p className="text-sm font-semibold text-slate-900 dark:text-white">
              Demo Mode Live Stream (Explicitly Labelled Simulation)
            </p>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              Production mode never simulates data. Use Demo Mode only when testing live dashboards without live social API traffic.
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {!demoRunning ? (
            <button
              type="button"
              onClick={startDemoStream}
              disabled={!connected}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 disabled:opacity-50 text-white text-xs font-semibold"
            >
              <Play className="w-3.5 h-3.5" /> Start Demo Stream
            </button>
          ) : (
            <button
              type="button"
              onClick={stopDemoStream}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold"
            >
              <Square className="w-3.5 h-3.5" /> Stop Demo Stream
            </button>
          )}
        </div>
      </Card>

      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        <KpiCard title="Session Incoming" value={liveStats.total} tone="indigo" />
        <KpiCard title="Live Positive" value={liveStats.Positive} tone="emerald" />
        <KpiCard title="Live Negative" value={liveStats.Negative} tone="rose" />
        <KpiCard title="Live Neutral" value={liveStats.Neutral} tone="slate" />
        <KpiCard title="Live Mixed" value={liveStats.Mixed} tone="amber" />
      </div>

      <Card className="p-5">
        <h2 className="text-sm font-semibold mb-4">Incoming Analyzed Feed</h2>
        {liveFeed.length === 0 ? (
          <p className="text-sm text-slate-500 py-8 text-center">
            Waiting for incoming posts. Upload CSV, trigger a collection, or start Demo Mode above.
          </p>
        ) : (
          <div className="space-y-3">
            {liveFeed.map((post) => (
              <div
                key={post._id}
                className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 flex flex-col gap-2"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold uppercase text-slate-700 dark:text-slate-300">
                      {post.source}
                    </span>
                    <span>{post.authorHandle}</span>
                    {post.isDemo && (
                      <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300 font-medium">
                        Demo Data
                      </span>
                    )}
                  </div>
                  <span>{formatDateTime(post.publishedAt)}</span>
                </div>
                <p className="text-sm text-slate-800 dark:text-slate-200">{post.text}</p>
                {post.sentiment && (
                  <div className="flex flex-wrap items-center gap-2">
                    <SentimentBadge sentiment={post.sentiment.sentiment} />
                    <EmotionBadge emotion={post.sentiment.dominantEmotion} />
                    <span className="text-xs text-slate-500">
                      {(post.sentiment.confidence * 100).toFixed(0)}% conf
                    </span>
                    {(post.sentiment.aspects || []).map((a, idx) => (
                      <span
                        key={idx}
                        className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-xs"
                      >
                        {a.aspect}: {a.sentiment}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
