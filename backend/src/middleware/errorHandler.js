const env = require('../config/environment');

const errorHandler = (err, req, res, next) => {
  if (env.NODE_ENV !== 'test') {
    console.error(
      `[Error] ${req.method} ${req.originalUrl || req.url} - ${
        env.NODE_ENV === 'production' ? err.message : err.stack || err.message
      }`
    );
  }

  // CORS origin rejection
  if (err.message && err.message.startsWith('CORS Error:')) {
    return res.status(403).json({
      success: false,
      message: 'Origin not allowed by CORS policy.',
      data: null
    });
  }

  // JWT errors
  if (err.name === 'JsonWebTokenError' || err.name === 'TokenExpiredError') {
    return res.status(401).json({
      success: false,
      message: 'Invalid or expired authentication token.',
      data: null
    });
  }

  // Mongoose validation error
  if (err.name === 'ValidationError') {
    const messages = Object.values(err.errors || {}).map((val) => val.message);
    return res.status(400).json({
      success: false,
      message: messages[0] || 'Validation Error',
      errors: messages,
      data: null
    });
  }

  // Mongoose duplicate key
  if (err.code === 11000) {
    return res.status(409).json({
      success: false,
      message: 'An account with this email already exists. Please log in.',
      data: null
    });
  }

  // Multer / File Upload error
  if (err.name === 'MulterError' || (err.message && err.message.toLowerCase().includes('pdf'))) {
    return res.status(400).json({
      success: false,
      message: err.message || 'File upload error',
      data: null
    });
  }

  const statusCode = err.statusCode || err.status || 500;
  const safeMessage =
    env.NODE_ENV === 'production' && statusCode >= 500 && !err.expose
      ? 'Internal Server Error'
      : err.message || 'Internal Server Error';

  return res.status(statusCode).json({
    success: false,
    message: safeMessage,
    data: null
  });
};

module.exports = errorHandler;
