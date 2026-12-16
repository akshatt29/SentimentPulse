const request = require('supertest');
const { MongoMemoryServer } = require('mongodb-memory-server');
const createApp = require('../src/app');
const { connectDB, disconnectDB } = require('../src/config/db');
const { User, Project, Post, Sentiment, Alert, Report, SystemLog } = require('../src/models');
const { evaluateProjectAlerts } = require('../src/services/alertEngine');

let mongoServer;
let app;

beforeAll(async () => {
  mongoServer = await MongoMemoryServer.create();
  await connectDB(mongoServer.getUri());
  await Promise.all([
    User.syncIndexes(),
    Project.syncIndexes(),
    Post.syncIndexes(),
    Sentiment.syncIndexes(),
    Alert.syncIndexes(),
    Report.syncIndexes(),
  ]);
  app = createApp();
});

afterAll(async () => {
  await disconnectDB();
  if (mongoServer) await mongoServer.stop();
});

describe('Analytics, Alerts, Reports & Admin APIs', () => {
  let userToken;
  let adminToken;
  let userId;
  let project;

  beforeAll(async () => {
    const uRes = await request(app).post('/api/auth/register').send({
      name: 'Analyst User',
      email: 'analyst@example.com',
      password: 'Password123!',
    });
    userToken = uRes.body.data.token;
    userId = uRes.body.data.user._id;

    const adminUser = await User.create({
      name: 'System Admin',
      email: 'admin@example.com',
      password: 'AdminPassword123!',
      role: 'admin',
    });
    const loginAdmin = await request(app).post('/api/auth/login').send({
      email: adminUser.email,
      password: 'AdminPassword123!',
    });
    adminToken = loginAdmin.body.data.token;

    const pRes = await request(app)
      .post('/api/projects')
      .set('Authorization', `Bearer ${userToken}`)
      .send({
        name: 'Smartphone Comparison Study',
        keywords: ['camera', 'battery', 'display'],
        brands: ['Apple', 'Samsung'],
        products: ['iPhone 17', 'Galaxy S26'],
        alertConfig: {
          negativeThresholdPercent: 35,
          minPostsForAlert: 4,
          trendingKeywordMinCount: 3,
          enableRealTimeAlerts: true,
        },
      });
    project = pRes.body.data.project;

    const samples = [
      {
        source: 'x',
        brand: 'Apple',
        product: 'iPhone 17',
        sentiment: 'Positive',
        confidence: 0.92,
        emotion: 'joy',
        keywords: ['camera', 'nightmode'],
        hashtags: ['#iPhone17'],
        aspects: [{ aspect: 'Camera', sentiment: 'Positive', confidence: 0.92 }],
        date: '2026-12-01T10:00:00Z',
        text: 'iPhone 17 camera is amazing in low light.',
      },
      {
        source: 'youtube',
        brand: 'Apple',
        product: 'iPhone 17',
        sentiment: 'Negative',
        confidence: 0.88,
        emotion: 'anger',
        keywords: ['battery', 'overheating'],
        hashtags: ['#iPhone17'],
        aspects: [{ aspect: 'Battery', sentiment: 'Negative', confidence: 0.88 }],
        date: '2026-12-02T10:00:00Z',
        text: 'Battery drains fast and phone heats up.',
      },
      {
        source: 'x',
        brand: 'Apple',
        product: 'iPhone 17',
        sentiment: 'Negative',
        confidence: 0.85,
        emotion: 'sadness',
        keywords: ['battery', 'charging'],
        hashtags: ['#Apple'],
        aspects: [{ aspect: 'Battery', sentiment: 'Negative', confidence: 0.85 }],
        date: '2026-12-03T10:00:00Z',
        text: 'Slow charging and weak battery backup.',
      },
      {
        source: 'meta',
        brand: 'Samsung',
        product: 'Galaxy S26',
        sentiment: 'Positive',
        confidence: 0.90,
        emotion: 'joy',
        keywords: ['battery', 'display'],
        hashtags: ['#GalaxyS26'],
        aspects: [{ aspect: 'Display', sentiment: 'Positive', confidence: 0.90 }],
        date: '2026-12-04T10:00:00Z',
        text: 'Galaxy S26 display and battery are awesome.',
      },
      {
        source: 'csv',
        brand: 'Samsung',
        product: 'Galaxy S26',
        sentiment: 'Mixed',
        confidence: 0.81,
        emotion: 'surprise',
        keywords: ['camera', 'software'],
        hashtags: ['#GalaxyS26'],
        aspects: [
          { aspect: 'Camera', sentiment: 'Positive', confidence: 0.85 },
          { aspect: 'Software', sentiment: 'Negative', confidence: 0.78 },
        ],
        date: '2026-12-04T14:00:00Z',
        text: 'Camera is sharp but software feels sluggish.',
      },
    ];

    for (let i = 0; i < samples.length; i += 1) {
      const s = samples[i];
      const post = await Post.create({
        project: project._id,
        owner: userId,
        source: s.source,
        contentHash: `analytics_hash_${i}`,
        text: s.text,
        brand: s.brand,
        product: s.product,
        publishedAt: new Date(s.date),
        analysisStatus: 'completed',
      });
      await Sentiment.create({
        post: post._id,
        project: project._id,
        owner: userId,
        source: s.source,
        brand: s.brand,
        product: s.product,
        publishedAt: new Date(s.date),
        cleanedText: s.text,
        language: 'en',
        sentiment: s.sentiment,
        confidence: s.confidence,
        dominantEmotion: s.emotion,
        keywords: s.keywords,
        hashtags: s.hashtags,
        aspects: s.aspects,
      });
    }
  });

  it('computes accurate KPIs, brand, platform, aspect, and emotion analytics', async () => {
    const res = await request(app)
      .get(`/api/analytics/${project._id}`)
      .set('Authorization', `Bearer ${userToken}`);

    expect(res.statusCode).toBe(200);
    const { kpis, brandComparison, aspectBreakdown, platformComparison, emotionDistribution } = res.body.data;
    expect(kpis.totalPosts).toBe(5);
    expect(kpis.positiveCount).toBe(2);
    expect(kpis.negativeCount).toBe(2);
    expect(kpis.mixedCount).toBe(1);
    expect(kpis.positivePercentage).toBe(40);
    expect(kpis.negativePercentage).toBe(40);
    expect(brandComparison.length).toBe(2);
    expect(platformComparison.length).toBe(4);
    expect(aspectBreakdown.some((a) => a.aspect === 'Battery')).toBe(true);
    expect(emotionDistribution.length).toBeGreaterThanOrEqual(3);
  });

  it('supports trends with linear forecast and keyword frequencies', async () => {
    const trendsRes = await request(app)
      .get(`/api/analytics/trends/${project._id}`)
      .set('Authorization', `Bearer ${userToken}`);

    expect(trendsRes.statusCode).toBe(200);
    expect(trendsRes.body.data.trends).toHaveLength(4);
    expect(trendsRes.body.data.forecast).toHaveLength(3);
    expect(trendsRes.body.data.forecast[0].isForecast).toBe(true);

    const kwRes = await request(app)
      .get(`/api/analytics/keywords/${project._id}`)
      .set('Authorization', `Bearer ${userToken}`);

    expect(kwRes.statusCode).toBe(200);
    expect(kwRes.body.data.keywords[0].keyword).toBe('battery');
    expect(kwRes.body.data.keywords[0].count).toBe(3);
  });

  it('evaluates negative spike and trending keyword alerts and supports alert CRUD', async () => {
    const projDoc = await Project.findById(project._id);
    const created = await evaluateProjectAlerts(projDoc);
    expect(created.length).toBeGreaterThanOrEqual(2);

    const listRes = await request(app)
      .get('/api/alerts')
      .set('Authorization', `Bearer ${userToken}`);
    expect(listRes.statusCode).toBe(200);
    expect(listRes.body.data.unreadCount).toBeGreaterThanOrEqual(2);

    const alertId = listRes.body.data.alerts[0]._id;
    const readRes = await request(app)
      .patch(`/api/alerts/${alertId}/read`)
      .set('Authorization', `Bearer ${userToken}`);
    expect(readRes.statusCode).toBe(200);
    expect(readRes.body.data.alert.isRead).toBe(true);
  });

  it('generates, downloads, lists, and deletes CSV and PDF reports', async () => {
    const csvRes = await request(app)
      .post(`/api/reports/${project._id}`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ format: 'csv', title: 'CSV Export Test' });
    expect(csvRes.statusCode).toBe(201);
    const csvReportId = csvRes.body.data.report._id;

    const pdfRes = await request(app)
      .post(`/api/reports/${project._id}`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ format: 'pdf', title: 'PDF Executive Report' });
    expect(pdfRes.statusCode).toBe(201);
    const pdfReportId = pdfRes.body.data.report._id;

    const listRes = await request(app)
      .get(`/api/reports/${project._id}`)
      .set('Authorization', `Bearer ${userToken}`);
    expect(listRes.statusCode).toBe(200);
    expect(listRes.body.data.reports).toHaveLength(2);

    const dlCsv = await request(app)
      .get(`/api/reports/download/${csvReportId}`)
      .set('Authorization', `Bearer ${userToken}`);
    expect(dlCsv.statusCode).toBe(200);
    expect(dlCsv.text).toContain('PublishedAt,Source,Brand,Product,Sentiment');

    const dlPdf = await request(app)
      .get(`/api/reports/download/${pdfReportId}`)
      .set('Authorization', `Bearer ${userToken}`);
    expect(dlPdf.statusCode).toBe(200);
    expect(dlPdf.headers['content-type']).toContain('application/pdf');

    // Clean up report files on disk
    await request(app)
      .delete(`/api/reports/file/${csvReportId}`)
      .set('Authorization', `Bearer ${userToken}`);
    await request(app)
      .delete(`/api/reports/file/${pdfReportId}`)
      .set('Authorization', `Bearer ${userToken}`);
  });

  it('enforces admin RBAC and returns overview, users, projects, logs, and datasets', async () => {
    const forbidden = await request(app)
      .get('/api/admin/overview')
      .set('Authorization', `Bearer ${userToken}`);
    expect(forbidden.statusCode).toBe(403);

    await SystemLog.create({
      level: 'error',
      category: 'api',
      message: 'Test system log entry',
    });

    const overview = await request(app)
      .get('/api/admin/overview')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(overview.statusCode).toBe(200);
    expect(overview.body.data.totals.posts).toBe(5);
    expect(overview.body.data.totals.sentiments).toBe(5);

    const usersRes = await request(app)
      .get('/api/admin/users')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(usersRes.statusCode).toBe(200);
    expect(usersRes.body.data.users.length).toBeGreaterThanOrEqual(2);

    const logsRes = await request(app)
      .get('/api/admin/logs?level=error')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(logsRes.statusCode).toBe(200);
    expect(logsRes.body.data.logs.length).toBeGreaterThanOrEqual(1);

    const dsRes = await request(app)
      .get('/api/admin/datasets')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(dsRes.statusCode).toBe(200);
    expect(dsRes.body.data.datasets.length).toBeGreaterThanOrEqual(1);
  });
});
