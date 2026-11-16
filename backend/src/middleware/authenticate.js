const { verifyAuthToken } = require('../utils/tokenUtils');
const User = require('../models/User');
const { sendError } = require('../utils/responseUtils');

const authenticate = async (req, res, next) => {
  try {
    let token = null;

    if (req.headers.authorization && req.headers.authorization.startsWith('Bearer ')) {
      token = req.headers.authorization.split(' ')[1];
    } else if (req.query && req.query.token) {
      token = req.query.token;
    }

    if (!token) {
      return sendError(res, 401, 'Authentication token required');
    }

    const decoded = verifyAuthToken(token);
    if (!decoded || !decoded.userId) {
      return sendError(res, 401, 'Invalid or expired authentication token');
    }

    const user = await User.findById(decoded.userId);
    if (!user) {
      return sendError(res, 401, 'User account not found');
    }

    if (!user.isVerified) {
      return sendError(res, 403, 'Account is not verified. Please verify your email.');
    }

    req.user = user;
    next();
  } catch (error) {
    return sendError(res, 401, 'Authentication failed');
  }
};

module.exports = authenticate;

