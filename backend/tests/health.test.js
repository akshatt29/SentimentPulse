const request = require('supertest');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');
const createApp = require('../src/app');
const { connectDB, disconnectDB } = require('../src/config/db');

let mongoServer;
let app;

beforeAll(async () => {
  mongoServer = await MongoMemoryServer.create();
  await connectDB(mongoServer.getUri());
  app = createApp();
});

afterAll(async () => {
  await disconnectDB();
  if (mongoServer) {
    await mongoServer.stop();
  }
});

describe('Backend Health & MongoDB Connectivity', () => {
  it('returns healthy status and connected database state on GET /api/health', async () => {
    const res = await request(app).get('/api/health');
    expect(res.statusCode).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.service).toBe('sentimentpulse-backend');
    expect(res.body.database).toBe('connected');
    expect(mongoose.connection.readyState).toBe(1);
  });

  it('returns 404 JSON on unknown routes', async () => {
    const res = await request(app).get('/api/non-existent');
    expect(res.statusCode).toBe(404);
    expect(res.body.success).toBe(false);
  });
});
