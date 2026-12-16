const { connectDB, disconnectDB } = require('../config/db');
const logger = require('../config/logger');
const { User, Project } = require('../models');

const runSeed = async () => {
  await connectDB();

  const adminEmail = process.env.SEED_ADMIN_EMAIL || 'admin@sentimentpulse.io';
  const adminPassword = process.env.SEED_ADMIN_PASSWORD || 'AdminPass123!';
  const userEmail = process.env.SEED_USER_EMAIL || 'analyst@sentimentpulse.io';
  const userPassword = process.env.SEED_USER_PASSWORD || 'AnalystPass123!';

  let admin = await User.findOne({ email: adminEmail });
  if (!admin) {
    admin = await User.create({
      name: 'SentimentPulse Admin',
      email: adminEmail,
      password: adminPassword,
      role: 'admin',
      organization: 'SentimentPulse HQ',
    });
    logger.info(`Created admin user: ${adminEmail}`);
  } else {
    logger.info(`Admin user already exists: ${adminEmail}`);
  }

  let analyst = await User.findOne({ email: userEmail });
  if (!analyst) {
    analyst = await User.create({
      name: 'Demo Analyst',
      email: userEmail,
      password: userPassword,
      role: 'user',
      organization: 'Product Intelligence',
    });
    logger.info(`Created analyst user: ${userEmail}`);
  } else {
    logger.info(`Analyst user already exists: ${userEmail}`);
  }

  const existingProject = await Project.findOne({
    owner: analyst._id,
    name: 'iPhone 17 Customer Sentiment Analysis',
  });

  if (!existingProject) {
    await Project.create({
      owner: analyst._id,
      name: 'iPhone 17 Customer Sentiment Analysis',
      description:
        'Tracking launch sentiment, aspect feedback (camera, battery, display), and competitor mentions across social platforms.',
      keywords: ['iPhone 17', 'camera', 'battery', 'display', 'overheating'],
      hashtags: ['#iPhone17', '#AppleEvent', '#GalaxyS26'],
      brands: ['Apple', 'Samsung', 'Google'],
      products: ['iPhone 17', 'Galaxy S26', 'Pixel 10'],
      sources: ['x', 'youtube', 'meta', 'csv', 'manual', 'demo'],
      collectionIntervalMinutes: 15,
      isDemoMode: true,
      alertConfig: {
        negativeThresholdPercent: 35,
        minPostsForAlert: 10,
        trendingKeywordMinCount: 3,
        enableRealTimeAlerts: true,
      },
      history: [
        {
          action: 'created',
          details: 'Seeded default demonstration project',
          actor: analyst._id,
          timestamp: new Date(),
        },
      ],
    });
    logger.info('Created sample project: iPhone 17 Customer Sentiment Analysis');
  }

  await disconnectDB();
};

runSeed()
  .then(() => {
    logger.info('Database seed complete.');
    process.exit(0);
  })
  .catch((err) => {
    logger.error(`Seed failed: ${err.message}`);
    process.exit(1);
  });
