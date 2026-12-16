const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const rateLimit = require('express-rate-limit');
const axios = require('axios');
const env = require('./config/env');
const { getDbStatus } = require('./config/db');
const authRoutes = require('./routes/authRoutes');
const projectRoutes = require('./routes/projectRoutes');
const dataRoutes = require('./routes/dataRoutes');
const postRoutes = require('./routes/postRoutes');
const sentimentRoutes = require('./routes/sentimentRoutes');
const analyticsRoutes = require('./routes/analyticsRoutes');
const alertRoutes = require('./routes/alertRoutes');
const reportRoutes = require('./routes/reportRoutes');
const adminRoutes = require('./routes/adminRoutes');
const errorHandler = require('./middleware/errorHandler');

const createApp = () => {
  const app = express();

  app.use(helmet());
  app.use(
    cors({
      origin: env.clientUrl,
      credentials: true,
    })
  );

  app.use(
    rateLimit({
      windowMs: env.rateLimitWindowMs,
      max: env.rateLimitMax,
      standardHeaders: true,
      legacyHeaders: false,
      message: { success: false, message: 'Too many requests, please try again later.' },
    })
  );

  if (env.nodeEnv !== 'test') {
    app.use(morgan('dev'));
  }

  app.use(express.json({ limit: '2mb' }));
  app.use(express.urlencoded({ extended: true, limit: '2mb' }));

  app.get('/api/health', async (req, res) => {
    const dbStatus = getDbStatus();
    let nlpStatus = 'unreachable';

    if (req.query.checkNlp === 'true') {
      try {
        const nlpRes = await axios.get(`${env.nlpServiceUrl}/health`, { timeout: 2500 });
        nlpStatus = nlpRes.data?.status === 'ok' ? 'healthy' : 'degraded';
      } catch {
        nlpStatus = 'unreachable';
      }
    }

    res.status(200).json({
      success: true,
      service: 'sentimentpulse-backend',
      environment: env.nodeEnv,
      database: dbStatus,
      nlpService: nlpStatus,
      timestamp: new Date().toISOString(),
    });
  });

  app.use('/api/auth', authRoutes);
  app.use('/api/projects', projectRoutes);
  app.use('/api/data', dataRoutes);
  app.use('/api/posts', postRoutes);
  app.use('/api/sentiment', sentimentRoutes);
  app.use('/api/analytics', analyticsRoutes);
  app.use('/api/alerts', alertRoutes);
  app.use('/api/reports', reportRoutes);
  app.use('/api/admin', adminRoutes);

  app.use((req, res) => {
    res.status(404).json({
      success: false,
      message: `Route not found: ${req.method} ${req.originalUrl}`,
    });
  });

  app.use(errorHandler);

  return app;
};

module.exports = createApp;
