const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const OTP = require('../models/OTP');
const env = require('../config/environment');

class OTPService {
  /**
   * Generates a 4-digit cryptographically secure OTP, hashes it,
   * invalidates existing codes, and persists it.
   */
  async createOTP(email, purpose, registrationData = null) {
    const normalizedEmail = email.toLowerCase().trim();

    // 1. Check cooldown: Has an OTP been generated in the last X seconds?
    const recentOTP = await OTP.findOne({
      email: normalizedEmail,
      purpose,
      consumedAt: null
    }).sort({ createdAt: -1 });

    if (recentOTP) {
      const secondsSinceCreation = Math.floor((Date.now() - new Date(recentOTP.createdAt).getTime()) / 1000);
      if (secondsSinceCreation < env.OTP_RESEND_COOLDOWN_SECONDS) {
        const remaining = env.OTP_RESEND_COOLDOWN_SECONDS - secondsSinceCreation;
        throw new Error(`Please wait ${remaining} seconds before requesting a new code.`);
      }
    }

    // 2. Invalidate previous unconsumed OTPs for this email and purpose
    await OTP.deleteMany({
      email: normalizedEmail,
      purpose,
      consumedAt: null
    });

    // 3. Generate 4-digit numeric OTP (1000 - 9999)
    const plainOTP = crypto.randomInt(1000, 10000).toString();

    // 4. Hash OTP with bcrypt
    const salt = await bcrypt.genSalt(10);
    const otpHash = await bcrypt.hash(plainOTP, salt);

    // 5. Calculate expiration time (default 5 minutes)
    const expiresAt = new Date(Date.now() + env.OTP_EXPIRY_MINUTES * 60 * 1000);

    const otpDoc = await OTP.create({
      email: normalizedEmail,
      otpHash,
      plainCode: env.NODE_ENV === 'development' ? plainOTP : null,
      purpose,
      registrationData: registrationData || (recentOTP ? recentOTP.registrationData : null),
      expiresAt,
      attempts: 0
    });

    return plainOTP;
  }

  /**
   * Verifies the 4-digit code atomically.
   */
  async verifyOTP(email, enteredOTP, purpose) {
    const normalizedEmail = email.toLowerCase().trim();

    // Find the latest active OTP for this email and purpose
    const otpDoc = await OTP.findOne({
      email: normalizedEmail,
      purpose,
      consumedAt: null
    }).sort({ createdAt: -1 });

    if (!otpDoc) {
      return { success: false, statusCode: 400, message: 'Invalid OTP. Please try again.' };
    }

    // Check expiration
    if (new Date() > otpDoc.expiresAt) {
      await OTP.deleteOne({ _id: otpDoc._id });
      return { success: false, statusCode: 400, message: 'OTP expired. Request a new OTP.' };
    }

    // Check attempt limits
    if (otpDoc.attempts >= env.MAX_OTP_ATTEMPTS) {
      await OTP.deleteOne({ _id: otpDoc._id });
      return {
        success: false,
        statusCode: 429,
        message: 'Maximum verification attempts exceeded. Request a new OTP.'
      };
    }

    // Increment attempt counter
    otpDoc.attempts += 1;
    await otpDoc.save();

    // Compare entered code with stored hash
    const isMatch = await bcrypt.compare(enteredOTP.toString().trim(), otpDoc.otpHash);
    if (!isMatch) {
      return {
        success: false,
        statusCode: 400,
        message: 'Invalid OTP. Please try again.'
      };
    }

    // Atomically mark OTP as consumed to prevent reuse
    otpDoc.consumedAt = new Date();
    await otpDoc.save();

    return { success: true, otpDoc };
  }
}

module.exports = new OTPService();

