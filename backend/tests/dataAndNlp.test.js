const request = require('supertest');
const { MongoMemoryServer } = require('mongodb-memory-server');
const createApp = require('../src/app');
const { connectDB, disconnectDB } = require('../src/config/db');
const { User, Project, Post, Sentiment } = require('../src/models');
const nlpClient = require('../src/services/nlpClient');

jest.mock('../src/services/nlpClient', () => ({
  analyzeSingle: jest.fn(async ({ text }) => ({
    original_text: text,
    cleaned_text: text,
    tokens: text.toLowerCase().split(/\s+/),
    language: 'en',
    sentiment: text.toLowerCase().includes('disappointing') ? 'Mixed' : 'Positive',
    confidence: 0.91,
    scores: { positive: 0.62, negative: 0.29, neutral: 0.09 },
    dominant_emotion: 'joy',
    emotions: { joy: 0.72, anger: 0.05, sadness: 0.03, fear: 0.01, surprise: 0.17, disgust: 0.02 },
    keywords: ['camera', 'battery'],
    phrases: ['battery backup'],
    hashtags: ['#iPhone17'],
    aspects: [{ aspect: 'Camera', sentiment: 'Positive', confidence: 0.92, snippet: text }],
    spam: { is_spam: false, score: 0.0, reasons: [] },
    model_version: 'cardiffnlp/twitter-roberta-base-sentiment-latest',
    processing_time_ms: 14.2,
  })),
  analyzeBatch: jest.fn(async (items) =>
    items.map((item) => {
      const lower = item.text.toLowerCase();
      const isNegative = lower.includes('terrible') || lower.includes('overheating') || lower.includes('disappointed');
      const isMixed = lower.includes('but') && lower.includes('disappointing');
      return {
        id: item.id,
        original_text: item.text,
        cleaned_text: item.text,
        tokens: lower.split(/\s+/),
        language: 'en',
        sentiment: isMixed ? 'Mixed' : isNegative ? 'Negative' : 'Positive',
        confidence: 0.89,
        scores: isNegative
          ? { positive: 0.05, negative: 0.89, neutral: 0.06 }
          : { positive: 0.89, negative: 0.05, neutral: 0.06 },
        dominant_emotion: isNegative ? 'anger' : 'joy',
        emotions: {
          joy: isNegative ? 0.02 : 0.78,
          anger: isNegative ? 0.74 : 0.02,
          sadness: 0.05,
          fear: 0.01,
          surprise: 0.05,
          disgust: 0.03,
        },
        keywords: ['iphone', 'camera'],
        phrases: ['camera quality'],
        hashtags: ['#iPhone17'],
        aspects: [],
        spam: { is_spam: lower.includes('buy now'), score: lower.includes('buy now') ? 0.8 : 0.0, reasons: [] },
        model_version: 'cardiffnlp/twitter-roberta-base-sentiment-latest',
        processing_time_ms: 11.4,
      };
    })
  ),
  checkNlpHealth: jest.fn(async () => ({ ok: true })),
}));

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
  ]);
  app = createApp();
});

afterAll(async () => {
  await disconnectDB();
  if (mongoServer) await mongoServer.stop();
});

describe('Data Acquisition, CSV Upload, NLP Integration & Posts API', () => {
  let token;
  let otherToken;
  let projectId;

  beforeAll(async () => {
    const u1 = await request(app).post('/api/auth/register').send({
      name: 'Data Tester',
      email: 'datatester@example.com',
      password: 'Password123!',
    });
    token = u1.body.data.token;

    const u2 = await request(app).post('/api/auth/register').send({
      name: 'Other User',
      email: 'otherdata@example.com',
      password: 'Password123!',
    });
    otherToken = u2.body.data.token;

    const projRes = await request(app)
      .post('/api/projects')
      .set('Authorization', `Bearer ${token}`)
      .send({
        name: 'iPhone 17 Data Suite',
        keywords: ['iPhone 17', 'camera'],
        brands: ['Apple', 'Samsung'],
        products: ['iPhone 17'],
        sources: ['csv', 'manual', 'demo'],
      });
    projectId = projRes.body.data.project._id;
  });

  it('lists available preloaded demonstration datasets', async () => {
    const res = await request(app)
      .get('/api/data/datasets')
      .set('Authorization', `Bearer ${token}`);

    expect(res.statusCode).toBe(200);
    expect(res.body.data.datasets.length).toBeGreaterThanOrEqual(1);
    expect(res.body.data.datasets[0].id).toBe('iphone17_sentiment_sample');
  });

  it('uploads CSV, validates rows, deduplicates duplicates, and stores NLP sentiments', async () => {
    const csvContent = [
      'source,brand,product,authorHandle,text',
      'x,Apple,iPhone 17,@u1,"The camera is excellent, but battery backup is disappointing."',
      'youtube,Apple,iPhone 17,@u2,"Terrible overheating during 4K recording"',
      'x,Apple,iPhone 17,@u1,"The camera is excellent, but battery backup is disappointing."', // duplicate
      'csv,Apple,iPhone 17,@u3,""', // invalid missing text
    ].join('\n');

    const res = await request(app)
      .post('/api/data/upload-csv')
      .set('Authorization', `Bearer ${token}`)
      .field('projectId', projectId)
      .attach('file', Buffer.from(csvContent, 'utf8'), 'reviews.csv');

    expect(res.statusCode).toBe(201);
    expect(res.body.data.insertedCount).toBe(2);
    expect(res.body.data.duplicateCount).toBe(1);
    expect(res.body.data.validationWarnings).toHaveLength(1);
    expect(res.body.data.analysis.analyzedCount).toBe(2);
    expect(nlpClient.analyzeBatch).toHaveBeenCalled();
  });

  it('ingests manual entries and demo dataset while tracking unconfigured API errors cleanly', async () => {
    const manualRes = await request(app)
      .post('/api/data/manual')
      .set('Authorization', `Bearer ${token}`)
      .send({
        projectId,
        entries: [
          { text: 'Amazing display brightness on iPhone 17!', brand: 'Apple', product: 'iPhone 17' },
        ],
      });
    expect(manualRes.statusCode).toBe(201);
    expect(manualRes.body.data.insertedCount).toBe(1);

    const collectRes = await request(app)
      .post('/api/data/collect')
      .set('Authorization', `Bearer ${token}`)
      .send({
        projectId,
        sources: ['demo', 'x'], // demo succeeds; x records missing credential error gracefully
        limit: 5,
      });

    expect(collectRes.statusCode).toBe(200);
    expect(collectRes.body.data.insertedCount).toBeGreaterThanOrEqual(4);
    expect(collectRes.body.data.errors).toHaveLength(1);
    expect(collectRes.body.data.errors[0].source).toBe('x');
  });

  it('returns paginated posts joined with sentiment and enforces project ownership', async () => {
    const forbidden = await request(app)
      .get(`/api/posts/${projectId}`)
      .set('Authorization', `Bearer ${otherToken}`);
    expect(forbidden.statusCode).toBe(403);

    const res = await request(app)
      .get(`/api/posts/${projectId}?sentiment=Negative&limit=5`)
      .set('Authorization', `Bearer ${token}`);

    expect(res.statusCode).toBe(200);
    expect(res.body.data.posts.length).toBeGreaterThanOrEqual(1);
    expect(res.body.data.posts[0].sentiment.sentiment).toBe('Negative');
  });

  it('supports ad-hoc sentiment analysis via POST /api/sentiment/analyze', async () => {
    const res = await request(app)
      .post('/api/sentiment/analyze')
      .set('Authorization', `Bearer ${token}`)
      .send({
        text: 'The camera is excellent, but battery backup is disappointing. #iPhone17',
      });

    expect(res.statusCode).toBe(200);
    expect(res.body.data.analysis.sentiment).toBe('Mixed');
    expect(res.body.data.analysis.aspects[0].aspect).toBe('Camera');
  });
});
