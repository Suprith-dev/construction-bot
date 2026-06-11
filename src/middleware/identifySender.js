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
    console.log('TWILIO FROM:', req.body.From);

    if (!from) {
      req.user = null;
      return next();
    }

    // Normalize: Twilio already sends "whatsapp:+91..." format
    const phone = from.trim();

    let user = await User.findOne({ phone });

    if (!user) {
      const digits = phone.replace(/\D/g, '');
      const rawNumber = digits.slice(-10);
      const withCountry = digits.startsWith('91') ? `+${digits}` : `+91${rawNumber}`;

      user = await User.findOne({
        $or: [
          { phone: rawNumber },
          { phone: withCountry },
          { phone: `whatsapp:${withCountry}` },
          { phone: new RegExp(rawNumber + '$') }
        ]
      });

      if (user) {
        logger.info(`[identifySender] Found user with alternative phone format. Normalizing to whatsapp:${withCountry}`);
        user.phone = `whatsapp:${withCountry}`;
        await user.save();
      }
    }

    logger.info('TWILIO FROM:', req.body.From);
    logger.info('USER FOUND:', user);

    if (user) {
      req.user = user;
      logger.info(`👤 Sender: ${user.name || phone} | Role: ${user.role} | Status: ${user.status} | Project: ${user.projectId}`);

      // Track last activity — use updateOne to avoid triggering mongoose deprecation warnings
      await User.updateOne({ _id: user._id }, { $set: { lastMessageAt: new Date() } });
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
