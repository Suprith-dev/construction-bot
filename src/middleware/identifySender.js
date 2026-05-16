/**
 * Sender Identification Middleware.
 *
 * Extracts the WhatsApp phone number from req.body.From,
 * looks up the User in MongoDB, and attaches it to req.user.
 *
 * If no user is found, req.user is set to null (handled downstream).
 * JOIN commands from unregistered users are allowed through.
 */

const User = require('../models/User');
const logger = require('../utils/logger');

async function identifySender(req, _res, next) {
  try {
    const from = req.body.From;

    if (!from) {
      req.user = null;
      return next();
    }

    // Normalize: Twilio already sends "whatsapp:+91..." format
    const phone = from.trim();

    const user = await User.findOne({ phone });

    if (user) {
      req.user = user;
      logger.info(`👤 Sender: ${user.name || phone} | Role: ${user.role} | Status: ${user.status} | Project: ${user.projectId}`);

      // Track last activity
      user.lastMessageAt = new Date();
      await user.save();
    } else {
      req.user = null;
      logger.info(`👤 Sender: ${phone} | Not registered`);
    }
  } catch (err) {
    logger.error('identifySender middleware error:', err.message);
    req.user = null;
  }

  next();
}

module.exports = { identifySender };
