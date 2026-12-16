import { Link } from 'react-router-dom';
import {
  Activity,
  ArrowRight,
  BarChart3,
  Cpu,
  FileSpreadsheet,
  Moon,
  Radio,
  ShieldCheck,
  Sun,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';

export default function LandingPage() {
  const { isAuthenticated } = useAuth();
  const { theme, toggleTheme } = useTheme();

  const features = [
    {
      icon: Cpu,
      title: 'Transformer NLP Pipeline',
      desc: 'Python FastAPI + Hugging Face models classify Positive, Negative, Neutral, and Mixed sentiment alongside 6 core emotions and aspect-based opinions.',
    },
    {
      icon: Radio,
      title: 'Real-Time Socket.IO Monitoring',
      desc: 'Track incoming posts, live sentiment shifts, collection errors, and configurable negative-spike alerts the moment records arrive.',
    },
    {
      icon: BarChart3,
      title: 'MongoDB Aggregation Analytics',
      desc: 'Compute KPIs, time-series trends with linear forecasting, top keywords, platform splits, and multi-brand comparisons directly from stored records.',
    },
    {
      icon: FileSpreadsheet,
      title: 'Official APIs, CSV & Demo Datasets',
      desc: 'Ingest via X API v2, Meta Graph API, YouTube Data API v3, validated CSV uploads, manual text entry, or preloaded demonstration datasets.',
    },
    {
      icon: ShieldCheck,
      title: 'Enterprise Security & RBAC',
      desc: 'JWT authentication, bcrypt hashing, strict project ownership checks, rate limiting, and a full Admin monitoring console.',
    },
    {
      icon: Activity,
      title: 'Executive PDF & CSV Exports',
      desc: 'Generate downloadable project-wise and date-filtered PDF summaries, raw CSV exports, and PNG chart snapshots.',
    },
  ];

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      <header className="border-b border-slate-200 dark:border-slate-800 bg-white/80 dark:bg-slate-900/80 backdrop-blur sticky top-0 z-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-brand-600 text-white">
              <Activity className="w-5 h-5" />
            </div>
            <span className="font-bold text-lg tracking-tight">SentimentPulse</span>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={toggleTheme}
              className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
              aria-label="Toggle theme"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4" />}
            </button>
            {isAuthenticated ? (
              <Link
                to="/dashboard"
                className="px-4 py-2 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-sm font-medium"
              >
                Open Dashboard
              </Link>
            ) : (
              <>
                <Link
                  to="/login"
                  className="px-4 py-2 rounded-xl text-sm font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  Sign In
                </Link>
                <Link
                  to="/register"
                  className="px-4 py-2 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-sm font-medium"
                >
                  Get Started
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      <main>
        <section className="max-w-7xl mx-auto px-4 sm:px-6 py-20 text-center">
          <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-semibold bg-brand-50 text-brand-700 dark:bg-brand-500/15 dark:text-brand-300 border border-brand-200 dark:border-brand-500/20">
            MERN + Python FastAPI Transformer NLP
          </span>
          <h1 className="mt-6 text-4xl sm:text-5xl font-extrabold tracking-tight max-w-3xl mx-auto">
            Real-Time Social Media Sentiment Intelligence
          </h1>
          <p className="mt-5 text-lg text-slate-600 dark:text-slate-400 max-w-2xl mx-auto">
            Collect public social conversations and customer reviews, run aspect-based sentiment and emotion analysis, detect emerging trends, and act on live negative-spike alerts.
          </p>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-4">
            <Link
              to={isAuthenticated ? '/dashboard' : '/register'}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-brand-600 hover:bg-brand-700 text-white font-semibold shadow-sm"
            >
              <span>{isAuthenticated ? 'Go to Dashboard' : 'Create Free Workspace'}</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
            <Link
              to="/login"
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 font-semibold"
            >
              Sign In to Existing Account
            </Link>
          </div>
        </section>

        <section className="max-w-7xl mx-auto px-4 sm:px-6 pb-24">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {features.map((f) => {
              const Icon = f.icon;
              return (
                <div
                  key={f.title}
                  className="p-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm"
                >
                  <div className="w-10 h-10 rounded-xl bg-brand-50 dark:bg-brand-500/15 text-brand-600 dark:text-brand-400 flex items-center justify-center mb-4">
                    <Icon className="w-5 h-5" />
                  </div>
                  <h3 className="text-base font-semibold text-slate-900 dark:text-white">{f.title}</h3>
                  <p className="mt-2 text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                    {f.desc}
                  </p>
                </div>
              );
            })}
          </div>
        </section>
      </main>
    </div>
  );
}
