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

const FRONTEND_URL = trimOrigin(
  process.env.FRONTEND_URL || (isProduction ? '' : 'http://localhost:3000')
);
const AI_SERVICE_URL = trimOrigin(
  process.env.AI_SERVICE_URL || (isProduction ? '' : 'http://localhost:8000')
);
const MONGODB_URI = (
  process.env.MONGODB_URI || (isProduction ? '' : 'mongodb://127.0.0.1:27017/beyond_rag_saas')
).trim();

// Parse allowed CORS origins
const allowedOrigins = [];
if (FRONTEND_URL) {
  allowedOrigins.push(FRONTEND_URL);
}
if (process.env.ALLOWED_ORIGINS) {
  process.env.ALLOWED_ORIGINS.split(',').forEach((origin) => {
    const trimmed = trimOrigin(origin);
    if (trimmed && !allowedOrigins.includes(trimmed)) {
      allowedOrigins.push(trimmed);
    }
  });
}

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
    console.error('===============================================================');
    console.error('❌ FATAL: MISSING REQUIRED PRODUCTION ENVIRONMENT VARIABLES');
    console.error('   The following required variables are not configured:');
    missing.forEach((v) => console.error(`     - ${v}`));
    console.error('   Configure these in your backend hosting dashboard (e.g. Render).');
    console.error('===============================================================');
    throw new Error(`Production environment validation failed: Missing [${missing.join(', ')}]`);
  }

  if (process.env.ALLOW_LOCALHOST_IN_PROD !== 'true') {
    const invalidLocalUrls = [];
    if (LOCALHOST_HOST_REGEX.test(AI_SERVICE_URL)) invalidLocalUrls.push('AI_SERVICE_URL');
    if (LOCALHOST_HOST_REGEX.test(FRONTEND_URL)) invalidLocalUrls.push('FRONTEND_URL');
    if (/^mongodb(\+srv)?:\/\/(localhost|127\.0\.0\.1)/i.test(MONGODB_URI)) {
      invalidLocalUrls.push('MONGODB_URI');
    }
    if (invalidLocalUrls.length > 0) {
      throw new Error(
        `Production configuration error: [${invalidLocalUrls.join(', ')}] cannot target localhost/127.0.0.1 in production.`
      );
    }
  }
};

validateEnvironment();

module.exports = {
  NODE_ENV,
  PORT: parseInt(process.env.PORT || '5000', 10),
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

  // Standard SMTP Configuration
  SMTP_HOST: process.env.SMTP_HOST || '',
  SMTP_PORT: parseInt(process.env.SMTP_PORT || '587', 10),
  SMTP_SECURE: process.env.SMTP_SECURE === 'true' || process.env.SMTP_PORT === '465',
  SMTP_USER: process.env.SMTP_USER || '',
  SMTP_PASSWORD: process.env.SMTP_PASSWORD || process.env.SMTP_PASS || '',
  SMTP_FROM: process.env.SMTP_FROM || process.env.EMAIL_FROM || process.env.MAILJET_SENDER_EMAIL || 'noreply@beyondintelligence.ai',
  EMAIL_FROM: process.env.EMAIL_FROM || process.env.SMTP_FROM || process.env.MAILJET_SENDER_EMAIL || 'noreply@beyondintelligence.ai',
  EMAIL_SERVICE: process.env.EMAIL_SERVICE || '',

  // Mailjet credentials
  MAILJET_API_KEY: process.env.MAILJET_API_KEY || '',
  MAILJET_SECRET_KEY: process.env.MAILJET_SECRET_KEY || process.env.MAILJET_API_SECRET || '',
  MAILJET_SENDER_EMAIL: process.env.MAILJET_SENDER_EMAIL || 'noreply@beyondintelligence.ai',
  MAILJET_SENDER_NAME: process.env.MAILJET_SENDER_NAME || 'Beyond Intelligence',

  OTP_EXPIRY_MINUTES: parseInt(process.env.OTP_EXPIRY_MINUTES || '5', 10),
  OTP_RESEND_COOLDOWN_SECONDS: parseInt(process.env.OTP_RESEND_COOLDOWN_SECONDS || '60', 10),
  MAX_OTP_ATTEMPTS: parseInt(process.env.MAX_OTP_ATTEMPTS || '5', 10)
};
