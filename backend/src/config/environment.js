const path = require('path');
const fs = require('fs');
const dotenv = require('dotenv');

[
  path.resolve(process.cwd(), '.env'),
  path.resolve(__dirname, '../../.env'),
  path.resolve(__dirname, '../../../.env')
].forEach((envPath) => {
  if (fs.existsSync(envPath)) {
    dotenv.config({ path: envPath });
  }
});

const NODE_ENV = process.env.NODE_ENV || 'development';
const isProduction = NODE_ENV === 'production';
const LOCALHOST_HOST_REGEX = /^https?:\/\/(localhost|127\.0\.0\.1|\[::1\])(:\d+)?(\/|$)/i;

const trimOrigin = (url = '') => String(url).trim().replace(/\/+$/, '');

const FRONTEND_URL = trimOrigin(process.env.FRONTEND_URL || '');
const AI_SERVICE_URL = trimOrigin(process.env.AI_SERVICE_URL || '');
const MONGODB_URI = (process.env.MONGODB_URI || '').trim();

const allowedOrigins = [...new Set([
  FRONTEND_URL,
  ...(process.env.ALLOWED_ORIGINS || '').split(',').map(trimOrigin)
].filter(Boolean))];

const isValidHttpsOrigin = (origin) => {
  if (
    origin.includes('*') &&
    !/^https:\/\/[a-z0-9-]+-\*[a-z0-9-]*\.vercel\.app$/i.test(origin)
  ) {
    return false;
  }
  const pattern = origin.replace(/\*/g, 'preview');
  try {
    const parsed = new URL(pattern);
    return parsed.protocol === 'https:' && parsed.origin === pattern;
  } catch {
    return false;
  }
};

// Startup validation for production environments
const validateEnvironment = () => {
  if (!isProduction) return;

  const requiredVars = [
    'MONGODB_URI',
    'JWT_SECRET',
    'RESET_TOKEN_SECRET',
    'FRONTEND_URL',
    'AI_SERVICE_URL',
    'AI_SERVICE_SECRET'
  ];

  const missing = requiredVars.filter((varName) => !process.env[varName]);
  if (missing.length > 0) {
    throw new Error(`Production environment validation failed: Missing [${missing.join(', ')}]`);
  }

  const invalidOrigins = allowedOrigins.filter((origin) => !isValidHttpsOrigin(origin));
  if (FRONTEND_URL.includes('*') || invalidOrigins.length > 0) {
    throw new Error(
      'Production configuration error: FRONTEND_URL must be an exact HTTPS origin; ALLOWED_ORIGINS must contain HTTPS origins or project-scoped Vercel preview patterns.'
    );
  }

  if (LOCALHOST_HOST_REGEX.test(AI_SERVICE_URL) || LOCALHOST_HOST_REGEX.test(FRONTEND_URL)) {
    throw new Error('Production configuration error: frontend and AI service URLs cannot target localhost.');
  }
  if (/^mongodb(\+srv)?:\/\/(localhost|127\.0\.0\.1|\[::1\])/i.test(MONGODB_URI)) {
    throw new Error('Production configuration error: MONGODB_URI cannot target localhost.');
  }

  const port = Number(process.env.PORT || 5000);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error('Production configuration error: PORT must be a valid TCP port.');
  }

  for (const [name, value] of [['FRONTEND_URL', FRONTEND_URL], ['AI_SERVICE_URL', AI_SERVICE_URL]]) {
    try {
      const parsed = new URL(value);
      if (parsed.protocol !== 'https:' || parsed.origin !== value) {
        throw new Error();
      }
    } catch {
      throw new Error(`Production configuration error: ${name} must be a valid HTTPS URL.`);
    }
  }
};

validateEnvironment();

module.exports = {
  NODE_ENV,
  PORT: Number(process.env.PORT || 5000),
  MONGODB_URI,

  JWT_SECRET: process.env.JWT_SECRET || '',
  JWT_EXPIRES_IN: process.env.JWT_EXPIRES_IN || '7d',
  RESET_TOKEN_SECRET: process.env.RESET_TOKEN_SECRET || '',

  FRONTEND_URL,
  ALLOWED_ORIGINS: allowedOrigins,
  AI_SERVICE_URL,
  AI_SERVICE_SECRET: process.env.AI_SERVICE_SECRET || '',
  REDIS_URL: process.env.REDIS_URL || '',
  CONVERSATION_INACTIVITY_HOURS: Math.max(
    1,
    parseInt(process.env.CONVERSATION_INACTIVITY_HOURS || '24', 10)
  ),

  // Standard SMTP configuration
  SMTP_HOST: process.env.SMTP_HOST || '',
  SMTP_PORT: parseInt(process.env.SMTP_PORT || '587', 10),
  SMTP_SECURE: process.env.SMTP_SECURE === 'true' || process.env.SMTP_PORT === '465',
  SMTP_USER: process.env.SMTP_USER || '',
  SMTP_PASSWORD: process.env.SMTP_PASSWORD || '',
  SMTP_FROM: process.env.SMTP_FROM || process.env.MAILJET_SENDER_EMAIL || '',

  // Mailjet credentials
  MAILJET_API_KEY: process.env.MAILJET_API_KEY || '',
  MAILJET_API_SECRET: process.env.MAILJET_API_SECRET || '',
  MAILJET_SENDER_EMAIL: process.env.MAILJET_SENDER_EMAIL || '',
  MAILJET_SENDER_NAME: process.env.MAILJET_SENDER_NAME || 'Knowora Intelligence',

  OTP_EXPIRY_MINUTES: parseInt(process.env.OTP_EXPIRY_MINUTES || '5', 10),
  OTP_RESEND_COOLDOWN_SECONDS: parseInt(process.env.OTP_RESEND_COOLDOWN_SECONDS || '60', 10),
  MAX_OTP_ATTEMPTS: parseInt(process.env.MAX_OTP_ATTEMPTS || '5', 10)
};
