const mailjetClient = require('../config/mailjet');
const env = require('../config/environment');

const generateEmailTemplate = ({ title, preheader, bodyHtml, otpCode, footerNote }) => {
  return `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${title}</title>
  <style>
    body {
      margin: 0;
      padding: 0;
      background-color: #0b0c14;
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;
      color: #e2e8f0;
    }
    .wrapper {
      width: 100%;
      background-color: #0b0c14;
      padding: 40px 0;
    }
    .container {
      max-width: 540px;
      margin: 0 auto;
      background: linear-gradient(180deg, #161828 0%, #10111b 100%);
      border: 1px solid rgba(112, 75, 235, 0.25);
      border-radius: 16px;
      overflow: hidden;
      box-shadow: 0 20px 40px rgba(0, 0, 0, 0.6);
    }
    .header {
      padding: 32px 32px 24px;
      text-align: center;
      background: linear-gradient(135deg, rgba(86, 86, 232, 0.15) 0%, rgba(112, 75, 235, 0.1) 100%);
      border-bottom: 1px solid rgba(255, 255, 255, 0.08);
    }
    .logo-badge {
      display: inline-block;
      padding: 8px 16px;
      background: linear-gradient(135deg, #5656E8 0%, #704BEB 100%);
      color: #ffffff;
      font-weight: 700;
      font-size: 14px;
      letter-spacing: 1px;
      border-radius: 20px;
      margin-bottom: 12px;
      text-transform: uppercase;
    }
    .brand-title {
      color: #ffffff;
      font-size: 22px;
      font-weight: 700;
      margin: 0;
      letter-spacing: -0.5px;
    }
    .tagline {
      color: #DADAFB;
      font-size: 13px;
      margin-top: 4px;
      opacity: 0.85;
    }
    .content {
      padding: 32px;
      line-height: 1.6;
    }
    .otp-box {
      margin: 28px 0;
      text-align: center;
      background: rgba(86, 86, 232, 0.08);
      border: 1px dashed rgba(112, 75, 235, 0.4);
      border-radius: 12px;
      padding: 24px;
    }
    .otp-code {
      font-size: 38px;
      font-weight: 800;
      letter-spacing: 12px;
      color: #ffffff;
      font-family: 'Courier New', Courier, monospace;
      text-shadow: 0 0 20px rgba(86, 86, 232, 0.8);
    }
    .otp-expiry {
      font-size: 13px;
      color: #94a3b8;
      margin-top: 8px;
    }
    .footer {
      padding: 24px 32px;
      text-align: center;
      border-top: 1px solid rgba(255, 255, 255, 0.06);
      background-color: #0d0e17;
      font-size: 12px;
      color: #64748b;
    }
  </style>
</head>
<body>
  <div class="wrapper">
    <div class="container">
      <div class="header">
        <div class="logo-badge">Beyond Intelligence</div>
        <h1 class="brand-title">Beyond Answers, Into Intelligence.</h1>
        <div class="tagline">Smart Retrieval. Smarter Conversations.</div>
      </div>
      <div class="content">
        ${bodyHtml}
        ${otpCode ? `
        <div class="otp-box">
          <div style="font-size: 12px; text-transform: uppercase; color: #a5b4fc; letter-spacing: 1px; margin-bottom: 8px;">Your Verification Code</div>
          <div class="otp-code">${otpCode}</div>
          <div class="otp-expiry">Valid for ${env.OTP_EXPIRY_MINUTES} minutes. Never share this code with anyone.</div>
        </div>
        ` : ''}
        ${footerNote || ''}
      </div>
      <div class="footer">
        <p>&copy; ${new Date().getFullYear()} Beyond Intelligence. All rights reserved.</p>
        <p>This is a secure transactional message regarding your account.</p>
      </div>
    </div>
  </div>
</body>
</html>
  `;
};

class MailService {
  async sendMailjetMessage({ toEmail, toName, subject, htmlContent }) {
    if (!mailjetClient) {
      console.log(`[Mailjet Dev Mode] Mocking email delivery to ${toEmail} | Subject: "${subject}"`);
      return { success: true, mode: 'dev_mock' };
    }

    try {
      const request = mailjetClient.post('send', { version: 'v3.1' }).request({
        Messages: [
          {
            From: {
              Email: env.MAILJET_SENDER_EMAIL,
              Name: env.MAILJET_SENDER_NAME
            },
            To: [
              {
                Email: toEmail,
                Name: toName || toEmail
              }
            ],
            Subject: subject,
            HTMLPart: htmlContent
          }
        ]
      });

      const result = await request;
      console.log(`[Mailjet] Successfully dispatched email to ${toEmail}`);
      return { success: true, data: result.body };
    } catch (error) {
      console.error(`[Mailjet] Delivery failed to ${toEmail}: ${error.statusCode || ''} - ${error.message}`);
      // Return safe failure status without crashing caller
      return {
        success: false,
        error: error.message,
        statusCode: error.statusCode
      };
    }
  }

  async sendVerificationOTP(email, name, otp) {
    const subject = 'Verify Your Email Address - Beyond Intelligence';
    const bodyHtml = `
      <h2 style="color: #ffffff; font-size: 20px; margin-top: 0;">Welcome, ${name}!</h2>
      <p style="color: #cbd5e1; font-size: 15px;">
        Thank you for joining <strong>Beyond Intelligence</strong>. To activate your account and access your AI RAG workspace, please enter the four-digit verification code below:
      </p>
    `;
    const footerNote = `
      <p style="color: #94a3b8; font-size: 13px;">
        If you did not create an account with Beyond Intelligence, you can safely ignore this email.
      </p>
    `;

    const htmlContent = generateEmailTemplate({
      title: 'Verify Your Email',
      bodyHtml,
      otpCode: otp,
      footerNote
    });

    console.log(`[MailService] ---> OTP [${otp}] dispatched for verification to ${email} <---`);
    return this.sendMailjetMessage({
      toEmail: email,
      toName: name,
      subject,
      htmlContent
    });
  }

  async sendPasswordResetOTP(email, name, otp) {
    const subject = 'Reset Your Password - Beyond Intelligence';
    const bodyHtml = `
      <h2 style="color: #ffffff; font-size: 20px; margin-top: 0;">Password Reset Request</h2>
      <p style="color: #cbd5e1; font-size: 15px;">
        We received a request to reset your Beyond Intelligence account password. Enter the four-digit code below to authorize the password update:
      </p>
    `;
    const footerNote = `
      <p style="color: #ef4444; font-size: 13px; font-weight: 500;">
        ⚠️ If you did not initiate this request, someone may be trying to access your account. Please secure your email address.
      </p>
    `;

    const htmlContent = generateEmailTemplate({
      title: 'Reset Your Password',
      bodyHtml,
      otpCode: otp,
      footerNote
    });

    console.log(`[MailService] ---> OTP [${otp}] dispatched for password reset to ${email} <---`);
    return this.sendMailjetMessage({
      toEmail: email,
      toName: name,
      subject,
      htmlContent
    });
  }

  async sendWelcomeEmail(email, name) {
    const subject = 'Welcome to Beyond Answers, Into Intelligence';
    const bodyHtml = `
      <h2 style="color: #ffffff; font-size: 20px; margin-top: 0;">Welcome to Beyond Intelligence, ${name}!</h2>
      <p style="color: #cbd5e1; font-size: 15px;">
        Your email has been verified and your account is now fully active.
      </p>
      <p style="color: #cbd5e1; font-size: 15px;">
        You can now upload your documents, query complex knowledge bases, and receive context-grounded AI answers with verified source citations in real time.
      </p>
      <div style="text-align: center; margin: 30px 0;">
        <a href="${env.FRONTEND_URL}/chat" style="display: inline-block; padding: 14px 28px; background: linear-gradient(135deg, #5656E8 0%, #704BEB 100%); color: #ffffff; text-decoration: none; font-weight: 600; border-radius: 30px; box-shadow: 0 4px 20px rgba(86, 86, 232, 0.4);">
          Open AI Workspace &rarr;
        </a>
      </div>
    `;

    const htmlContent = generateEmailTemplate({
      title: 'Welcome to Beyond Intelligence',
      bodyHtml,
      footerNote: '<p style="color: #94a3b8; font-size: 13px;">Happy exploring!</p>'
    });

    return this.sendMailjetMessage({
      toEmail: email,
      toName: name,
      subject,
      htmlContent
    });
  }
}

module.exports = new MailService();

