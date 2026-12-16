const Project = require('../models/Project');
const logger = require('../config/logger');
const { verifyToken } = require('../utils/jwt');
const { collectFromDemoDataset } = require('../services/collectors/demoCollector');
const { ingestRecords } = require('../services/ingestionService');
const { getProjectAnalytics } = require('../services/analyticsService');
const { evaluateProjectAlerts } = require('../services/alertEngine');

const activeDemoStreams = new Map();

const stopDemoStream = (projectId) => {
  const key = String(projectId);
  const timer = activeDemoStreams.get(key);
  if (timer) {
    clearInterval(timer);
    activeDemoStreams.delete(key);
    return true;
  }
  return false;
};

const setupSocketIO = (io) => {
  io.use((socket, next) => {
    const token =
      socket.handshake.auth?.token ||
      (socket.handshake.headers?.authorization || '').replace(/^Bearer\s+/i, '').trim();

    if (!token) {
      return next(new Error('Authentication token required for WebSocket connection.'));
    }

    try {
      const decoded = verifyToken(token);
      socket.userId = decoded.sub;
      socket.userRole = decoded.role;
      return next();
    } catch {
      return next(new Error('Invalid or expired WebSocket token.'));
    }
  });

  io.on('connection', (socket) => {
    socket.join(`user:${socket.userId}`);
    logger.debug(`Authenticated socket ${socket.id} joined user:${socket.userId}`);

    socket.on('project:join', async ({ projectId }) => {
      try {
        if (!projectId) return;
        const project = await Project.findById(projectId).select('owner');
        if (!project) return;
        if (project.owner.toString() !== socket.userId && socket.userRole !== 'admin') {
          socket.emit('socket:error', { message: 'Access denied for this project room.' });
          return;
        }
        socket.join(`project:${projectId}`);
        socket.emit('project:joined', { projectId });
      } catch (err) {
        socket.emit('socket:error', { message: err.message });
      }
    });

    socket.on('project:leave', ({ projectId }) => {
      if (projectId) {
        socket.leave(`project:${projectId}`);
      }
    });

    // Explicitly labelled Demo Mode stream (never runs automatically in production mode)
    socket.on('demo:stream:start', async ({ projectId, intervalMs = 2500 }) => {
      try {
        const project = await Project.findById(projectId);
        if (!project) return;
        if (project.owner.toString() !== socket.userId && socket.userRole !== 'admin') {
          socket.emit('socket:error', { message: 'Access denied.' });
          return;
        }

        stopDemoStream(projectId);
        const records = collectFromDemoDataset(project, { limit: 24 });
        let cursor = 0;

        io.to(`project:${projectId}`).emit('demo:stream:status', {
          projectId,
          running: true,
          mode: 'demo',
          totalQueued: records.length,
        });

        const safeInterval = Math.max(1200, Math.min(10000, Number(intervalMs) || 2500));
        const timer = setInterval(async () => {
          if (cursor >= records.length) {
            stopDemoStream(projectId);
            io.to(`project:${projectId}`).emit('demo:stream:status', {
              projectId,
              running: false,
              mode: 'demo',
              completed: true,
            });
            return;
          }

          const record = {
            ...records[cursor],
            externalId: `demo_live_${Date.now()}_${cursor}`,
            publishedAt: new Date(),
            isDemo: true,
          };
          cursor += 1;

          try {
            await ingestRecords(project, [record], { io, immediateAnalyze: true });
            const analytics = await getProjectAnalytics(project._id, {});
            io.to(`project:${projectId}`).emit('analytics:updated', { projectId, analytics });
            await evaluateProjectAlerts(project, { io });
          } catch (err) {
            logger.warn(`Demo stream step error: ${err.message}`);
          }
        }, safeInterval);

        activeDemoStreams.set(String(projectId), timer);
      } catch (err) {
        socket.emit('socket:error', { message: err.message });
      }
    });

    socket.on('demo:stream:stop', ({ projectId }) => {
      stopDemoStream(projectId);
      io.to(`project:${projectId}`).emit('demo:stream:status', {
        projectId,
        running: false,
        mode: 'demo',
      });
    });

    socket.on('disconnect', () => {
      logger.debug(`Socket disconnected: ${socket.id}`);
    });
  });
};

module.exports = {
  setupSocketIO,
  stopDemoStream,
};
