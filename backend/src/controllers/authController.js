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
      let existingUser = await User.findOne({ email: normalizedEmail });
      if (existingUser && existingUser.isVerified) {
        return sendError(res, 400, 'An account with this email already exists. Please log in.');
      }

      // Hash password
      const salt = await bcrypt.genSalt(10);
      const passwordHash = await bcrypt.hash(password, salt);

      if (existingUser && !existingUser.isVerified) {
        existingUser.name = name.trim();
        existingUser.passwordHash = passwordHash;
        await existingUser.save();
      } else {
        existingUser = await User.create({
          name: name.trim(),
          email: normalizedEmail,
          passwordHash,
          isVerified: false
        });
      }

      // Generate 4-digit OTP
      const otp = await otpService.createOTP(normalizedEmail, 'verification');

      // Send email via Mailjet
      await mailService.sendVerificationOTP(normalizedEmail, existingUser.name, otp);

      return sendSuccess(res, 201, 'Registration successful. A 4-digit verification code has been sent to your email.', {
        email: normalizedEmail,
        name: existingUser.name
      });
    } catch (error) {
      next(error);
    }
  }

  async verifyOTP(req, res, next) {
    try {
      const { email, otp } = req.body;
      const normalizedEmail = email.toLowerCase().trim();

      const user = await User.findOne({ email: normalizedEmail });
      if (!user) {
        return sendError(res, 404, 'Account not found. Please register first.');
      }

      const result = await otpService.verifyOTP(normalizedEmail, otp, 'verification');
      if (!result.success) {
        return sendError(res, 400, result.message);
      }

      // Mark account as verified
      user.isVerified = true;
      await user.save();

      // Issue JWT authentication token
      const token = generateAuthToken(user);

      // Send welcome email in background
      mailService.sendWelcomeEmail(user.email, user.name).catch((err) => {
        console.warn(`[Welcome Email Error] ${err.message}`);
      });

      return sendSuccess(res, 200, 'Email verified successfully. Welcome to Beyond Intelligence!', {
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
      if (!user) {
        return sendError(res, 404, 'Account not found with this email.');
      }

      if (purpose === 'verification' && user.isVerified) {
        return sendError(res, 400, 'This account is already verified. Please log in.');
      }

      const otp = await otpService.createOTP(normalizedEmail, purpose);

      if (purpose === 'verification') {
        await mailService.sendVerificationOTP(normalizedEmail, user.name, otp);
      } else {
        await mailService.sendPasswordResetOTP(normalizedEmail, user.name, otp);
      }

      return sendSuccess(res, 200, 'A new 4-digit verification code has been dispatched to your email.');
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
      return sendSuccess(res, 200, 'Login successful', {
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
        // Safe message without leaking account existence
        return sendSuccess(res, 200, 'If an account exists with this email, a 4-digit password reset code has been sent.');
      }

      const otp = await otpService.createOTP(normalizedEmail, 'password_reset');
      await mailService.sendPasswordResetOTP(normalizedEmail, user.name, otp);

      return sendSuccess(res, 200, 'A 4-digit password reset code has been sent to your email.');
    } catch (error) {
      return sendError(res, 400, error.message);
    }
  }

  async verifyResetOTP(req, res, next) {
    try {
      const { email, otp } = req.body;
      const normalizedEmail = email.toLowerCase().trim();

      const result = await otpService.verifyOTP(normalizedEmail, otp, 'password_reset');
      if (!result.success) {
        return sendError(res, 400, result.message);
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

      const salt = await bcrypt.genSalt(10);
      const passwordHash = await bcrypt.hash(newPassword, salt);

      await User.updateOne({ email: decoded.email }, { passwordHash });

      // Clean up any remaining OTPs
      await OTP.deleteMany({ email: decoded.email });

      return sendSuccess(res, 200, 'Your password has been successfully reset. Please log in with your new password.');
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

