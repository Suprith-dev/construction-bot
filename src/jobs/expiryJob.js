/**
 * Expiry Job — runs daily via node-cron.
 *
 * Finds all users whose expiryDate has passed and sets them to inactive.
 * Builders and admins are exempt from auto-expiry.
 */

const User = require('../models/User');
const logger = require('../utils/logger');

async function runExpiryCheck() {
  const now = new Date();
  logger.info('⏰ Running daily expiry check...');

  try {
    const result = await User.updateMany(
      {
        status: 'active',
        role: 'client',              // Only expire clients
        expiryDate: { $lt: now },     // expiryDate in the past
      },
      { $set: { status: 'inactive' } }
    );

    const expiredCount = result.modifiedCount || 0;

    if (expiredCount > 0) {
      logger.info(`🔒 Auto-expired ${expiredCount} client(s).`);
    } else {
      logger.info('✅ No clients expired today.');
    }

    return expiredCount;
  } catch (err) {
    logger.error('❌ Expiry check failed:', err.message);
    return 0;
  }
}

module.exports = { runExpiryCheck };
