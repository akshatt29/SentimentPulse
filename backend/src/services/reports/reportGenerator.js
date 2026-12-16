const fs = require('fs');
const path = require('path');
const PDFDocument = require('pdfkit');
const Sentiment = require('../../models/Sentiment');
const Report = require('../../models/Report');
const { buildMatchStage, getProjectAnalytics, getProjectKeywords } = require('../analyticsService');
const { createAlert } = require('../alertEngine');

const REPORTS_DIR = path.resolve(__dirname, '../../../reports');

const ensureReportsDir = () => {
  if (!fs.existsSync(REPORTS_DIR)) {
    fs.mkdirSync(REPORTS_DIR, { recursive: true });
  }
};

const csvEscape = (value) => {
  const str = String(value ?? '');
  if (str.includes('"') || str.includes(',') || str.includes('\n') || str.includes('\r')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
};

const writeCsvFile = (filePath, rows) => {
  const header = [
    'PublishedAt',
    'Source',
    'Brand',
    'Product',
    'Sentiment',
    'Confidence',
    'DominantEmotion',
    'Language',
    'Keywords',
    'Aspects',
    'IsSpam',
    'Text',
  ];

  const lines = [header.join(',')];
  for (const row of rows) {
    const aspectsStr = (row.aspects || [])
      .map((a) => `${a.aspect}:${a.sentiment}`)
      .join(' | ');
    lines.push(
      [
        row.publishedAt ? new Date(row.publishedAt).toISOString() : '',
        row.source,
        row.brand,
        row.product,
        row.sentiment,
        row.confidence,
        row.dominantEmotion,
        row.language,
        (row.keywords || []).join('; '),
        aspectsStr,
        row.spam?.isSpam ? 'true' : 'false',
        row.cleanedText || '',
      ]
        .map(csvEscape)
        .join(',')
    );
  }

  fs.writeFileSync(filePath, lines.join('\n'), 'utf8');
};

const writePdfFile = (filePath, { project, title, analytics, keywordsData, rows, filters }) =>
  new Promise((resolve, reject) => {
    const doc = new PDFDocument({ margin: 48, size: 'A4' });
    const stream = fs.createWriteStream(filePath);

    stream.on('finish', resolve);
    stream.on('error', reject);
    doc.pipe(stream);

    // Header
    doc.fontSize(20).fillColor('#312e81').text('SentimentPulse Analytics Report', { align: 'left' });
    doc.moveDown(0.3);
    doc.fontSize(14).fillColor('#111827').text(title);
    doc.fontSize(10).fillColor('#4b5563').text(`Project: ${project.name}`);
    doc.text(`Generated: ${new Date().toISOString()}`);

    const filterParts = [];
    if (filters.startDate) filterParts.push(`From: ${new Date(filters.startDate).toISOString().slice(0, 10)}`);
    if (filters.endDate) filterParts.push(`To: ${new Date(filters.endDate).toISOString().slice(0, 10)}`);
    if (filters.sources?.length) filterParts.push(`Sources: ${filters.sources.join(', ')}`);
    if (filters.brands?.length) filterParts.push(`Brands: ${filters.brands.join(', ')}`);
    if (filters.sentiment) filterParts.push(`Sentiment: ${filters.sentiment}`);
    if (filterParts.length) {
      doc.text(`Filters: ${filterParts.join(' | ')}`);
    }

    doc.moveDown(1);
    doc.fontSize(13).fillColor('#1e1b4b').text('1. Executive Summary (KPIs)');
    doc.moveDown(0.3);
    const k = analytics.kpis;
    doc.fontSize(10).fillColor('#111827');
    doc.text(`Total Analyzed Posts: ${k.totalPosts}`);
    doc.text(`Positive: ${k.positiveCount} (${k.positivePercentage}%)`);
    doc.text(`Negative: ${k.negativeCount} (${k.negativePercentage}%)`);
    doc.text(`Neutral: ${k.neutralCount} (${k.neutralPercentage}%)`);
    doc.text(`Mixed: ${k.mixedCount} (${k.mixedPercentage}%)`);
    doc.text(`Average Confidence: ${(k.avgConfidence * 100).toFixed(1)}%`);

    doc.moveDown(0.8);
    doc.fontSize(13).fillColor('#1e1b4b').text('2. Top Keywords & Hashtags');
    doc.moveDown(0.3);
    doc.fontSize(10).fillColor('#111827');
    const kwList = (keywordsData.keywords || []).slice(0, 10).map((item) => `${item.keyword} (${item.count})`);
    doc.text(kwList.length ? kwList.join(', ') : 'No keywords recorded yet.');
    const tagList = (keywordsData.hashtags || []).slice(0, 8).map((h) => `${h.hashtag} (${h.count})`);
    if (tagList.length) {
      doc.text(`Hashtags: ${tagList.join(', ')}`);
    }

    if (analytics.brandComparison?.length) {
      doc.moveDown(0.8);
      doc.fontSize(13).fillColor('#1e1b4b').text('3. Brand Comparison');
      doc.moveDown(0.3);
      doc.fontSize(10).fillColor('#111827');
      for (const b of analytics.brandComparison) {
        doc.text(
          `• ${b.brand}: Total ${b.total} | Positive ${b.positivePct}% | Negative ${b.negativePct}% | Avg Confidence ${(b.avgConfidence * 100).toFixed(1)}%`
        );
      }
    }

    if (analytics.aspectBreakdown?.length) {
      doc.moveDown(0.8);
      doc.fontSize(13).fillColor('#1e1b4b').text('4. Aspect-Based Sentiment Breakdown');
      doc.moveDown(0.3);
      doc.fontSize(10).fillColor('#111827');
      for (const a of analytics.aspectBreakdown.slice(0, 10)) {
        doc.text(`• ${a.aspect}: +${a.Positive} / -${a.Negative} / ~${a.Neutral} (Total ${a.total})`);
      }
    }

    if (rows.length) {
      doc.moveDown(0.8);
      doc.fontSize(13).fillColor('#1e1b4b').text('5. Sample Analyzed Records');
      doc.moveDown(0.3);
      doc.fontSize(9).fillColor('#374151');
      for (const row of rows.slice(0, 12)) {
        const snippet = (row.cleanedText || '').slice(0, 140);
        doc.text(`[${row.sentiment} | ${row.source}${row.brand ? ` | ${row.brand}` : ''}] ${snippet}`);
        doc.moveDown(0.2);
      }
    }

    doc.end();
  });

const generateProjectReport = async ({
  project,
  user,
  format = 'pdf',
  title,
  filters = {},
  io = null,
}) => {
  ensureReportsDir();

  const queryParams = {
    startDate: filters.startDate,
    endDate: filters.endDate,
    source: Array.isArray(filters.sources) ? filters.sources.join(',') : filters.sources,
    brand: Array.isArray(filters.brands) ? filters.brands.join(',') : filters.brands,
    sentiment: filters.sentiment,
  };

  const match = buildMatchStage(project._id, queryParams);
  const [analytics, keywordsData, rows] = await Promise.all([
    getProjectAnalytics(project._id, queryParams),
    getProjectKeywords(project._id, queryParams),
    Sentiment.find(match).sort({ publishedAt: -1 }).limit(2000).lean(),
  ]);

  const safeSlug = project.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'project';
  const fileName = `${safeSlug}-${Date.now()}.${format}`;
  const filePath = path.join(REPORTS_DIR, fileName);
  const reportTitle = title || `${project.name} (${format.toUpperCase()} Report)`;

  if (format === 'csv') {
    writeCsvFile(filePath, rows);
  } else {
    await writePdfFile(filePath, {
      project,
      title: reportTitle,
      analytics,
      keywordsData,
      rows,
      filters,
    });
  }

  const stats = fs.statSync(filePath);
  const report = await Report.create({
    user: user._id,
    project: project._id,
    title: reportTitle,
    format,
    filters: {
      startDate: filters.startDate ? new Date(filters.startDate) : null,
      endDate: filters.endDate ? new Date(filters.endDate) : null,
      sources: Array.isArray(filters.sources) ? filters.sources : [],
      brands: Array.isArray(filters.brands) ? filters.brands : [],
      sentiment: filters.sentiment || '',
    },
    summary: {
      totalPosts: analytics.kpis.totalPosts,
      positivePct: analytics.kpis.positivePercentage,
      negativePct: analytics.kpis.negativePercentage,
      neutralPct: analytics.kpis.neutralPercentage,
      mixedPct: analytics.kpis.mixedPercentage,
      topKeywords: (keywordsData.keywords || []).slice(0, 8).map((k) => k.keyword),
    },
    fileName,
    filePath,
    fileSizeBytes: stats.size,
  });

  await createAlert({
    userId: user._id,
    projectId: project._id,
    type: 'report_ready',
    severity: 'info',
    title: `Report ready: ${reportTitle}`,
    message: `Your ${format.toUpperCase()} report (${analytics.kpis.totalPosts} records) is ready to download.`,
    metadata: { reportId: report._id, format },
    io,
  });

  return report;
};

module.exports = {
  generateProjectReport,
};
