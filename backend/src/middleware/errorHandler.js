const errorHandler = (err, req, res, next) => {
  if (process.env.NODE_ENV !== 'test') {
    console.error(`[Error] ${req.method} ${req.url} - ${err.stack || err.message}`);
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
  res.status(statusCode).json({
    success: false,
    message: err.message || 'Internal Server Error',
    data: null
  });
};

module.exports = errorHandler;
