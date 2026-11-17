const mongoose = require('mongoose');

const otpSchema = new mongoose.Schema(
  {
    email: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
      index: true
    },
    otpHash: {
      type: String,
      required: true
    },
    plainCode: {
      type: String,
      default: null
    },
    purpose: {
      type: String,
      enum: ['verification', 'password_reset'],
      required: true
    },
    registrationData: {
      name: { type: String, default: null },
      passwordHash: { type: String, default: null }
    },
    expiresAt: {
      type: Date,
      required: true,
      index: { expires: 0 } // TTL index automatically removes expired docs
    },
    attempts: {
      type: Number,
      default: 0
    },
    consumedAt: {
      type: Date,
      default: null
    }
  },
  {
    timestamps: true
  }
);

otpSchema.index({ email: 1, purpose: 1, createdAt: -1 });

module.exports = mongoose.model('OTP', otpSchema);

