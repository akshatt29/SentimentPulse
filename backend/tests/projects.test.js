const request = require('supertest');
const { MongoMemoryServer } = require('mongodb-memory-server');
const createApp = require('../src/app');
const { connectDB, disconnectDB } = require('../src/config/db');
const { User, Project, Post, Sentiment } = require('../src/models');

let mongoServer;
let app;

beforeAll(async () => {
  mongoServer = await MongoMemoryServer.create();
  await connectDB(mongoServer.getUri());
  await Promise.all([User.syncIndexes(), Project.syncIndexes()]);
  app = createApp();
});

afterAll(async () => {
  await disconnectDB();
  if (mongoServer) await mongoServer.stop();
});

describe('Project Management API', () => {
  let tokenA;
  let tokenB;
  let projectId;

  beforeAll(async () => {
    const resA = await request(app).post('/api/auth/register').send({
      name: 'Owner A',
      email: 'ownera@example.com',
      password: 'Password123!',
    });
    tokenA = resA.body.data.token;

    const resB = await request(app).post('/api/auth/register').send({
      name: 'User B',
      email: 'userb@example.com',
      password: 'Password123!',
    });
    tokenB = resB.body.data.token;
  });

  it('creates a project with normalized hashtags and history entry', async () => {
    const res = await request(app)
      .post('/api/projects')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        name: 'iPhone 17 Customer Sentiment Analysis',
        description: 'Tracking launch sentiment across social channels',
        keywords: ['iPhone 17', 'camera', 'battery'],
        hashtags: ['iPhone17', '#AppleEvent'],
        brands: ['Apple'],
        products: ['iPhone 17'],
        sources: ['x', 'youtube', 'csv', 'demo'],
        collectionIntervalMinutes: 10,
      });

    expect(res.statusCode).toBe(201);
    expect(res.body.data.project.name).toBe('iPhone 17 Customer Sentiment Analysis');
    expect(res.body.data.project.hashtags).toEqual(['#iPhone17', '#AppleEvent']);
    expect(res.body.data.project.history).toHaveLength(1);
    expect(res.body.data.project.history[0].action).toBe('created');
    projectId = res.body.data.project._id;
  });

  it('lists only the authenticated user projects with search & pagination', async () => {
    const resA = await request(app)
      .get('/api/projects?search=iPhone')
      .set('Authorization', `Bearer ${tokenA}`);

    expect(resA.statusCode).toBe(200);
    expect(resA.body.data.projects).toHaveLength(1);
    expect(resA.body.data.projects[0].stats.totalPosts).toBe(0);

    const resB = await request(app)
      .get('/api/projects')
      .set('Authorization', `Bearer ${tokenB}`);

    expect(resB.statusCode).toBe(200);
    expect(resB.body.data.projects).toHaveLength(0);
  });

  it('enforces ownership checks for GET, PUT, and DELETE', async () => {
    const getB = await request(app)
      .get(`/api/projects/${projectId}`)
      .set('Authorization', `Bearer ${tokenB}`);
    expect(getB.statusCode).toBe(403);

    const putB = await request(app)
      .put(`/api/projects/${projectId}`)
      .set('Authorization', `Bearer ${tokenB}`)
      .send({ name: 'Hijacked' });
    expect(putB.statusCode).toBe(403);

    const delB = await request(app)
      .delete(`/api/projects/${projectId}`)
      .set('Authorization', `Bearer ${tokenB}`);
    expect(delB.statusCode).toBe(403);
  });

  it('updates project settings and appends project history', async () => {
    const res = await request(app)
      .put(`/api/projects/${projectId}`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        status: 'paused',
        collectionIntervalMinutes: 30,
        alertConfig: { negativeThresholdPercent: 35 },
      });

    expect(res.statusCode).toBe(200);
    expect(res.body.data.project.status).toBe('paused');
    expect(res.body.data.project.collectionIntervalMinutes).toBe(30);
    expect(res.body.data.project.alertConfig.negativeThresholdPercent).toBe(35);
    expect(res.body.data.project.history.length).toBeGreaterThanOrEqual(2);
  });

  it('cascade-deletes project and associated posts and sentiments', async () => {
    const owner = await User.findOne({ email: 'ownera@example.com' });
    const post = await Post.create({
      project: projectId,
      owner: owner._id,
      source: 'manual',
      contentHash: 'cascade_test_hash',
      text: 'Test post for cascade deletion',
    });
    await Sentiment.create({
      post: post._id,
      project: projectId,
      owner: owner._id,
      source: 'manual',
      publishedAt: new Date(),
      sentiment: 'Neutral',
      confidence: 0.78,
    });

    const delRes = await request(app)
      .delete(`/api/projects/${projectId}`)
      .set('Authorization', `Bearer ${tokenA}`);

    expect(delRes.statusCode).toBe(200);
    expect(await Project.findById(projectId)).toBeNull();
    expect(await Post.countDocuments({ project: projectId })).toBe(0);
    expect(await Sentiment.countDocuments({ project: projectId })).toBe(0);
  });
});
