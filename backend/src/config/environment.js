require('dotenv').config();

module.exports = {
  NODE_ENV: process.env.NODE_ENV || 'development',
  PORT: process.env.PORT || 5000,
  MONGODB_URI: process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/beyond_rag_saas',
  
  JWT_SECRET: process.env.JWT_SECRET || 'beyond-intelligence-jwt-secret-key-2026',
  JWT_EXPIRES_IN: process.env.JWT_EXPIRES_IN || '7d',
  RESET_TOKEN_SECRET: process.env.RESET_TOKEN_SECRET || 'beyond-intelligence-reset-secret-key-2026',
  
  FRONTEND_URL: process.env.FRONTEND_URL || 'http://localhost:3000',
  AI_SERVICE_URL: process.env.AI_SERVICE_URL || 'http://localhost:8000',
  AI_SERVICE_SECRET: process.env.AI_SERVICE_SECRET || 'beyond-intelligence-ai-secret-key-2026',
  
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
  MAILJET_TEMPLATE_ID_VERIFICATION: process.env.MAILJET_TEMPLATE_ID_VERIFICATION || '',
  MAILJET_TEMPLATE_ID_PASSWORD_RESET: process.env.MAILJET_TEMPLATE_ID_PASSWORD_RESET || '',
  MAILJET_TEMPLATE_ID_WELCOME: process.env.MAILJET_TEMPLATE_ID_WELCOME || '',
  
  OTP_EXPIRY_MINUTES: parseInt(process.env.OTP_EXPIRY_MINUTES || '5', 10),
  OTP_RESEND_COOLDOWN_SECONDS: parseInt(process.env.OTP_RESEND_COOLDOWN_SECONDS || '60', 10),
  MAX_OTP_ATTEMPTS: parseInt(process.env.MAX_OTP_ATTEMPTS || '5', 10)
};
