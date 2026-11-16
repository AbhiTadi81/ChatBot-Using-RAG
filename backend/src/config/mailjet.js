const Mailjet = require('node-mailjet');
const env = require('./environment');

let mailjetClient = null;

if (env.MAILJET_API_KEY && env.MAILJET_SECRET_KEY) {
  try {
    mailjetClient = new Mailjet({
      apiKey: env.MAILJET_API_KEY,
      apiSecret: env.MAILJET_SECRET_KEY
    });
    console.log('[Mailjet] Initialized official Mailjet client');
  } catch (err) {
    console.warn(`[Mailjet] Failed to initialize client: ${err.message}`);
  }
} else {
  console.warn('[Mailjet] Credentials not provided; mailjet service running in development logger mode');
}

module.exports = mailjetClient;

