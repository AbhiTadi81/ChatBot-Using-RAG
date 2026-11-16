const validateMessageInput = (req, res, next) => {
  const { message, query } = req.body;
  const content = message || query;

  if (!content || !content.trim()) {
    return res.status(400).json({
      success: false,
      message: 'Message content or query cannot be empty'
    });
  }

  next();
};

module.exports = {
  validateMessageInput
};

