import { useCallback, useEffect, useState } from 'react';
import { Activity, AlertTriangle, Database, FolderKanban, RefreshCw, Users } from 'lucide-react';
import { adminApi } from '../api/endpoints';
import { useToast } from '../context/ToastContext';
import { Card, KpiCard, LoadingSkeleton, PageHeader } from '../components/common/UiKit';
import { formatDateTime, getApiErrorMessage } from '../utils/formatters';

export default function AdminDashboardPage() {
  const { showToast } = useToast();

  const [loading, setLoading] = useState(true);
  const [overview, setOverview] = useState(null);
  const [users, setUsers] = useState([]);
  const [projects, setProjects] = useState([]);
  const [logs, setLogs] = useState([]);
  const [datasets, setDatasets] = useState([]);
  const [logLevel, setLogLevel] = useState('');

  const loadAdminData = useCallback(async () => {
    setLoading(true);
    try {
      const [ov, us, pr, lg, ds] = await Promise.all([
        adminApi.overview(),
        adminApi.users({ limit: 50 }),
        adminApi.projects({ limit: 50 }),
        adminApi.logs({ level: logLevel || undefined, limit: 30 }),
        adminApi.datasets(),
      ]);
      setOverview(ov.data.data);
      setUsers(us.data.data.users || []);
      setProjects(pr.data.data.projects || []);
      setLogs(lg.data.data.logs || []);
      setDatasets(ds.data.data.datasets || []);
    } catch (err) {
      showToast(getApiErrorMessage(err, 'Failed to load admin console.'), 'error');
    } finally {
      setLoading(false);
    }
  }, [logLevel, showToast]);

  useEffect(() => {
    loadAdminData();
  }, [loadAdminData]);

  const toggleUserActive = async (u) => {
    try {
      await adminApi.updateUser(u._id, { isActive: !u.isActive });
      showToast(`Updated ${u.email}`, 'success');
      loadAdminData();
    } catch (err) {
      showToast(getApiErrorMessage(err), 'error');
    }
  };

  const totals = overview?.totals || {};

  return (
    <div className="space-y-6">
      <PageHeader
        title="Administrator Console"
        subtitle="System-wide users, projects, NLP health, API usage, error logs, and datasets."
        actions={
          <button
            type="button"
            onClick={loadAdminData}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-medium"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        }
      />

      {loading && !overview ? (
        <LoadingSkeleton rows={6} />
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
            <KpiCard title="Total Users" value={totals.users || 0} subtitle={`${totals.activeUsers || 0} active`} icon={Users} tone="indigo" />
            <KpiCard title="Projects" value={totals.projects || 0} icon={FolderKanban} tone="emerald" />
            <KpiCard title="Data Records" value={totals.posts || 0} subtitle={`${totals.sentiments || 0} analyzed`} icon={Database} tone="slate" />
            <KpiCard
              title="NLP Microservice"
              value={overview?.nlpStatus?.ok ? 'Online' : 'Offline'}
              icon={Activity}
              tone={overview?.nlpStatus?.ok ? 'emerald' : 'rose'}
            />
            <KpiCard title="System Errors" value={totals.errors || 0} icon={AlertTriangle} tone="rose" />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card className="p-5 overflow-x-auto">
              <h3 className="text-sm font-semibold mb-3">User Management</h3>
              <table className="w-full text-xs text-left">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 uppercase">
                    <th className="py-2 pr-3">Name / Email</th>
                    <th className="py-2 pr-3">Role</th>
                    <th className="py-2 pr-3">Projects</th>
                    <th className="py-2 pr-3">Status</th>
                    <th className="py-2">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {users.map((u) => (
                    <tr key={u._id}>
                      <td className="py-2.5 pr-3">
                        <p className="font-semibold">{u.name}</p>
                        <p className="text-slate-400">{u.email}</p>
                      </td>
                      <td className="py-2.5 pr-3 uppercase">{u.role}</td>
                      <td className="py-2.5 pr-3">{u.projectCount}</td>
                      <td className="py-2.5 pr-3">
                        <span className={u.isActive ? 'text-emerald-600' : 'text-rose-600'}>
                          {u.isActive ? 'Active' : 'Disabled'}
                        </span>
                      </td>
                      <td className="py-2.5">
                        <button
                          type="button"
                          onClick={() => toggleUserActive(u)}
                          className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
                        >
                          {u.isActive ? 'Disable' : 'Enable'}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </Card>

            <Card className="p-5 overflow-x-auto">
              <h3 className="text-sm font-semibold mb-3">Project Monitoring & Datasets</h3>
              <div className="space-y-2 mb-4">
                {projects.slice(0, 8).map((p) => (
                  <div
                    key={p._id}
                    className="p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs"
                  >
                    <div>
                      <p className="font-semibold">{p.name}</p>
                      <p className="text-slate-400">Owner: {p.owner?.email || '—'}</p>
                    </div>
                    <span className="capitalize px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800">
                      {p.collectionStatus?.state || 'idle'}
                    </span>
                  </div>
                ))}
              </div>
              <h4 className="text-xs font-semibold uppercase text-slate-500 mb-2">Preloaded Datasets</h4>
              {datasets.map((d) => (
                <div key={d.id} className="text-xs text-slate-600 dark:text-slate-300">
                  • <strong>{d.name}</strong> ({d.fileName})
                </div>
              ))}
            </Card>
          </div>

          <Card className="p-5">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-semibold">API Usage & System Error Logs</h3>
              <select
                value={logLevel}
                onChange={(e) => setLogLevel(e.target.value)}
                className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-1.5 text-xs"
              >
                <option value="">All Levels</option>
                <option value="error">Errors Only</option>
                <option value="warn">Warnings</option>
                <option value="info">Info</option>
              </select>
            </div>
            <div className="space-y-2 max-h-80 overflow-y-auto text-xs">
              {logs.map((l) => (
                <div
                  key={l._id}
                  className="p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2"
                >
                  <div>
                    <span
                      className={`px-1.5 py-0.5 rounded font-semibold uppercase mr-2 ${
                        l.level === 'error'
                          ? 'bg-rose-100 text-rose-700'
                          : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                      }`}
                    >
                      {l.level}
                    </span>
                    <span className="font-medium uppercase text-slate-500 mr-2">[{l.category}]</span>
                    <span>{l.message}</span>
                  </div>
                  <span className="text-slate-400">{formatDateTime(l.createdAt)}</span>
                </div>
              ))}
            </div>
          </Card>
        </>
      )}
    </div>
  );
}
