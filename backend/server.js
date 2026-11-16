const app = require('./src/app');
const connectDB = require('./src/config/database');
const env = require('./src/config/environment');

const startServer = async () => {
  // Connect to MongoDB
  await connectDB();

  const server = app.listen(env.PORT, () => {
    console.log('==================================================');
    console.log(`🚀 Knowora Gateway running on port ${env.PORT}`);
    console.log(`🌐 Environment: ${env.NODE_ENV}`);
    console.log(`🤖 AI Microservice URL: ${env.AI_SERVICE_URL}`);
    console.log('==================================================');
  });

  const shutdown = () => {
    console.log('Shutting down server gracefully...');
    server.close(() => {
      console.log('HTTP server closed.');
      process.exit(0);
    });
  };

  process.on('SIGTERM', shutdown);
  process.on('SIGINT', shutdown);
};

startServer();

