const app = require('./src/app');
const connectDB = require('./src/config/database');
const env = require('./src/config/environment');
const cacheService = require('./src/services/cacheService');
const conversationCleanupScheduler = require('./src/services/conversationCleanupScheduler');

const startServer = async () => {
  // Connect to MongoDB
  await connectDB();
  await cacheService.connect();
  console.log('[Cache] In-memory Redis-compatible cache ready (process-local).');

  const server = app.listen(env.PORT, '0.0.0.0', () => {
    console.log('==================================================');
    console.log(`🚀 Knowora Gateway running on port ${env.PORT}`);
    console.log(`🌐 Environment: ${env.NODE_ENV}`);
    console.log('==================================================');
  });

  conversationCleanupScheduler.start();

  const shutdown = () => {
    console.log('Shutting down server gracefully...');
    conversationCleanupScheduler.stop();
    server.close(async () => {
      console.log('HTTP server closed.');
      try {
        const mongoose = require('mongoose');
        await mongoose.connection.close();
        console.log('MongoDB connection closed.');
      } catch (err) {
        console.error('Error closing MongoDB connection:', err.message);
      }
      try {
        await cacheService.close();
        console.log('[Cache] In-memory cache shutdown stats:', cacheService.getStats());
      } catch (err) {
        console.error('Error reporting in-memory cache stats:', err.message);
      }
      process.exit(0);
    });
  };

  process.on('SIGTERM', shutdown);
  process.on('SIGINT', shutdown);
};

startServer().catch((error) => {
  console.error('[Startup] Backend could not start:', error.message);
  process.exit(1);
});

