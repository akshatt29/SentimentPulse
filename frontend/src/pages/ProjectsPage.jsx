import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Edit3, History, PlusCircle, Search, Trash2, X } from 'lucide-react';
import { projectsApi } from '../api/endpoints';
import { useProjects } from '../context/ProjectContext';
import { useToast } from '../context/ToastContext';
import { Card, EmptyState, LoadingSkeleton, PageHeader } from '../components/common/UiKit';
import { formatDateTime, getApiErrorMessage } from '../utils/formatters';

export default function ProjectsPage() {
  const { projects, selectedProjectId, selectProject, refreshProjects, loadingProjects } = useProjects();
  const { showToast } = useToast();

  const [search, setSearch] = useState('');
  const [editing, setEditing] = useState(null);
  const [historyProject, setHistoryProject] = useState(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    refreshProjects();
  }, [refreshProjects]);

  const filtered = projects.filter((p) =>
    `${p.name} ${p.description} ${(p.keywords || []).join(' ')} ${(p.brands || []).join(' ')}`
      .toLowerCase()
      .includes(search.toLowerCase())
  );

  const openEdit = (p) => {
    setEditing({
      _id: p._id,
      name: p.name,
      description: p.description || '',
      keywords: (p.keywords || []).join(', '),
      hashtags: (p.hashtags || []).join(', '),
      brands: (p.brands || []).join(', '),
      products: (p.products || []).join(', '),
      collectionIntervalMinutes: p.collectionIntervalMinutes || 15,
      status: p.status || 'active',
      negativeThresholdPercent: p.alertConfig?.negativeThresholdPercent ?? 40,
    });
  };

  const handleSaveEdit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const splitList = (val) => val.split(',').map((s) => s.trim()).filter(Boolean);
      await projectsApi.update(editing._id, {
        name: editing.name,
        description: editing.description,
        keywords: splitList(editing.keywords),
        hashtags: splitList(editing.hashtags),
        brands: splitList(editing.brands),
        products: splitList(editing.products),
        collectionIntervalMinutes: Number(editing.collectionIntervalMinutes),
        status: editing.status,
        alertConfig: { negativeThresholdPercent: Number(editing.negativeThresholdPercent) },
      });
      showToast('Project updated successfully.', 'success');
      setEditing(null);
      await refreshProjects();
    } catch (err) {
      showToast(getApiErrorMessage(err, 'Failed to update project.'), 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (p) => {
    if (!window.confirm(`Delete "${p.name}" and all its collected posts & sentiment records?`)) {
      return;
    }
    try {
      await projectsApi.remove(p._id);
      showToast('Project deleted.', 'success');
      await refreshProjects();
    } catch (err) {
      showToast(getApiErrorMessage(err, 'Failed to delete project.'), 'error');
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Project Management"
        subtitle="Configure keywords, hashtags, brands, collection intervals, and alert thresholds."
        actions={
          <Link
            to="/projects/new"
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-sm font-medium"
          >
            <PlusCircle className="w-4 h-4" />
            New Project
          </Link>
        }
      />

      <div className="relative max-w-md">
        <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search projects by name, keyword, or brand..."
          className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 pl-10 pr-4 py-2.5 text-sm"
        />
      </div>

      {loadingProjects ? (
        <LoadingSkeleton rows={4} />
      ) : filtered.length === 0 ? (
        <EmptyState
          title="No projects found"
          description="Create a new sentiment monitoring project to begin."
          action={
            <Link
              to="/projects/new"
              className="px-4 py-2 rounded-xl bg-brand-600 text-white text-sm font-medium"
            >
              Create Project
            </Link>
          }
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {filtered.map((p) => {
            const isSelected = p._id === selectedProjectId;
            return (
              <Card
                key={p._id}
                className={`p-5 flex flex-col justify-between ${
                  isSelected ? 'ring-2 ring-brand-500' : ''
                }`}
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                        {p.name}
                      </h3>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        Status: <span className="capitalize font-medium">{p.status}</span> · Interval:{' '}
                        {p.collectionIntervalMinutes}m
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => selectProject(p._id)}
                      className={`px-3 py-1 rounded-lg text-xs font-medium ${
                        isSelected
                          ? 'bg-brand-600 text-white'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200'
                      }`}
                    >
                      {isSelected ? 'Active' : 'Select'}
                    </button>
                  </div>

                  {p.description && (
                    <p className="mt-2.5 text-sm text-slate-600 dark:text-slate-300 line-clamp-2">
                      {p.description}
                    </p>
                  )}

                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {(p.keywords || []).slice(0, 5).map((kw) => (
                      <span
                        key={kw}
                        className="px-2 py-0.5 rounded-md text-xs bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300"
                      >
                        {kw}
                      </span>
                    ))}
                    {(p.hashtags || []).slice(0, 4).map((tag) => (
                      <span
                        key={tag}
                        className="px-2 py-0.5 rounded-md text-xs bg-brand-50 dark:bg-brand-500/15 text-brand-700 dark:text-brand-300"
                      >
                        {tag}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="mt-5 pt-4 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs">
                  <div className="text-slate-500 dark:text-slate-400">
                    Posts: <strong className="text-slate-900 dark:text-white">{p.stats?.totalPosts || 0}</strong>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setHistoryProject(p)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                      <History className="w-3.5 h-3.5" /> History
                    </button>
                    <button
                      type="button"
                      onClick={() => openEdit(p)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                      <Edit3 className="w-3.5 h-3.5" /> Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(p)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-500/10"
                    >
                      <Trash2 className="w-3.5 h-3.5" /> Delete
                    </button>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* Edit Modal */}
      {editing && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
          <Card className="w-full max-w-lg p-6 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-bold">Edit Project</h2>
              <button type="button" onClick={() => setEditing(null)}>
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSaveEdit} className="space-y-3.5 text-sm">
              <div>
                <label className="block font-medium mb-1">Project Name</label>
                <input
                  required
                  value={editing.name}
                  onChange={(e) => setEditing({ ...editing, name: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2"
                />
              </div>
              <div>
                <label className="block font-medium mb-1">Description</label>
                <textarea
                  rows={2}
                  value={editing.description}
                  onChange={(e) => setEditing({ ...editing, description: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2"
                />
              </div>
              <div>
                <label className="block font-medium mb-1">Keywords (comma-separated)</label>
                <input
                  value={editing.keywords}
                  onChange={(e) => setEditing({ ...editing, keywords: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2"
                />
              </div>
              <div>
                <label className="block font-medium mb-1">Hashtags (comma-separated)</label>
                <input
                  value={editing.hashtags}
                  onChange={(e) => setEditing({ ...editing, hashtags: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium mb-1">Brands</label>
                  <input
                    value={editing.brands}
                    onChange={(e) => setEditing({ ...editing, brands: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2"
                  />
                </div>
                <div>
                  <label className="block font-medium mb-1">Products</label>
                  <input
                    value={editing.products}
                    onChange={(e) => setEditing({ ...editing, products: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2"
                  />
                </div>
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block font-medium mb-1">Status</label>
                  <select
                    value={editing.status}
                    onChange={(e) => setEditing({ ...editing, status: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2"
                  >
                    <option value="active">Active</option>
                    <option value="paused">Paused</option>
                    <option value="archived">Archived</option>
                  </select>
                </div>
                <div>
                  <label className="block font-medium mb-1">Interval (min)</label>
                  <input
                    type="number"
                    min={1}
                    max={1440}
                    value={editing.collectionIntervalMinutes}
                    onChange={(e) =>
                      setEditing({ ...editing, collectionIntervalMinutes: e.target.value })
                    }
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2"
                  />
                </div>
                <div>
                  <label className="block font-medium mb-1">Neg. Alert %</label>
                  <input
                    type="number"
                    min={1}
                    max={100}
                    value={editing.negativeThresholdPercent}
                    onChange={(e) =>
                      setEditing({ ...editing, negativeThresholdPercent: e.target.value })
                    }
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditing(null)}
                  className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 rounded-xl bg-brand-600 text-white font-medium"
                >
                  {saving ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </form>
          </Card>
        </div>
      )}

      {/* Project History Modal */}
      {historyProject && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
          <Card className="w-full max-w-lg p-6 max-h-[80vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-bold">History: {historyProject.name}</h2>
              <button type="button" onClick={() => setHistoryProject(null)}>
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="space-y-3">
              {(historyProject.history || [])
                .slice()
                .reverse()
                .map((h, i) => (
                  <div
                    key={i}
                    className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 text-sm"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-semibold capitalize">{h.action.replace('_', ' ')}</span>
                      <span className="text-xs text-slate-400">{formatDateTime(h.timestamp)}</span>
                    </div>
                    <p className="text-slate-600 dark:text-slate-300 mt-1 text-xs">{h.details}</p>
                  </div>
                ))}
            </div>
          </Card>
        </div>
      )}
    </div>
  );
}
