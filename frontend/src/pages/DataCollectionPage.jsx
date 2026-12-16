import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  Cpu,
  Database,
  FileUp,
  Loader2,
  Play,
  Send,
} from 'lucide-react';
import { dataApi, sentimentApi } from '../api/endpoints';
import { useProjects } from '../context/ProjectContext';
import { useToast } from '../context/ToastContext';
import { Card, EmptyState, PageHeader, SentimentBadge, EmotionBadge } from '../components/common/UiKit';
import { getApiErrorMessage } from '../utils/formatters';

export default function DataCollectionPage() {
  const { selectedProject, selectedProjectId, refreshProjects } = useProjects();
  const { showToast } = useToast();

  const [tab, setTab] = useState('csv');
  const [datasets, setDatasets] = useState([]);

  // CSV state
  const [csvFile, setCsvFile] = useState(null);
  const [csvBrand, setCsvBrand] = useState('');
  const [csvProduct, setCsvProduct] = useState('');
  const [uploading, setUploading] = useState(false);
  const [csvResult, setCsvResult] = useState(null);

  // API & Demo collection state
  const [collectSources, setCollectSources] = useState(['demo']);
  const [selectedDataset, setSelectedDataset] = useState('iphone17_sentiment_sample');
  const [collecting, setCollecting] = useState(false);
  const [collectResult, setCollectResult] = useState(null);

  // Manual entry & live NLP tester state
  const [manualText, setManualText] = useState('');
  const [manualBrand, setManualBrand] = useState('');
  const [manualProduct, setManualProduct] = useState('');
  const [manualSubmitting, setManualSubmitting] = useState(false);
  const [nlpPreview, setNlpPreview] = useState(null);
  const [analyzingPreview, setAnalyzingPreview] = useState(false);

  useEffect(() => {
    dataApi
      .getDatasets()
      .then((res) => setDatasets(res.data.data.datasets || []))
      .catch(() => {});
  }, []);

  if (!selectedProjectId) {
    return (
      <EmptyState
        icon={Database}
        title="No active project selected"
        description="Create or select a project before collecting social media posts or uploading datasets."
        action={
          <Link to="/projects/new" className="px-4 py-2 rounded-xl bg-brand-600 text-white text-sm font-medium">
            Create Project
          </Link>
        }
      />
    );
  }

  const handleCsvUpload = async (e) => {
    e.preventDefault();
    if (!csvFile) {
      showToast('Please select a .csv file first.', 'warning');
      return;
    }
    setUploading(true);
    setCsvResult(null);
    try {
      const formData = new FormData();
      formData.append('file', csvFile);
      formData.append('projectId', selectedProjectId);
      if (csvBrand) formData.append('brand', csvBrand);
      if (csvProduct) formData.append('product', csvProduct);

      const res = await dataApi.uploadCsv(formData);
      setCsvResult(res.data.data);
      showToast(res.data.message, 'success');
      refreshProjects();
    } catch (err) {
      showToast(getApiErrorMessage(err, 'CSV upload failed.'), 'error');
    } finally {
      setUploading(false);
    }
  };

  const handleCollect = async () => {
    if (!collectSources.length) {
      showToast('Select at least one source.', 'warning');
      return;
    }
    setCollecting(true);
    setCollectResult(null);
    try {
      const res = await dataApi.collect({
        projectId: selectedProjectId,
        sources: collectSources,
        datasetId: selectedDataset,
        limit: 24,
      });
      setCollectResult(res.data.data);
      if (res.data.data.errors?.length && res.data.data.insertedCount === 0) {
        showToast('Collection completed with source errors.', 'warning');
      } else {
        showToast(res.data.message, 'success');
      }
      refreshProjects();
    } catch (err) {
      showToast(getApiErrorMessage(err, 'Collection failed.'), 'error');
    } finally {
      setCollecting(false);
    }
  };

  const handleManualIngest = async (e) => {
    e.preventDefault();
    if (!manualText.trim()) return;
    setManualSubmitting(true);
    try {
      const res = await dataApi.ingestManual({
        projectId: selectedProjectId,
        entries: [
          {
            text: manualText.trim(),
            brand: manualBrand || selectedProject?.brands?.[0] || '',
            product: manualProduct || selectedProject?.products?.[0] || '',
          },
        ],
      });
      showToast(res.data.message, 'success');
      setManualText('');
      refreshProjects();
    } catch (err) {
      showToast(getApiErrorMessage(err, 'Failed to store manual post.'), 'error');
    } finally {
      setManualSubmitting(false);
    }
  };

  const handleNlpPreview = async () => {
    if (!manualText.trim()) return;
    setAnalyzingPreview(true);
    setNlpPreview(null);
    try {
      const res = await sentimentApi.analyze({
        text: manualText.trim(),
        projectId: selectedProjectId,
      });
      setNlpPreview(res.data.data.analysis);
    } catch (err) {
      showToast(getApiErrorMessage(err, 'NLP microservice unavailable.'), 'error');
    } finally {
      setAnalyzingPreview(false);
    }
  };

  const toggleSource = (id) => {
    setCollectSources((prev) =>
      prev.includes(id) ? prev.filter((s) => s !== id) : [...prev, id]
    );
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Data Acquisition & Ingestion"
        subtitle={`Collecting into "${selectedProject?.name}" with duplicate detection and automatic NLP analysis.`}
      />

      <div className="flex flex-wrap gap-2">
        {[
          { id: 'csv', label: 'CSV Upload', icon: FileUp },
          { id: 'sources', label: 'Social APIs & Demo Dataset', icon: Database },
          { id: 'manual', label: 'Manual Entry & NLP Tester', icon: Cpu },
        ].map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium border ${
                tab === t.id
                  ? 'bg-brand-600 text-white border-brand-600'
                  : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300'
              }`}
            >
              <Icon className="w-4 h-4" />
              {t.label}
            </button>
          );
        })}
      </div>

      {tab === 'csv' && (
        <Card className="p-6 space-y-5">
          <div>
            <h2 className="text-base font-semibold">Upload CSV Dataset</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              CSV must contain a <code>text</code> (or <code>review</code>/<code>comment</code>) column. Optional columns: <code>source</code>, <code>brand</code>, <code>product</code>, <code>publishedAt</code>, <code>authorHandle</code>.
            </p>
          </div>

          <form onSubmit={handleCsvUpload} className="space-y-4 text-sm">
            <input
              type="file"
              accept=".csv,text/csv"
              onChange={(e) => setCsvFile(e.target.files?.[0] || null)}
              className="block w-full text-sm file:mr-4 file:py-2 file:px-4 file:rounded-xl file:border-0 file:bg-brand-50 file:text-brand-700 dark:file:bg-brand-500/15 dark:file:text-brand-300 file:font-medium"
            />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <input
                type="text"
                value={csvBrand}
                onChange={(e) => setCsvBrand(e.target.value)}
                placeholder="Default brand override (optional)"
                className="rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2"
              />
              <input
                type="text"
                value={csvProduct}
                onChange={(e) => setCsvProduct(e.target.value)}
                placeholder="Default product override (optional)"
                className="rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2"
              />
            </div>
            <button
              type="submit"
              disabled={uploading}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white font-semibold"
            >
              {uploading && <Loader2 className="w-4 h-4 animate-spin" />}
              {uploading ? 'Importing & Analyzing...' : 'Upload & Analyze CSV'}
            </button>
          </form>

          {csvResult && (
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 text-sm space-y-1">
              <p>
                <strong>Imported:</strong> {csvResult.insertedCount} ·{' '}
                <strong>Duplicates skipped:</strong> {csvResult.duplicateCount} ·{' '}
                <strong>NLP Analyzed:</strong> {csvResult.analysis?.analyzedCount || 0}
              </p>
              {csvResult.validationWarnings?.length > 0 && (
                <p className="text-amber-600 text-xs">
                  Row warnings: {csvResult.validationWarnings.map((w) => `Row ${w.row}: ${w.message}`).join(' | ')}
                </p>
              )}
            </div>
          )}
        </Card>
      )}

      {tab === 'sources' && (
        <Card className="p-6 space-y-5">
          <div>
            <h2 className="text-base font-semibold">Official APIs & Preloaded Demonstration Dataset</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Official X, Meta, and YouTube collectors use credentials from <code>backend/.env</code>. When API keys are absent, select Demo Dataset (or CSV upload) to test the full NLP & analytics pipeline.
            </p>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-sm">
            {[
              { id: 'demo', label: 'Demo Dataset' },
              { id: 'x', label: 'X API v2' },
              { id: 'meta', label: 'Meta Graph API' },
              { id: 'youtube', label: 'YouTube Data API' },
            ].map((s) => (
              <label
                key={s.id}
                className="flex items-center gap-2 rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-2.5 cursor-pointer"
              >
                <input
                  type="checkbox"
                  checked={collectSources.includes(s.id)}
                  onChange={() => toggleSource(s.id)}
                  className="rounded text-brand-600"
                />
                <span>{s.label}</span>
              </label>
            ))}
          </div>

          {collectSources.includes('demo') && datasets.length > 0 && (
            <div>
              <label className="block text-sm font-medium mb-1.5">Demonstration Dataset</label>
              <select
                value={selectedDataset}
                onChange={(e) => setSelectedDataset(e.target.value)}
                className="w-full max-w-md rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2 text-sm"
              >
                {datasets.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          <button
            type="button"
            onClick={handleCollect}
            disabled={collecting}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white font-semibold text-sm"
          >
            {collecting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Play className="w-4 h-4" />}
            {collecting ? 'Collecting & Analyzing...' : 'Run Collection Now'}
          </button>

          {collectResult && (
            <div className="space-y-3">
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 text-sm">
                Inserted <strong>{collectResult.insertedCount}</strong> posts · Duplicates skipped:{' '}
                <strong>{collectResult.duplicateCount}</strong> · NLP analyzed:{' '}
                <strong>{collectResult.analysis?.analyzedCount || 0}</strong>
              </div>
              {collectResult.errors?.length > 0 && (
                <div className="rounded-xl border border-amber-300 dark:border-amber-500/30 bg-amber-50 dark:bg-amber-500/10 p-4 text-sm space-y-1">
                  <div className="flex items-center gap-2 font-semibold text-amber-800 dark:text-amber-300">
                    <AlertTriangle className="w-4 h-4" />
                    Source Collection Notices
                  </div>
                  {collectResult.errors.map((err, i) => (
                    <p key={i} className="text-xs text-amber-700 dark:text-amber-200">
                      <strong>{err.source.toUpperCase()}:</strong> {err.message}
                    </p>
                  ))}
                </div>
              )}
            </div>
          )}
        </Card>
      )}

      {tab === 'manual' && (
        <Card className="p-6 space-y-5">
          <div>
            <h2 className="text-base font-semibold">Manual Post Entry & Live NLP Analyzer</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Preview real-time transformer classification, emotions, aspects, language, and spam scoring, or save directly into your project.
            </p>
          </div>

          <form onSubmit={handleManualIngest} className="space-y-4 text-sm">
            <textarea
              rows={4}
              required
              value={manualText}
              onChange={(e) => setManualText(e.target.value)}
              placeholder='Try: "The camera is excellent, but battery backup is disappointing. #iPhone17"'
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 p-3.5"
            />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <input
                type="text"
                value={manualBrand}
                onChange={(e) => setManualBrand(e.target.value)}
                placeholder="Brand (e.g., Apple)"
                className="rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2"
              />
              <input
                type="text"
                value={manualProduct}
                onChange={(e) => setManualProduct(e.target.value)}
                placeholder="Product (e.g., iPhone 17)"
                className="rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2"
              />
            </div>

            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={handleNlpPreview}
                disabled={analyzingPreview || !manualText.trim()}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-brand-300 dark:border-brand-500/40 text-brand-700 dark:text-brand-300 font-medium"
              >
                {analyzingPreview ? <Loader2 className="w-4 h-4 animate-spin" /> : <Cpu className="w-4 h-4" />}
                Test NLP Analysis
              </button>
              <button
                type="submit"
                disabled={manualSubmitting || !manualText.trim()}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white font-semibold"
              >
                {manualSubmitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                Save & Analyze to Project
              </button>
            </div>
          </form>

          {nlpPreview && (
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 space-y-3 text-sm">
              <div className="flex flex-wrap items-center gap-2.5">
                <SentimentBadge sentiment={nlpPreview.sentiment} />
                <EmotionBadge emotion={nlpPreview.dominant_emotion} />
                <span className="text-xs text-slate-500">
                  Confidence: <strong>{(nlpPreview.confidence * 100).toFixed(1)}%</strong>
                </span>
                <span className="text-xs text-slate-500">
                  Language: <strong className="uppercase">{nlpPreview.language}</strong>
                </span>
                {nlpPreview.spam?.is_spam && (
                  <span className="px-2 py-0.5 rounded-full text-xs bg-rose-100 text-rose-700">
                    Spam Flagged
                  </span>
                )}
              </div>

              {nlpPreview.aspects?.length > 0 && (
                <div>
                  <p className="text-xs font-semibold text-slate-500 mb-1.5">Aspect-Based Sentiments</p>
                  <div className="flex flex-wrap gap-2">
                    {nlpPreview.aspects.map((a, idx) => (
                      <span
                        key={idx}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs"
                      >
                        <strong>{a.aspect}:</strong>
                        <SentimentBadge sentiment={a.sentiment} />
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {nlpPreview.keywords?.length > 0 && (
                <p className="text-xs text-slate-500">
                  <strong>Keywords:</strong> {nlpPreview.keywords.join(', ')}
                </p>
              )}
            </div>
          )}
        </Card>
      )}
    </div>
  );
}
