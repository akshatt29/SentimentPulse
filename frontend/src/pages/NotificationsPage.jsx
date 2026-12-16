import { useCallback, useEffect, useState } from 'react';
import { Bell, CheckCheck, Trash2 } from 'lucide-react';
import { alertsApi } from '../api/endpoints';
import { useSocket } from '../context/SocketContext';
import { useToast } from '../context/ToastContext';
import { Card, EmptyState, LoadingSkeleton, PageHeader } from '../components/common/UiKit';
import { formatDateTime, getApiErrorMessage } from '../utils/formatters';

export default function NotificationsPage() {
  const { setUnreadAlerts, refreshUnreadAlerts } = useSocket();
  const { showToast } = useToast();

  const [alerts, setAlerts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filterType, setFilterType] = useState('');

  const loadAlerts = useCallback(async () => {
    setLoading(true);
    try {
      const params = {};
      if (filterType) params.type = filterType;
      const res = await alertsApi.list(params);
      setAlerts(res.data.data.alerts || []);
      setUnreadAlerts(res.data.data.unreadCount || 0);
    } catch (err) {
      showToast(getApiErrorMessage(err, 'Failed to fetch notifications.'), 'error');
    } finally {
      setLoading(false);
    }
  }, [filterType, setUnreadAlerts, showToast]);

  useEffect(() => {
    loadAlerts();
  }, [loadAlerts]);

  const handleMarkRead = async (id) => {
    try {
      await alertsApi.markRead(id);
      setAlerts((prev) => prev.map((a) => (a._id === id ? { ...a, isRead: true } : a)));
      refreshUnreadAlerts();
    } catch (err) {
      showToast(getApiErrorMessage(err), 'error');
    }
  };

  const handleMarkAll = async () => {
    try {
      await alertsApi.markAllRead();
      setAlerts((prev) => prev.map((a) => ({ ...a, isRead: true })));
      setUnreadAlerts(0);
      showToast('All notifications marked as read.', 'success');
    } catch (err) {
      showToast(getApiErrorMessage(err), 'error');
    }
  };

  const handleDelete = async (id) => {
    try {
      await alertsApi.remove(id);
      setAlerts((prev) => prev.filter((a) => a._id !== id));
      refreshUnreadAlerts();
    } catch (err) {
      showToast(getApiErrorMessage(err), 'error');
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Notifications & Alerts"
        subtitle="Negative sentiment spikes, trending keywords, collection errors, and report availability."
        actions={
          <button
            type="button"
            onClick={handleMarkAll}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-medium"
          >
            <CheckCheck className="w-4 h-4" />
            Mark All Read
          </button>
        }
      />

      <div className="flex gap-2 flex-wrap">
        {[
          { id: '', label: 'All' },
          { id: 'negative_spike', label: 'Negative Spikes' },
          { id: 'trending_keyword', label: 'Trending Keywords' },
          { id: 'collection_error', label: 'Collection Errors' },
          { id: 'report_ready', label: 'Reports Ready' },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setFilterType(t.id)}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-medium border ${
              filterType === t.id
                ? 'bg-brand-600 text-white border-brand-600'
                : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {loading ? (
        <LoadingSkeleton rows={4} />
      ) : alerts.length === 0 ? (
        <EmptyState
          icon={Bell}
          title="No alerts yet"
          description="Alerts appear automatically when negative sentiment exceeds your threshold, keywords trend, or reports finish."
        />
      ) : (
        <div className="space-y-3">
          {alerts.map((a) => (
            <Card
              key={a._id}
              className={`p-4 flex items-start justify-between gap-4 ${
                !a.isRead ? 'border-l-4 border-l-brand-600' : ''
              }`}
            >
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-semibold">{a.title}</span>
                  <span className="px-2 py-0.5 rounded-md text-[11px] uppercase bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                    {a.type.replace('_', ' ')}
                  </span>
                  {!a.isRead && (
                    <span className="px-2 py-0.5 rounded-full text-[11px] bg-brand-100 text-brand-700 dark:bg-brand-500/20 dark:text-brand-300 font-medium">
                      Unread
                    </span>
                  )}
                </div>
                <p className="text-sm text-slate-600 dark:text-slate-300">{a.message}</p>
                <p className="text-xs text-slate-400">
                  {a.project?.name ? `${a.project.name} · ` : ''}
                  {formatDateTime(a.createdAt)}
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {!a.isRead && (
                  <button
                    type="button"
                    onClick={() => handleMarkRead(a._id)}
                    className="px-2.5 py-1.5 rounded-lg text-xs border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
                  >
                    Mark read
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => handleDelete(a._id)}
                  className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-500/10"
                  aria-label="Delete alert"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
