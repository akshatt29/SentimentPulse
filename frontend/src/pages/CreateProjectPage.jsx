import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Loader2, Sparkles } from 'lucide-react';
import { projectsApi } from '../api/endpoints';
import { useProjects } from '../context/ProjectContext';
import { useToast } from '../context/ToastContext';
import { Card, PageHeader } from '../components/common/UiKit';
import { getApiErrorMessage } from '../utils/formatters';

const AVAILABLE_SOURCES = [
  { id: 'x', label: 'X API v2' },
  { id: 'meta', label: 'Meta Graph API' },
  { id: 'youtube', label: 'YouTube Data API' },
  { id: 'csv', label: 'CSV Dataset Upload' },
  { id: 'manual', label: 'Manual Entry' },
  { id: 'demo', label: 'Demo Dataset' },
];

export default function CreateProjectPage() {
  const navigate = useNavigate();
  const { refreshProjects, selectProject } = useProjects();
  const { showToast } = useToast();

  const [form, setForm] = useState({
    name: '',
    description: '',
    keywords: '',
    hashtags: '',
    brands: '',
    products: '',
    sources: ['csv', 'manual', 'demo'],
    collectionIntervalMinutes: 15,
    negativeThresholdPercent: 40,
    trendingKeywordMinCount: 5,
    isDemoMode: false,
  });
  const [submitting, setSubmitting] = useState(false);

  const loadPreset = () => {
    setForm({
      name: 'iPhone 17 Customer Sentiment Analysis',
      description:
        'Tracking launch sentiment, aspect feedback (camera, battery, display), and competitor mentions across social platforms.',
      keywords: 'iPhone 17, camera, battery, display, overheating',
      hashtags: '#iPhone17, #AppleEvent, #GalaxyS26',
      brands: 'Apple, Samsung, Google',
      products: 'iPhone 17, Galaxy S26, Pixel 10',
      sources: ['x', 'youtube', 'meta', 'csv', 'demo'],
      collectionIntervalMinutes: 15,
      negativeThresholdPercent: 35,
      trendingKeywordMinCount: 3,
      isDemoMode: true,
    });
  };

  const toggleSource = (id) => {
    setForm((prev) => ({
      ...prev,
      sources: prev.sources.includes(id)
        ? prev.sources.filter((s) => s !== id)
        : [...prev.sources, id],
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const split = (str) => str.split(',').map((s) => s.trim()).filter(Boolean);
      const res = await projectsApi.create({
        name: form.name,
        description: form.description,
        keywords: split(form.keywords),
        hashtags: split(form.hashtags),
        brands: split(form.brands),
        products: split(form.products),
        sources: form.sources,
        collectionIntervalMinutes: Number(form.collectionIntervalMinutes),
        isDemoMode: form.isDemoMode,
        alertConfig: {
          negativeThresholdPercent: Number(form.negativeThresholdPercent),
          trendingKeywordMinCount: Number(form.trendingKeywordMinCount),
          enableRealTimeAlerts: true,
        },
      });
      const created = res.data.data.project;
      await refreshProjects();
      selectProject(created._id);
      showToast('Project created! Now ingest data or upload a CSV.', 'success');
      navigate('/data-collection');
    } catch (err) {
      showToast(getApiErrorMessage(err, 'Failed to create project.'), 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-3xl space-y-6">
      <PageHeader
        title="Create Sentiment Project"
        subtitle="Define monitored keywords, hashtags, brands, data sources, and alert rules."
        actions={
          <button
            type="button"
            onClick={loadPreset}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-brand-200 dark:border-brand-500/30 bg-brand-50 dark:bg-brand-500/10 text-brand-700 dark:text-brand-300 text-sm font-medium"
          >
            <Sparkles className="w-4 h-4" />
            Load iPhone 17 Example
          </button>
        }
      />

      <Card className="p-6">
        <form onSubmit={handleSubmit} className="space-y-5 text-sm">
          <div>
            <label className="block font-medium mb-1.5">Project Name *</label>
            <input
              required
              minLength={2}
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="e.g., iPhone 17 Customer Sentiment Analysis"
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2.5"
            />
          </div>

          <div>
            <label className="block font-medium mb-1.5">Description</label>
            <textarea
              rows={3}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder="Describe the monitoring scope and goals..."
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2.5"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block font-medium mb-1.5">Keywords (comma-separated)</label>
              <input
                value={form.keywords}
                onChange={(e) => setForm({ ...form, keywords: e.target.value })}
                placeholder="iPhone 17, camera, battery"
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2.5"
              />
            </div>
            <div>
              <label className="block font-medium mb-1.5">Hashtags (comma-separated)</label>
              <input
                value={form.hashtags}
                onChange={(e) => setForm({ ...form, hashtags: e.target.value })}
                placeholder="#iPhone17, #Apple"
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2.5"
              />
            </div>
            <div>
              <label className="block font-medium mb-1.5">Brands (comma-separated)</label>
              <input
                value={form.brands}
                onChange={(e) => setForm({ ...form, brands: e.target.value })}
                placeholder="Apple, Samsung, Google"
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2.5"
              />
            </div>
            <div>
              <label className="block font-medium mb-1.5">Products (comma-separated)</label>
              <input
                value={form.products}
                onChange={(e) => setForm({ ...form, products: e.target.value })}
                placeholder="iPhone 17, Galaxy S26"
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2.5"
              />
            </div>
          </div>

          <div>
            <label className="block font-medium mb-2">Data Sources</label>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              {AVAILABLE_SOURCES.map((src) => (
                <label
                  key={src.id}
                  className="flex items-center gap-2 rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-2 cursor-pointer"
                >
                  <input
                    type="checkbox"
                    checked={form.sources.includes(src.id)}
                    onChange={() => toggleSource(src.id)}
                    className="rounded text-brand-600"
                  />
                  <span>{src.label}</span>
                </label>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block font-medium mb-1.5">Collection Interval (min)</label>
              <input
                type="number"
                min={1}
                max={1440}
                value={form.collectionIntervalMinutes}
                onChange={(e) =>
                  setForm({ ...form, collectionIntervalMinutes: e.target.value })
                }
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2.5"
              />
            </div>
            <div>
              <label className="block font-medium mb-1.5">Negative Spike Alert (%)</label>
              <input
                type="number"
                min={1}
                max={100}
                value={form.negativeThresholdPercent}
                onChange={(e) =>
                  setForm({ ...form, negativeThresholdPercent: e.target.value })
                }
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2.5"
              />
            </div>
            <div>
              <label className="block font-medium mb-1.5">Trending Keyword Min</label>
              <input
                type="number"
                min={2}
                value={form.trendingKeywordMinCount}
                onChange={(e) =>
                  setForm({ ...form, trendingKeywordMinCount: e.target.value })
                }
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2.5"
              />
            </div>
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => navigate('/projects')}
              className="px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 font-medium"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white font-semibold"
            >
              {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
              Create Project
            </button>
          </div>
        </form>
      </Card>
    </div>
  );
}
