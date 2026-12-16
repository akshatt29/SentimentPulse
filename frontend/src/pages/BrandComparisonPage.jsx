import { useEffect, useState } from 'react';
import { GitCompare } from 'lucide-react';
import { analyticsApi } from '../api/endpoints';
import { useProjects } from '../context/ProjectContext';
import { useToast } from '../context/ToastContext';
import { Card, EmptyState, LoadingSkeleton, PageHeader } from '../components/common/UiKit';
import { SentimentBarChart } from '../components/charts/SentimentCharts';
import { getApiErrorMessage } from '../utils/formatters';

export default function BrandComparisonPage() {
  const { selectedProjectId, selectedProject } = useProjects();
  const { showToast } = useToast();
  const [loading, setLoading] = useState(false);
  const [brands, setBrands] = useState([]);
  const [products, setProducts] = useState([]);

  useEffect(() => {
    if (!selectedProjectId) return;
    setLoading(true);
    analyticsApi
      .overview(selectedProjectId)
      .then((res) => {
        setBrands(res.data.data.brandComparison || []);
        setProducts(res.data.data.productComparison || []);
      })
      .catch((err) => showToast(getApiErrorMessage(err, 'Failed to load brand comparison.'), 'error'))
      .finally(() => setLoading(false));
  }, [selectedProjectId, showToast]);

  if (!selectedProjectId) {
    return (
      <EmptyState
        icon={GitCompare}
        title="No project selected"
        description="Select a project to compare brands and products side-by-side."
      />
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Brand & Product Comparison"
        subtitle={`Side-by-side sentiment performance for "${selectedProject?.name}"`}
      />

      {loading ? (
        <LoadingSkeleton rows={4} />
      ) : brands.length === 0 && products.length === 0 ? (
        <EmptyState
          icon={GitCompare}
          title="No brand or product labels found"
          description="Include brand/product columns in CSV uploads or load the sample iPhone 17 / Galaxy S26 / Pixel 10 dataset."
        />
      ) : (
        <>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <SentimentBarChart
              data={brands}
              xKey="brand"
              title="Brand Sentiment Comparison"
              subtitle="Positive, Negative, Neutral, and Mixed breakdown per brand"
              exportName="brand-sentiment-comparison"
            />
            <SentimentBarChart
              data={products}
              xKey="product"
              title="Product Sentiment Comparison"
              subtitle="Sentiment distribution by product model"
              exportName="product-sentiment-comparison"
            />
          </div>

          <Card className="p-5 overflow-x-auto">
            <h3 className="text-sm font-semibold mb-4">Brand Scorecard</h3>
            <table className="w-full text-sm text-left">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-xs uppercase text-slate-500">
                  <th className="py-2.5 pr-4">Brand</th>
                  <th className="py-2.5 pr-4">Total</th>
                  <th className="py-2.5 pr-4">Positive %</th>
                  <th className="py-2.5 pr-4">Negative %</th>
                  <th className="py-2.5 pr-4">Neutral</th>
                  <th className="py-2.5 pr-4">Mixed</th>
                  <th className="py-2.5">Avg Confidence</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {brands.map((b) => (
                  <tr key={b.brand}>
                    <td className="py-3 pr-4 font-semibold">{b.brand}</td>
                    <td className="py-3 pr-4">{b.total}</td>
                    <td className="py-3 pr-4 text-emerald-600 font-medium">{b.positivePct}%</td>
                    <td className="py-3 pr-4 text-rose-600 font-medium">{b.negativePct}%</td>
                    <td className="py-3 pr-4">{b.Neutral}</td>
                    <td className="py-3 pr-4">{b.Mixed}</td>
                    <td className="py-3">{(b.avgConfidence * 100).toFixed(1)}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
        </>
      )}
    </div>
  );
}
