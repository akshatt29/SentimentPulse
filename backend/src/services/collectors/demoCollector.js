const fs = require('fs');
const path = require('path');
const { parseCsvBuffer } = require('./csvCollector');

const DATASETS_DIR = path.resolve(__dirname, '../../../../datasets');

const AVAILABLE_DATASETS = [
  {
    id: 'iphone17_sentiment_sample',
    name: 'iPhone 17 & Flagship Smartphones Launch Reviews',
    description:
      'Realistic multi-platform customer sentiment dataset covering Apple iPhone 17, Samsung Galaxy S26, and Google Pixel 10 across X, YouTube, and Meta, including aspect-based reviews and multilingual entries.',
    fileName: 'iphone17_sentiment_sample.csv',
  },
];

const listDemoDatasets = () => AVAILABLE_DATASETS;

const collectFromDemoDataset = (project, { datasetId = 'iphone17_sentiment_sample', limit = 24 } = {}) => {
  const dataset = AVAILABLE_DATASETS.find((d) => d.id === datasetId) || AVAILABLE_DATASETS[0];
  const fullPath = path.join(DATASETS_DIR, dataset.fileName);

  if (!fs.existsSync(fullPath)) {
    throw new Error(`Demonstration dataset file not found: ${fullPath}`);
  }

  const content = fs.readFileSync(fullPath, 'utf8');
  const { records } = parseCsvBuffer(content, {
    defaultSource: 'demo',
    defaultBrand: project.brands?.[0] || '',
    defaultProduct: project.products?.[0] || '',
    isDemo: true,
  });

  return records.slice(0, Math.min(records.length, Number(limit) || 24)).map((rec) => ({
    ...rec,
    isDemo: true,
  }));
};

module.exports = {
  listDemoDatasets,
  collectFromDemoDataset,
};
