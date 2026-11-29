const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');

const mongoose = require('mongoose');
const env = require('./config/environment');
const { generalLimiter } = require('./middleware/rateLimiter');
const errorHandler = require('./middleware/errorHandler');

const authRoutes = require('./routes/authRoutes');
const chatRoutes = require('./routes/chatRoutes');
const conversationRoutes = require('./routes/conversationRoutes');
const documentRoutes = require('./routes/documentRoutes');
const userRoutes = require('./routes/userRoutes');
const internalRoutes = require('./routes/internalRoutes');
const cacheService = require('./services/cacheService');

const app = express();

// Security Headers
app.use(helmet());

// Production CORS Configuration
const allowedOriginList = env.ALLOWED_ORIGINS || [env.FRONTEND_URL];
app.use(
  cors({
    origin: (origin, callback) => {
      // Allow requests with no origin (e.g. mobile apps, curl, uptime monitors, server-to-server)
      if (!origin) {
        return callback(null, true);
      }

      // In development or test, allow localhost and 127.0.0.1 on any port
      if (env.NODE_ENV !== 'production') {
        const isLocal = /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin);
        if (isLocal) {
          return callback(null, true);
        }
      }

      // Check configured production origins
      const isAllowed = allowedOriginList.some((allowed) => {
        if (allowed === origin) return true;
        // Support Vercel wildcard preview domains (e.g. https://knowora-*-yourname.vercel.app)
        if (origin.endsWith('.vercel.app') && allowed.includes('vercel.app')) return true;
        return false;
      });

      if (isAllowed) {
        return callback(null, true);
      }

      return callback(new Error(`CORS Error: Origin ${origin} not allowed by Access-Control-Allow-Origin policy`));
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'x-service-secret', 'Cache-Control', 'Accept']
  })
);

// Logging
if (env.NODE_ENV !== 'test') {
  app.use(morgan('dev'));
}

// Request parsers
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Health Check Endpoints (Available at both /health and /api/health for Render/monitoring)
const healthHandler = (req, res) => {
  const isDbConnected = mongoose.connection.readyState === 1;

  const payload = {
    status: isDbConnected ? 'healthy' : 'degraded',
    service: 'knowora-backend-gateway',
    environment: env.NODE_ENV,
    database: isDbConnected ? 'connected' : 'disconnected',
    cache: cacheService.isReady() ? 'connected' : 'bypassed',
    uptime: Math.floor(process.uptime()),
    timestamp: new Date().toISOString()
  };

  return res.status(isDbConnected ? 200 : 503).json(payload);
};

app.get('/health', healthHandler);
app.get('/api/health', healthHandler);

app.use('/internal', internalRoutes);

// Apply rate limiting to API routes
app.use('/api', generalLimiter);

// Mount modular API routes
app.use('/api/auth', authRoutes);
app.use('/api/chat', chatRoutes);
app.use('/api/conversations', conversationRoutes);
app.use('/api/documents', documentRoutes);
app.use('/api/users', userRoutes);

// 404 handler
app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: `Endpoint ${req.method} ${req.originalUrl} not found`
  });
});

// Centralized error handler
app.use(errorHandler);

module.exports = app;

