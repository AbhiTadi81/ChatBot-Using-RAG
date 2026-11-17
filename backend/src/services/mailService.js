const { smtpTransporter, mailjetClient, maskEmail } = require('../config/emailTransporter');
const env = require('../config/environment');

const generateEmailTemplate = ({ title, heading, bodyText, otpCode, ctaButton, footerNote }) => {
  return `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${title}</title>
</head>
<body style="margin: 0; padding: 0; background-color: #f8fafc; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; color: #1e293b;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color: #f8fafc; padding: 40px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" style="max-width: 460px; background-color: #ffffff; border: 1px solid #e2e8f0; border-radius: 12px; padding: 32px; box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.04); text-align: left;">
          <!-- Brand Header -->
          <tr>
            <td style="padding-bottom: 24px;">
              <span style="font-size: 20px; font-weight: 700; color: #2D32FA; letter-spacing: -0.5px;">Knowora</span>
            </td>
          </tr>
          
          <!-- Heading -->
          ${heading ? `
          <tr>
            <td style="padding-bottom: 12px;">
              <h1 style="margin: 0; font-size: 18px; font-weight: 600; color: #0f172a;">${heading}</h1>
            </td>
          </tr>
          ` : ''}

          <!-- Body Text -->
          <tr>
            <td style="font-size: 14px; line-height: 1.6; color: #475569; padding-bottom: 20px;">
              ${bodyText}
            </td>
          </tr>

          <!-- OTP Code Box -->
          ${otpCode ? `
          <tr>
            <td style="padding-bottom: 20px;">
              <div style="background-color: #f1f5f9; border-radius: 8px; padding: 18px; text-align: center;">
                <div style="font-size: 32px; font-weight: 700; letter-spacing: 6px; color: #0f172a; font-family: 'SF Mono', Monaco, Consolas, monospace;">${otpCode}</div>
                <div style="font-size: 12px; color: #64748b; margin-top: 6px;">Expires in ${env.OTP_EXPIRY_MINUTES} minutes</div>
              </div>
            </td>
          </tr>
          ` : ''}

          <!-- CTA Button (for Welcome email) -->
          ${ctaButton ? `
          <tr>
            <td align="center" style="padding-bottom: 24px;">
              <a href="${ctaButton.url}" style="display: inline-block; background-color: #2D32FA; color: #ffffff; font-size: 14px; font-weight: 600; text-decoration: none; padding: 10px 24px; border-radius: 8px;">
                ${ctaButton.label}
              </a>
            </td>
          </tr>
          ` : ''}

          <!-- Minimal Subtitle / Note -->
          <tr>
            <td style="font-size: 13px; color: #94a3b8; line-height: 1.5; padding-bottom: 20px;">
              ${footerNote || "If you didn't request this code, you can safely ignore this email."}
            </td>
          </tr>

          <!-- Minimal Footer -->
          <tr>
            <td style="border-top: 1px solid #f1f5f9; padding-top: 16px; font-size: 12px; color: #94a3b8; text-align: center;">
              &copy; ${new Date().getFullYear()} Knowora. All rights reserved.
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>
  `;
};

class MailService {
  /**
   * Internal sender that executes delivery and logs structured security audit trails.
   */
  async sendEmail({ toEmail, toName, subject, htmlContent, textContent, workflow = 'Authentication' }) {
    const timestamp = new Date().toISOString();
    const maskedTo = maskEmail(toEmail);
    const senderEmail = env.SMTP_FROM || env.MAILJET_SENDER_EMAIL || 'noreply@beyondintelligence.ai';
    const senderName = env.MAILJET_SENDER_NAME || 'Knowora Platform';

    console.log(`\n================ EMAIL DELIVERY ATTEMPT ================`);
    console.log(`Workflow:  ${workflow}`);
    console.log(`Recipient: ${maskedTo}`);
    console.log(`Subject:   ${subject}`);
    console.log(`Timestamp: ${timestamp}`);

    let deliverySuccess = false;
    let providerName = 'None';
    let messageId = null;
    let lastError = null;

    // 1. Primary Strategy: Try SMTP (Nodemailer)
    if (smtpTransporter) {
      providerName = env.EMAIL_SERVICE === 'gmail' ? 'Gmail SMTP' : (env.SMTP_HOST ? 'SMTP' : 'Mailjet SMTP');
      try {
        const info = await smtpTransporter.sendMail({
          from: `"${senderName}" <${senderEmail}>`,
          to: toName ? `"${toName}" <${toEmail}>` : toEmail,
          subject,
          text: textContent,
          html: htmlContent
        });

        if (info && info.accepted && info.accepted.length > 0) {
          deliverySuccess = true;
          messageId = info.messageId;
          console.log(`Status:    ACCEPTED`);
          console.log(`Provider:  ${providerName}`);
          console.log(`Message ID:${messageId}`);
          console.log(`========================================================\n`);
          return { success: true, provider: providerName, messageId };
        } else {
          lastError = new Error(`Recipient rejected by SMTP server: ${JSON.stringify(info.rejected)}`);
        }
      } catch (smtpErr) {
        lastError = smtpErr;
        console.warn(`[SMTP Delivery Warning] ${smtpErr.message}. Attempting secondary provider if available...`);
      }
    }

    // 2. Secondary Strategy: Try Mailjet Official API if SMTP was not used or failed
    if (!deliverySuccess && mailjetClient) {
      providerName = 'Mailjet API';
      try {
        const request = mailjetClient.post('send', { version: 'v3.1' }).request({
          Messages: [
            {
              From: {
                Email: senderEmail,
                Name: senderName
              },
              To: [
                {
                  Email: toEmail,
                  Name: toName || toEmail
                }
              ],
              Subject: subject,
              TextPart: textContent,
              HTMLPart: htmlContent
            }
          ]
        });

        const result = await request;
        const msg = result.body?.Messages?.[0];
        if (msg && msg.Status === 'success') {
          deliverySuccess = true;
          messageId = msg.To?.[0]?.MessageID || 'mailjet-ack';
          console.log(`Status:    ACCEPTED`);
          console.log(`Provider:  ${providerName}`);
          console.log(`Message ID:${messageId}`);
          console.log(`========================================================\n`);
          return { success: true, provider: providerName, messageId };
        } else {
          lastError = new Error(msg?.Errors?.[0]?.ErrorMessage || `Mailjet returned status: ${msg?.Status}`);
        }
      } catch (mjErr) {
        lastError = mjErr;
      }
    }

    // 3. Fallback for Local Development Mode (when no real email keys configured)
    if (!deliverySuccess && !smtpTransporter && !mailjetClient && env.NODE_ENV === 'development') {
      console.log(`Status:    SIMULATED (Development Logger Mode)`);
      console.log(`Reason:    No SMTP or Mailjet credentials supplied in .env`);
      console.log(`========================================================\n`);
      return { success: true, provider: 'DevMock', messageId: `mock_${Date.now()}` };
    }

    // 4. Record Failure
    console.log(`Status:    FAILED`);
    console.log(`Provider:  ${providerName}`);
    console.log(`Reason:    ${lastError?.message || 'Email delivery failed'}`);
    console.log(`========================================================\n`);

    return {
      success: false,
      provider: providerName,
      error: lastError?.message || 'Email delivery provider rejected message'
    };
  }

  /**
   * Account registration / verification OTP email.
   * Subject: "Your Account Verification Code"
   */
  async sendVerificationOTP(email, name, otp) {
    const subject = 'Your Account Verification Code';
    const heading = 'Verify your email address';
    const bodyText = `Welcome to Knowora. Please enter this verification code to activate your account and start exploring your workspace.`;

    const htmlContent = generateEmailTemplate({
      title: 'Verify Your Account',
      heading,
      bodyText,
      otpCode: otp,
      footerNote: "If you didn't create an account with Knowora, you can safely ignore this email."
    });

    const textContent = `Welcome to Knowora!\n\nYour Account Verification Code is: ${otp}\n\nThis code will expire in ${env.OTP_EXPIRY_MINUTES} minutes.\nIf you did not request this, please ignore this email.`;

    return this.sendEmail({
      toEmail: email,
      toName: name,
      subject,
      htmlContent,
      textContent,
      workflow: 'Registration'
    });
  }

  /**
   * Password recovery OTP email.
   * Subject: "Your Password Recovery Code"
   */
  async sendPasswordResetOTP(email, name, otp) {
    const subject = 'Your Password Recovery Code';
    const heading = 'Reset your password';
    const bodyText = `We received a request to reset your password. Use the verification code below to authorize your password update.`;

    const htmlContent = generateEmailTemplate({
      title: 'Password Recovery',
      heading,
      bodyText,
      otpCode: otp,
      footerNote: "If you didn't request a password reset, you can safely ignore this email."
    });

    const textContent = `Password Recovery\n\nYour Password Recovery Code is: ${otp}\n\nThis code will expire in ${env.OTP_EXPIRY_MINUTES} minutes.\nIf you did not request a password reset, you can safely ignore this email.`;

    return this.sendEmail({
      toEmail: email,
      toName: name,
      subject,
      htmlContent,
      textContent,
      workflow: 'Password Recovery'
    });
  }

  /**
   * Welcome email dispatched after successful verification.
   * Subject: "Welcome to Knowora - Your Workspace is Ready"
   */
  async sendWelcomeEmail(email, name) {
    const subject = 'Welcome to Knowora - Your Workspace is Ready';
    const heading = 'Welcome to Knowora';
    const bodyText = `Your email has been verified. Your workspace is active and ready to query documents with verified source citations.`;

    const htmlContent = generateEmailTemplate({
      title: 'Welcome to Knowora',
      heading,
      bodyText,
      ctaButton: {
        label: 'Open Dashboard',
        url: `${env.FRONTEND_URL}/dashboard`
      },
      footerNote: 'Beyond Answers, Into Intelligence.'
    });

    const textContent = `Welcome to Knowora, ${name}!\n\nYour email has been verified. Open your dashboard at ${env.FRONTEND_URL}/dashboard to get started.`;

    return this.sendEmail({
      toEmail: email,
      toName: name,
      subject,
      htmlContent,
      textContent,
      workflow: 'Welcome Email'
    });
  }
}

module.exports = new MailService();
