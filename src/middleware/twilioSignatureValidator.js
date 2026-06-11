const twilio = require('twilio');
const config = require('../../config/env');
const logger = require('../utils/logger');

function twilioSignatureValidator(req, res, next) {
  // In development mode: skip validation entirely so ngrok testing works
  if (config.env !== 'production') {
    logger.warn('[TwilioSignature] Skipping signature validation (non-production mode)');
    return next();
  }

  const twilioSignature = req.headers['x-twilio-signature'];

  if (!twilioSignature) {
    logger.error('[TwilioSignature] Missing X-Twilio-Signature header');
    return res.status(401).send('Unauthorized: Missing signature');
  }

  // Build the exact URL Twilio used — must match the URL registered in Twilio console
  const protocol = req.headers['x-forwarded-proto'] || req.protocol || 'https';
  const host = req.headers['x-forwarded-host'] || req.headers['host'];
  const url = `${protocol}://${host}${req.originalUrl}`;

  const isValid = twilio.validateRequest(
    config.twilio.authToken,
    twilioSignature,
    url,
    req.body
  );

  if (!isValid) {
    logger.error(`[TwilioSignature] Invalid signature for URL: ${url}`);
    return res.status(403).send('Forbidden: Invalid signature');
  }

  next();
}

module.exports = { twilioSignatureValidator };
