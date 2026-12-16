const request = require('supertest');
const { MongoMemoryServer } = require('mongodb-memory-server');
const createApp = require('../src/app');
const { connectDB, disconnectDB } = require('../src/config/db');
const User = require('../src/models/User');

let mongoServer;
let app;

beforeAll(async () => {
  mongoServer = await MongoMemoryServer.create();
  await connectDB(mongoServer.getUri());
  await User.syncIndexes();
  app = createApp();
});

afterAll(async () => {
  await disconnectDB();
  if (mongoServer) await mongoServer.stop();
});

describe('Authentication & User Profile API', () => {
  let token;

  it('registers a new user and forces default user role', async () => {
    const res = await request(app).post('/api/auth/register').send({
      name: 'Akshat Tester',
      email: 'akshat@example.com',
      password: 'SecurePass123!',
      organization: 'PulseLabs',
      role: 'admin', // Should be ignored on public registration
    });

    expect(res.statusCode).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.token).toBeTruthy();
    expect(res.body.data.user.role).toBe('user');
    expect(res.body.data.user.password).toBeUndefined();
    token = res.body.data.token;
  });

  it('rejects duplicate email registration', async () => {
    const res = await request(app).post('/api/auth/register').send({
      name: 'Akshat Duplicate',
      email: 'akshat@example.com',
      password: 'SecurePass123!',
    });

    expect(res.statusCode).toBe(409);
    expect(res.body.success).toBe(false);
  });

  it('blocks protected /api/auth/me without a token', async () => {
    const res = await request(app).get('/api/auth/me');
    expect(res.statusCode).toBe(401);
  });

  it('returns current user on GET /api/auth/me with valid JWT', async () => {
    const res = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${token}`);

    expect(res.statusCode).toBe(200);
    expect(res.body.data.user.email).toBe('akshat@example.com');
  });

  it('logs in with valid credentials and rejects wrong password', async () => {
    const badRes = await request(app).post('/api/auth/login').send({
      email: 'akshat@example.com',
      password: 'WrongPassword!',
    });
    expect(badRes.statusCode).toBe(401);

    const okRes = await request(app).post('/api/auth/login').send({
      email: 'akshat@example.com',
      password: 'SecurePass123!',
    });
    expect(okRes.statusCode).toBe(200);
    expect(okRes.body.data.token).toBeTruthy();
  });

  it('updates profile and changes password securely', async () => {
    const profileRes = await request(app)
      .put('/api/auth/profile')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'Akshat Updated', bio: 'NLP Architect' });

    expect(profileRes.statusCode).toBe(200);
    expect(profileRes.body.data.user.name).toBe('Akshat Updated');
    expect(profileRes.body.data.user.bio).toBe('NLP Architect');

    const pwRes = await request(app)
      .put('/api/auth/password')
      .set('Authorization', `Bearer ${token}`)
      .send({ currentPassword: 'SecurePass123!', newPassword: 'NewSecurePass456!' });

    expect(pwRes.statusCode).toBe(200);

    const loginNew = await request(app).post('/api/auth/login').send({
      email: 'akshat@example.com',
      password: 'NewSecurePass456!',
    });
    expect(loginNew.statusCode).toBe(200);
  });

  it('logs out cleanly on POST /api/auth/logout', async () => {
    const res = await request(app)
      .post('/api/auth/logout')
      .set('Authorization', `Bearer ${token}`);

    expect(res.statusCode).toBe(200);
    expect(res.body.success).toBe(true);
  });
});
