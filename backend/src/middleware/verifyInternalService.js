const crypto = require('crypto');
const env = require('../config/environment');

const verifyInternalService = (req, res, next) => {
  const provided = req.get('x-service-secret') || '';
  const expected = env.AI_SERVICE_SECRET || '';
  if (!expected) {
    return res.status(503).json({
      success: false,
      message: 'Internal service authentication is not configured.'
    });
  }

  const providedBuffer = Buffer.from(provided);
  const expectedBuffer = Buffer.from(expected);
  if (
    providedBuffer.length !== expectedBuffer.length ||
    !crypto.timingSafeEqual(providedBuffer, expectedBuffer)
  ) {
    return res.status(401).json({ success: false, message: 'Unauthorized service request.' });
  }
  return next();
};

module.exports = verifyInternalService;
