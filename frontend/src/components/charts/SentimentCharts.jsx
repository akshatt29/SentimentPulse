import { useRef } from 'react';
import {
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Tooltip,
  Legend,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  BarChart,
  Bar,
} from 'recharts';
import { Download } from 'lucide-react';
import { Card } from '../common/UiKit';
import { downloadChartAsPng } from '../../utils/formatters';

const SENTIMENT_COLORS = {
  Positive: '#10b981',
  Negative: '#f43f5e',
  Neutral: '#64748b',
  Mixed: '#f59e0b',
};

const EMOTION_COLORS = ['#10b981', '#f43f5e', '#3b82f6', '#8b5cf6', '#f59e0b', '#ea580c', '#64748b'];

function ChartFrame({ title, subtitle, exportName, children }) {
  const containerRef = useRef(null);

  return (
    <Card className="p-5">
      <div className="flex items-start justify-between gap-2 mb-4">
        <div>
          <h3 className="text-sm font-semibold text-slate-900 dark:text-white">{title}</h3>
          {subtitle && (
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{subtitle}</p>
          )}
        </div>
        {exportName && (
          <button
            type="button"
            onClick={() => downloadChartAsPng(containerRef.current, `${exportName}.png`)}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700"
            title="Export chart as PNG"
          >
            <Download className="w-3.5 h-3.5" />
            PNG
          </button>
        )}
      </div>
      <div ref={containerRef} className="w-full h-72">
        {children}
      </div>
    </Card>
  );
}

export function SentimentDonutChart({ data = [], exportName = 'sentiment-distribution' }) {
  const nonZero = data.filter((d) => d.value > 0);
  return (
    <ChartFrame
      title="Sentiment Distribution"
      subtitle="Share of Positive, Negative, Neutral, and Mixed posts"
      exportName={exportName}
    >
      {nonZero.length === 0 ? (
        <div className="h-full flex items-center justify-center text-sm text-slate-400">
          No analyzed sentiment data yet
        </div>
      ) : (
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={nonZero}
              dataKey="value"
              nameKey="name"
              cx="50%"
              cy="50%"
              innerRadius={62}
              outerRadius={94}
              paddingAngle={3}
            >
              {nonZero.map((entry) => (
                <Cell key={entry.name} fill={SENTIMENT_COLORS[entry.name] || '#6366f1'} />
              ))}
            </Pie>
            <Tooltip />
            <Legend />
          </PieChart>
        </ResponsiveContainer>
      )}
    </ChartFrame>
  );
}

export function SentimentTrendChart({ trends = [], forecast = [], showForecast = false }) {
  const combined = showForecast && forecast.length
    ? [
        ...trends.map((t) => ({
          date: t.date,
          Positive: t.Positive,
          Negative: t.Negative,
          Neutral: t.Neutral,
          Mixed: t.Mixed,
          positivePct: t.positivePct,
          negativePct: t.negativePct,
        })),
        ...forecast.map((f) => ({
          date: `${f.date} (Est.)`,
          forecastPosPct: f.positivePct,
          forecastNegPct: f.negativePct,
        })),
      ]
    : trends;

  return (
    <ChartFrame
      title="Sentiment Trends Over Time"
      subtitle={showForecast && forecast.length ? 'Historical sentiment + linear trend forecast (%)' : 'Volume across time intervals'}
      exportName="sentiment-trends"
    >
      {combined.length === 0 ? (
        <div className="h-full flex items-center justify-center text-sm text-slate-400">
          Not enough timestamped data for trend visualization
        </div>
      ) : (
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={combined}>
            <CartesianGrid strokeDasharray="3 3" stroke="#cbd5e1" opacity={0.35} />
            <XAxis dataKey="date" tick={{ fontSize: 11 }} />
            <YAxis tick={{ fontSize: 11 }} />
            <Tooltip />
            <Legend />
            <Line type="monotone" dataKey={showForecast ? 'positivePct' : 'Positive'} name={showForecast ? 'Positive %' : 'Positive'} stroke="#10b981" strokeWidth={2} dot={{ r: 3 }} />
            <Line type="monotone" dataKey={showForecast ? 'negativePct' : 'Negative'} name={showForecast ? 'Negative %' : 'Negative'} stroke="#f43f5e" strokeWidth={2} dot={{ r: 3 }} />
            {!showForecast && (
              <>
                <Line type="monotone" dataKey="Neutral" stroke="#64748b" strokeWidth={1.8} dot={false} />
                <Line type="monotone" dataKey="Mixed" stroke="#f59e0b" strokeWidth={1.8} dot={false} />
              </>
            )}
            {showForecast && (
              <>
                <Line type="monotone" dataKey="forecastPosPct" name="Forecast Positive %" stroke="#10b981" strokeDasharray="5 5" strokeWidth={2} />
                <Line type="monotone" dataKey="forecastNegPct" name="Forecast Negative %" stroke="#f43f5e" strokeDasharray="5 5" strokeWidth={2} />
              </>
            )}
          </LineChart>
        </ResponsiveContainer>
      )}
    </ChartFrame>
  );
}

export function SentimentBarChart({
  data = [],
  xKey = 'source',
  title = 'Platform Sentiment Comparison',
  subtitle = 'Breakdown by source platform',
  exportName = 'platform-comparison',
}) {
  return (
    <ChartFrame title={title} subtitle={subtitle} exportName={exportName}>
      {data.length === 0 ? (
        <div className="h-full flex items-center justify-center text-sm text-slate-400">
          No comparison data available
        </div>
      ) : (
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data}>
            <CartesianGrid strokeDasharray="3 3" stroke="#cbd5e1" opacity={0.35} />
            <XAxis dataKey={xKey} tick={{ fontSize: 11 }} />
            <YAxis tick={{ fontSize: 11 }} />
            <Tooltip />
            <Legend />
            <Bar dataKey="Positive" fill="#10b981" radius={[4, 4, 0, 0]} />
            <Bar dataKey="Negative" fill="#f43f5e" radius={[4, 4, 0, 0]} />
            <Bar dataKey="Neutral" fill="#64748b" radius={[4, 4, 0, 0]} />
            <Bar dataKey="Mixed" fill="#f59e0b" radius={[4, 4, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      )}
    </ChartFrame>
  );
}

export function EmotionDistributionChart({ data = [] }) {
  return (
    <ChartFrame
      title="Emotion Distribution"
      subtitle="Detected dominant emotions (Joy, Anger, Sadness, Fear, Surprise, Disgust)"
      exportName="emotion-distribution"
    >
      {data.length === 0 ? (
        <div className="h-full flex items-center justify-center text-sm text-slate-400">
          No emotion metrics recorded yet
        </div>
      ) : (
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data}>
            <CartesianGrid strokeDasharray="3 3" stroke="#cbd5e1" opacity={0.35} />
            <XAxis dataKey="emotion" tick={{ fontSize: 11 }} />
            <YAxis tick={{ fontSize: 11 }} />
            <Tooltip />
            <Bar dataKey="count" name="Posts" radius={[6, 6, 0, 0]}>
              {data.map((_, idx) => (
                <Cell key={idx} fill={EMOTION_COLORS[idx % EMOTION_COLORS.length]} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      )}
    </ChartFrame>
  );
}

export function KeywordBarChart({ data = [] }) {
  const top = data.slice(0, 10);
  return (
    <ChartFrame
      title="Top Keywords Frequency"
      subtitle="Most frequently extracted keywords across analyzed content"
      exportName="top-keywords"
    >
      {top.length === 0 ? (
        <div className="h-full flex items-center justify-center text-sm text-slate-400">
          No keywords extracted yet
        </div>
      ) : (
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={top} layout="vertical" margin={{ left: 20 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#cbd5e1" opacity={0.35} />
            <XAxis type="number" tick={{ fontSize: 11 }} />
            <YAxis type="category" dataKey="keyword" width={90} tick={{ fontSize: 11 }} />
            <Tooltip />
            <Bar dataKey="count" name="Mentions" fill="#6366f1" radius={[0, 6, 6, 0]} />
          </BarChart>
        </ResponsiveContainer>
      )}
    </ChartFrame>
  );
}
