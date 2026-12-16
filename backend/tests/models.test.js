const { MongoMemoryServer } = require('mongodb-memory-server');
const { connectDB, disconnectDB } = require('../src/config/db');
const { User, Project, Post, Sentiment, Alert, Report } = require('../src/models');

let mongoServer;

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
});

afterAll(async () => {
  await disconnectDB();
  if (mongoServer) await mongoServer.stop();
});

describe('Mongoose Models & Indexes', () => {
  it('hashes user passwords and omits password in JSON output', async () => {
    const user = await User.create({
      name: 'Ada Lovelace',
      email: 'ada@sentimentpulse.io',
      password: 'Password123!',
    });

    expect(user.password).not.toBe('Password123!');
    expect(await user.comparePassword('Password123!')).toBe(true);
    expect(user.toJSON().password).toBeUndefined();
  });

  it('normalizes project hashtags and prevents duplicate posts per project', async () => {
    const user = await User.findOne({ email: 'ada@sentimentpulse.io' });
    const project = await Project.create({
      owner: user._id,
      name: 'iPhone 17 Customer Sentiment Analysis',
      keywords: ['iPhone 17', 'camera', 'battery'],
      hashtags: ['iPhone17', '#Apple'],
      brands: ['Apple'],
      products: ['iPhone 17'],
    });

    expect(project.hashtags).toEqual(['#iPhone17', '#Apple']);

    const post = await Post.create({
      project: project._id,
      owner: user._id,
      source: 'csv',
      contentHash: 'hash_abc_123',
      text: 'The camera is excellent, but battery backup is disappointing.',
      brand: 'Apple',
      product: 'iPhone 17',
    });

    await expect(
      Post.create({
        project: project._id,
        owner: user._id,
        source: 'csv',
        contentHash: 'hash_abc_123',
        text: 'Duplicate post',
      })
    ).rejects.toThrow();

    const sentiment = await Sentiment.create({
      post: post._id,
      project: project._id,
      owner: user._id,
      source: 'csv',
      brand: 'Apple',
      product: 'iPhone 17',
      publishedAt: post.publishedAt,
      sentiment: 'Mixed',
      confidence: 0.84,
      scores: { positive: 0.45, negative: 0.43, neutral: 0.12 },
      aspects: [
        { aspect: 'camera', sentiment: 'Positive', confidence: 0.91 },
        { aspect: 'battery', sentiment: 'Negative', confidence: 0.88 },
      ],
    });

    const alert = await Alert.create({
      user: user._id,
      project: project._id,
      type: 'negative_spike',
      severity: 'warning',
      title: 'Negative sentiment spike',
      message: 'Negative feedback exceeded 40% threshold.',
    });

    const report = await Report.create({
      user: user._id,
      project: project._id,
      title: 'Weekly Summary',
      format: 'pdf',
      fileName: 'weekly-summary.pdf',
      filePath: 'reports/weekly-summary.pdf',
    });

    expect(sentiment.aspects).toHaveLength(2);
    expect(alert.isRead).toBe(false);
    expect(report.format).toBe('pdf');
  });
});
