const jwt = require('jsonwebtoken');
const env = require('../config/environment');

const generateAuthToken = (user) => {
  return jwt.sign(
    {
      userId: user._id,
      email: user.email,
      role: user.role
    },
    env.JWT_SECRET,
    { expiresIn: env.JWT_EXPIRES_IN }
  );
};

const verifyAuthToken = (token) => {
  try {
    return jwt.verify(token, env.JWT_SECRET);
  } catch (error) {
    return null;
  }
};

const generateResetToken = (email) => {
  return jwt.sign(
    { email, purpose: 'password_reset_authorized' },
    env.RESET_TOKEN_SECRET,
    { expiresIn: '15m' }
  );
};

const verifyResetToken = (token) => {
  try {
    return jwt.verify(token, env.RESET_TOKEN_SECRET);
  } catch (error) {
    return null;
  }
};

module.exports = {
  generateAuthToken,
  verifyAuthToken,
  generateResetToken,
  verifyResetToken
};

