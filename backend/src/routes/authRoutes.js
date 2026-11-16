const express = require('express');
const router = express.Router();
const authController = require('../controllers/authController');
const authenticate = require('../middleware/authenticate');
const { authLimiter, otpLimiter } = require('../middleware/rateLimiter');
const {
  validateRegistration,
  validateLogin,
  validateOTPInput
} = require('../validators/authValidator');

// Public auth routes
router.post('/register', authLimiter, validateRegistration, authController.register);
router.post('/verify-otp', otpLimiter, validateOTPInput, authController.verifyOTP);
router.post('/resend-otp', otpLimiter, authController.resendOTP);
router.post('/login', authLimiter, validateLogin, authController.login);
router.post('/forgot-password', otpLimiter, authController.forgotPassword);
router.post('/verify-reset-otp', otpLimiter, validateOTPInput, authController.verifyResetOTP);
router.post('/reset-password', authLimiter, authController.resetPassword);

// Protected auth routes
router.get('/me', authenticate, authController.getMe);
router.post('/logout', authenticate, authController.logout);

module.exports = router;

