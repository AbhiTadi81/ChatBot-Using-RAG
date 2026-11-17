const bcrypt = require('bcryptjs');
const User = require('../models/User');
const OTP = require('../models/OTP');
const otpService = require('../services/otpService');
const mailService = require('../services/mailService');
const { generateAuthToken, generateResetToken, verifyResetToken } = require('../utils/tokenUtils');
const { sendSuccess, sendError } = require('../utils/responseUtils');

class AuthController {
  async register(req, res, next) {
    try {
      const { name, email, password } = req.body;
      const normalizedEmail = email.toLowerCase().trim();

      // Check if user already exists
      const existingUser = await User.findOne({ email: normalizedEmail });
      if (existingUser) {
        return sendError(res, 409, 'An account with this email already exists. Please log in.');
      }

      // Hash password
      const salt = await bcrypt.genSalt(10);
      const passwordHash = await bcrypt.hash(password, salt);

      // Generate 4-digit OTP with registration data
      const otp = await otpService.createOTP(normalizedEmail, 'verification', {
        name: name.trim(),
        passwordHash
      });

      // Send email via Mailjet or SMTP
      const mailResult = await mailService.sendVerificationOTP(normalizedEmail, name.trim(), otp);

      if (!mailResult.success) {
        // Rollback / clean up OTP record so we don't leave a misleading active OTP
        await OTP.deleteMany({ email: normalizedEmail, purpose: 'verification' });
        return sendError(res, 503, 'Unable to send verification email. Please try again later.');
      }

      return sendSuccess(res, 201, 'Verification code sent. Please check your inbox.', {
        email: normalizedEmail,
        name: name.trim()
      });
    } catch (error) {
      next(error);
    }
  }

  async verifyOTP(req, res, next) {
    try {
      const { email, otp } = req.body;
      const normalizedEmail = email.toLowerCase().trim();

      const result = await otpService.verifyOTP(normalizedEmail, otp, 'verification');
      if (!result.success) {
        return sendError(res, result.statusCode || 400, result.message);
      }

      const otpDoc = result.otpDoc;

      // Check if user already exists (handles race condition or legacy unverified users)
      let user = await User.findOne({ email: normalizedEmail });
      if (user) {
        if (!user.isVerified) {
          user.isVerified = true;
          await user.save();
        }
      } else {
        // Create the user account only after successful verification
        try {
          user = await User.create({
            name: otpDoc?.registrationData?.name || 'User',
            email: normalizedEmail,
            passwordHash: otpDoc?.registrationData?.passwordHash,
            isVerified: true
          });
        } catch (createErr) {
          if (createErr.code === 11000) {
            return sendError(res, 409, 'An account with this email already exists. Please log in.');
          }
          throw createErr;
        }
      }

      // Issue JWT authentication token
      const token = generateAuthToken(user);

      // Send welcome email in background
      mailService.sendWelcomeEmail(user.email, user.name).catch((err) => {
        console.warn(`[Welcome Email Error] ${err.message}`);
      });

      return sendSuccess(res, 200, 'Account created successfully.', {
        token,
        user
      });
    } catch (error) {
      next(error);
    }
  }

  async resendOTP(req, res, next) {
    try {
      const { email, purpose = 'verification' } = req.body;
      const normalizedEmail = email.toLowerCase().trim();

      const user = await User.findOne({ email: normalizedEmail });

      if (purpose === 'password_reset') {
        if (!user) {
          return sendError(res, 404, 'User not found. Please check your email address.');
        }
        const otp = await otpService.createOTP(normalizedEmail, 'password_reset');
        const mailResult = await mailService.sendPasswordResetOTP(normalizedEmail, user.name, otp);
        if (!mailResult.success) {
          await OTP.deleteMany({ email: normalizedEmail, purpose: 'password_reset' });
          return sendError(res, 503, 'Unable to send verification email. Please try again later.');
        }
        return sendSuccess(res, 200, 'Verification code sent. Please check your inbox.');
      }

      // purpose === 'verification'
      if (user && user.isVerified) {
        return sendError(res, 409, 'An account with this email already exists. Please log in.');
      }

      const otp = await otpService.createOTP(normalizedEmail, 'verification');
      const recipientName = user?.name || 'there';
      const mailResult = await mailService.sendVerificationOTP(normalizedEmail, recipientName, otp);
      if (!mailResult.success) {
        await OTP.deleteMany({ email: normalizedEmail, purpose: 'verification' });
        return sendError(res, 503, 'Unable to send verification email. Please try again later.');
      }

      return sendSuccess(res, 200, 'Verification code sent. Please check your inbox.');
    } catch (error) {
      return sendError(res, 400, error.message);
    }
  }

  async login(req, res, next) {
    try {
      const { email, password } = req.body;
      const normalizedEmail = email.toLowerCase().trim();

      const user = await User.findOne({ email: normalizedEmail });
      if (!user) {
        return sendError(res, 401, 'Invalid email or password.');
      }

      const isMatch = await bcrypt.compare(password, user.passwordHash);
      if (!isMatch) {
        return sendError(res, 401, 'Invalid email or password.');
      }

      if (!user.isVerified) {
        // Trigger verification OTP so user can verify
        try {
          const otp = await otpService.createOTP(normalizedEmail, 'verification');
          await mailService.sendVerificationOTP(normalizedEmail, user.name, otp);
        } catch (e) {
          // ignore cooldown err on login prompt
        }

        return res.status(403).json({
          success: false,
          isVerified: false,
          email: user.email,
          message: 'Your email is not verified yet. We have sent a verification code to your email.'
        });
      }

      const token = generateAuthToken(user);
      return sendSuccess(res, 200, 'Login successful.', {
        token,
        user
      });
    } catch (error) {
      next(error);
    }
  }

  async forgotPassword(req, res, next) {
    try {
      const { email } = req.body;
      if (!email || !email.trim()) {
        return sendError(res, 400, 'Please provide your registered email address.');
      }

      const normalizedEmail = email.toLowerCase().trim();
      const user = await User.findOne({ email: normalizedEmail });

      if (!user) {
        return sendError(res, 404, 'User not found. Please check your email address.');
      }

      const otp = await otpService.createOTP(normalizedEmail, 'password_reset');
      const mailResult = await mailService.sendPasswordResetOTP(normalizedEmail, user.name, otp);

      if (!mailResult.success) {
        await OTP.deleteMany({ email: normalizedEmail, purpose: 'password_reset' });
        return sendError(res, 503, 'Unable to send verification email. Please try again later.');
      }

      return sendSuccess(res, 200, 'Verification code sent. Please check your inbox.');
    } catch (error) {
      return sendError(res, 400, error.message);
    }
  }

  async verifyResetOTP(req, res, next) {
    try {
      const { email, otp } = req.body;
      const normalizedEmail = email.toLowerCase().trim();

      const user = await User.findOne({ email: normalizedEmail });
      if (!user) {
        return sendError(res, 404, 'User not found. Please check your email address.');
      }

      const result = await otpService.verifyOTP(normalizedEmail, otp, 'password_reset');
      if (!result.success) {
        return sendError(res, result.statusCode || 400, result.message);
      }

      // Generate a temporary reset authorization token
      const resetToken = generateResetToken(normalizedEmail);

      return sendSuccess(res, 200, 'Verification successful. You may now reset your password.', {
        resetToken,
        email: normalizedEmail
      });
    } catch (error) {
      next(error);
    }
  }

  async resetPassword(req, res, next) {
    try {
      const { email, resetToken, newPassword, confirmPassword } = req.body;

      if (!resetToken) {
        return sendError(res, 400, 'Reset authorization token required.');
      }

      const decoded = verifyResetToken(resetToken);
      if (!decoded || decoded.purpose !== 'password_reset_authorized') {
        return sendError(res, 401, 'Reset session expired or invalid. Please restart password recovery.');
      }

      if (decoded.email !== email.toLowerCase().trim()) {
        return sendError(res, 400, 'Email does not match reset authorization.');
      }

      if (!newPassword || newPassword.length < 6) {
        return sendError(res, 400, 'Password must be at least 6 characters long.');
      }

      if (confirmPassword && newPassword !== confirmPassword) {
        return sendError(res, 400, 'Passwords do not match.');
      }

      const user = await User.findOne({ email: decoded.email });
      if (!user) {
        return sendError(res, 404, 'User not found. Please check your email address.');
      }

      const salt = await bcrypt.genSalt(10);
      user.passwordHash = await bcrypt.hash(newPassword, salt);
      await user.save();

      // Clean up any remaining OTPs
      await OTP.deleteMany({ email: decoded.email });

      return sendSuccess(res, 200, 'Password updated successfully.');
    } catch (error) {
      next(error);
    }
  }

  async getMe(req, res) {
    return sendSuccess(res, 200, 'User profile retrieved', req.user);
  }

  async logout(req, res) {
    return sendSuccess(res, 200, 'Logged out successfully');
  }
}

module.exports = new AuthController();
