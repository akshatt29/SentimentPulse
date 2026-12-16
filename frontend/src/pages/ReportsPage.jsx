import { useCallback, useEffect, useState } from 'react';
import { Download, FileSpreadsheet, FileText, Loader2, Trash2 } from 'lucide-react';
import { reportsApi } from '../api/endpoints';
import { useProjects } from '../context/ProjectContext';
import { useToast } from '../context/ToastContext';
import { Card, EmptyState, LoadingSkeleton, PageHeader } from '../components/common/UiKit';
import { formatDateTime, getApiErrorMessage, triggerBlobDownload } from '../utils/formatters';

export default function ReportsPage() {
  const { selectedProjectId, selectedProject } = useProjects();
  const { showToast } = useToast();

  const [reports, setReports] = useState([]);
  const [loading, setLoading] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [form, setForm] = useState({
    format: 'pdf',
    title: '',
    startDate: '',
    endDate: '',
    sentiment: '',
    brands: '',
  });

  const loadReports = useCallback(async () => {
    if (!selectedProjectId) return;
    setLoading(true);
    try {
      const res = await reportsApi.listByProject(selectedProjectId);
      setReports(res.data.data.reports || []);
    } catch (err) {
      showToast(getApiErrorMessage(err, 'Failed to load reports.'), 'error');
    } finally {
      setLoading(false);
    }
  }, [selectedProjectId, showToast]);

  useEffect(() => {
    loadReports();
  }, [loadReports]);

  if (!selectedProjectId) {
    return (
      <EmptyState
        icon={FileSpreadsheet}
        title="No project selected"
        description="Select a project to generate downloadable PDF and CSV analytics reports."
      />
    );
  }

  const handleGenerate = async (e) => {
    e.preventDefault();
    setGenerating(true);
    try {
      const payload = {
        format: form.format,
        title: form.title.trim() || undefined,
        startDate: form.startDate || undefined,
        endDate: form.endDate || undefined,
        sentiment: form.sentiment || undefined,
        brands: form.brands
          ? form.brands.split(',').map((b) => b.trim()).filter(Boolean)
          : undefined,
      };
      const res = await reportsApi.generate(selectedProjectId, payload);
      showToast(res.data.message, 'success');
      setForm({ ...form, title: '' });
      await loadReports();
    } catch (err) {
      showToast(getApiErrorMessage(err, 'Failed to generate report.'), 'error');
    } finally {
      setGenerating(false);
    }
  };

  const handleDownload = async (report) => {
    try {
      const res = await reportsApi.downloadBlob(report._id);
      triggerBlobDownload(res.data, report.fileName);
    } catch (err) {
      showToast(getApiErrorMessage(err, 'Download failed.'), 'error');
    }
  };

  const handleDelete = async (id) => {
    try {
      await reportsApi.remove(id);
      setReports((prev) => prev.filter((r) => r._id !== id));
      showToast('Report deleted.', 'success');
    } catch (err) {
      showToast(getApiErrorMessage(err), 'error');
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Reports & Export"
        subtitle={`Generate downloadable PDF and CSV reports for "${selectedProject?.name}"`}
      />

      <Card className="p-6">
        <h2 className="text-base font-semibold mb-4">Generate New Report</h2>
        <form onSubmit={handleGenerate} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 text-sm">
          <div>
            <label className="block font-medium mb-1">Format</label>
            <select
              value={form.format}
              onChange={(e) => setForm({ ...form, format: e.target.value })}
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2"
            >
              <option value="pdf">PDF Executive Report</option>
              <option value="csv">CSV Full Dataset Export</option>
            </select>
          </div>
          <div>
            <label className="block font-medium mb-1">Custom Title (optional)</label>
            <input
              type="text"
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              placeholder="e.g., Launch Week Executive Summary"
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2"
            />
          </div>
          <div>
            <label className="block font-medium mb-1">Sentiment Filter</label>
            <select
              value={form.sentiment}
              onChange={(e) => setForm({ ...form, sentiment: e.target.value })}
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2"
            >
              <option value="">All Sentiments</option>
              <option value="Positive">Positive</option>
              <option value="Negative">Negative</option>
              <option value="Neutral">Neutral</option>
              <option value="Mixed">Mixed</option>
            </select>
          </div>
          <div>
            <label className="block font-medium mb-1">Start Date</label>
            <input
              type="date"
              value={form.startDate}
              onChange={(e) => setForm({ ...form, startDate: e.target.value })}
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2"
            />
          </div>
          <div>
            <label className="block font-medium mb-1">End Date</label>
            <input
              type="date"
              value={form.endDate}
              onChange={(e) => setForm({ ...form, endDate: e.target.value })}
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2"
            />
          </div>
          <div>
            <label className="block font-medium mb-1">Brands (comma-separated)</label>
            <input
              type="text"
              value={form.brands}
              onChange={(e) => setForm({ ...form, brands: e.target.value })}
              placeholder="Apple, Samsung"
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2"
            />
          </div>

          <div className="sm:col-span-2 lg:col-span-3 flex justify-end">
            <button
              type="submit"
              disabled={generating}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white font-semibold"
            >
              {generating && <Loader2 className="w-4 h-4 animate-spin" />}
              Generate {form.format.toUpperCase()} Report
            </button>
          </div>
        </form>
      </Card>

      <Card className="p-5">
        <h2 className="text-sm font-semibold mb-4">Generated Reports History</h2>
        {loading ? (
          <LoadingSkeleton rows={3} />
        ) : reports.length === 0 ? (
          <p className="text-sm text-slate-500 py-6 text-center">No reports generated for this project yet.</p>
        ) : (
          <div className="space-y-3">
            {reports.map((r) => (
              <div
                key={r._id}
                className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="flex items-start gap-3">
                  <div className="p-2 rounded-lg bg-brand-50 dark:bg-brand-500/15 text-brand-600">
                    {r.format === 'csv' ? <FileSpreadsheet className="w-5 h-5" /> : <FileText className="w-5 h-5" />}
                  </div>
                  <div>
                    <p className="text-sm font-semibold">{r.title}</p>
                    <p className="text-xs text-slate-500">
                      {r.format.toUpperCase()} · {r.summary?.totalPosts || 0} posts · Pos{' '}
                      {r.summary?.positivePct || 0}% / Neg {r.summary?.negativePct || 0}% ·{' '}
                      {formatDateTime(r.createdAt)}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleDownload(r)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-xs font-medium"
                  >
                    <Download className="w-3.5 h-3.5" /> Download
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(r._id)}
                    className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-500/10"
                    aria-label="Delete report"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
