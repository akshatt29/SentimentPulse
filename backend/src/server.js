const http = require('http');
const { Server } = require('socket.io');
const env = require('./config/env');
const logger = require('./config/logger');
const { connectDB, disconnectDB } = require('./config/db');
const createApp = require('./app');
const { setupSocketIO } = require('./sockets/socketHandler');
const { initQueue, closeQueue } = require('./services/queue/analysisQueue');

const startServer = async () => {
  await connectDB();

  const app = createApp();
  const server = http.createServer(app);

  const io = new Server(server, {
    cors: {
      origin: env.clientUrl,
      methods: ['GET', 'POST'],
      credentials: true,
    },
  });

  app.set('io', io);
  setupSocketIO(io);
  initQueue(io);

  server.listen(env.port, () => {
    logger.info(`SentimentPulse backend listening on http://localhost:${env.port}`);
  });

  const shutdown = async () => {
    logger.info('Shutting down gracefully...');
    await closeQueue();
    server.close(async () => {
      await disconnectDB();
      process.exit(0);
    });
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
};

if (require.main === module) {
  startServer().catch((err) => {
    logger.error(`Failed to start server: ${err.message}`);
    process.exit(1);
  });
}

module.exports = { startServer };
