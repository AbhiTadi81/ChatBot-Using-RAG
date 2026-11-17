const nodemailer = require('nodemailer');
const Mailjet = require('node-mailjet');
const env = require('./environment');

let smtpTransporter = null;
let mailjetClient = null;
let activeProvider = null;

// Helper to mask emails for secure logging
const maskEmail = (email) => {
  if (!email || typeof email !== 'string' || !email.includes('@')) return '***';
  const [user, domain] = email.split('@');
  if (user.length <= 2) {
    return `${user[0]}***@${domain}`;
  }
  return `${user.slice(0, 2)}***@${domain}`;
};

// 1. Initialize Nodemailer SMTP if configured
if (env.EMAIL_SERVICE === 'gmail' || (env.SMTP_USER && env.SMTP_USER.endsWith('@gmail.com'))) {
  smtpTransporter = nodemailer.createTransport({
    service: 'gmail',
    auth: {
      user: env.SMTP_USER,
      pass: env.SMTP_PASSWORD
    },
    connectionTimeout: 10000,
    greetingTimeout: 10000,
    socketTimeout: 15000
  });
  activeProvider = 'Gmail SMTP';
} else if (env.SMTP_HOST) {
  smtpTransporter = nodemailer.createTransport({
    host: env.SMTP_HOST,
    port: env.SMTP_PORT,
    secure: env.SMTP_SECURE,
    auth: env.SMTP_USER ? {
      user: env.SMTP_USER,
      pass: env.SMTP_PASSWORD
    } : undefined,
    connectionTimeout: 10000,
    greetingTimeout: 10000,
    socketTimeout: 15000
  });
  activeProvider = `SMTP (${env.SMTP_HOST}:${env.SMTP_PORT})`;
}

// 2. Initialize official Mailjet client if credentials exist
if (env.MAILJET_API_KEY && env.MAILJET_SECRET_KEY) {
  try {
    mailjetClient = new Mailjet({
      apiKey: env.MAILJET_API_KEY,
      apiSecret: env.MAILJET_SECRET_KEY
    });
    if (!activeProvider) {
      activeProvider = 'Mailjet API';
    }
    // Also create backup Nodemailer Mailjet SMTP transporter
    if (!smtpTransporter) {
      smtpTransporter = nodemailer.createTransport({
        host: 'in-v3.mailjet.com',
        port: 587,
        secure: false,
        auth: {
          user: env.MAILJET_API_KEY,
          pass: env.MAILJET_SECRET_KEY
        },
        connectionTimeout: 10000,
        greetingTimeout: 10000,
        socketTimeout: 15000
      });
      activeProvider = 'Mailjet (API & SMTP)';
    }
  } catch (err) {
    console.warn(`[Mailjet] Failed to initialize client: ${err.message}`);
  }
}

// Verification function on startup
const verifyTransporter = async () => {
  if (smtpTransporter) {
    try {
      await smtpTransporter.verify();
      console.log(`[Email Infrastructure] Connected and verified: ${activeProvider}`);
      return true;
    } catch (err) {
      console.warn(`[Email Infrastructure] Transporter verification warning (${activeProvider}): ${err.message}`);
      return false;
    }
  } else if (mailjetClient) {
    console.log(`[Email Infrastructure] Initialized with Mailjet API provider`);
    return true;
  } else {
    console.warn('[Email Infrastructure] No email provider configured (Running in development fallback mode)');
    return false;
  }
};

module.exports = {
  smtpTransporter,
  mailjetClient,
  activeProvider,
  maskEmail,
  verifyTransporter
};
