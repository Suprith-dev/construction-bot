const twilio = require('twilio');
const config = require('../../config/env');
const logger = require('../utils/logger');

/**
 * Middleware to validate Twilio Webhook Signatures
 * Ensures requests actually originate from Twilio.
 */
function twilioSignatureValidator(req, res, next) {
  // If we are in development and not using ngrok, skip (useful for local testing)
  if (config.env === 'development' && !req.headers['x-twilio-signature']) {
    logger.warn('Skipping Twilio signature validation (Development mode without signature header)');
    return next();
  }

  const twilioSignature = req.headers['x-twilio-signature'];
  
  if (!twilioSignature) {
    logger.error('Missing X-Twilio-Signature header');
    return res.status(401).send('Unauthorized: Missing signature');
  }

  // The URL Twilio used to send the request (must exactly match what is registered in Twilio console)
  const protocol = req.headers['x-forwarded-proto'] || req.protocol || 'https';
  const host = req.headers['x-forwarded-host'] || req.headers['host'];
  const url = `${protocol}://${host}${req.originalUrl}`;

  // The raw body parameters
  const params = req.body;

  const isValid = twilio.validateRequest(
    config.twilio.authToken,
    twilioSignature,
    url,
    params
  );

  if (!isValid) {
    logger.error(`Invalid Twilio signature for URL: ${url}`);
    return res.status(403).send('Forbidden: Invalid signature');
  }

  next();
}

module.exports = { twilioSignatureValidator };
