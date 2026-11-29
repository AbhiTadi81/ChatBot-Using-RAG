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

// Trust reverse-proxy headers (Render, Railway, Nginx) so rate limiting uses client IP
app.set('trust proxy', 1);

// Security Headers
app.use(helmet());

const escapeRegex = (str) => str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const isOriginAllowed = (origin, allowedList, nodeEnv) => {
  if (!origin) return true;
  const normalizedOrigin = origin.replace(/\/+$/, '');

  if (nodeEnv !== 'production') {
    if (/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(normalizedOrigin)) {
      return true;
    }
  }

  return allowedList.some((allowed) => {
    if (!allowed || allowed === '*') return false;
    if (allowed === normalizedOrigin) return true;

    // Explicit wildcard pattern in ALLOWED_ORIGINS (e.g. https://knowora-*.vercel.app)
    if (allowed.includes('*')) {
      const pattern = `^${allowed.split('*').map(escapeRegex).join('[a-zA-Z0-9-]+')}$`;
      return new RegExp(pattern).test(normalizedOrigin);
    }

    // Scope Vercel preview domains ONLY to the configured project prefix
    if (allowed.endsWith('.vercel.app')) {
      const projectName = allowed.replace(/^https?:\/\//, '').replace(/\.vercel\.app$/, '');
      if (projectName) {
        const previewRegex = new RegExp(`^https://${escapeRegex(projectName)}-[a-z0-9-]+\\.vercel\\.app$`);
        if (previewRegex.test(normalizedOrigin)) return true;
      }
    }

    return false;
  });
};

// Production CORS Configuration
const allowedOriginList = env.ALLOWED_ORIGINS || [];
app.use(
  cors({
    origin: (origin, callback) => {
      if (isOriginAllowed(origin, allowedOriginList, env.NODE_ENV)) {
        return callback(null, true);
      }
      const corsErr = new Error(
        `CORS Error: Origin ${origin} not allowed by Access-Control-Allow-Origin policy`
      );
      corsErr.statusCode = 403;
      corsErr.expose = true;
      return callback(corsErr);
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'x-service-secret', 'Cache-Control', 'Accept'],
    optionsSuccessStatus: 204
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
    service: 'backend',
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
