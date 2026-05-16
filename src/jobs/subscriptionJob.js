/**
 * Subscription Job — runs daily via node-cron.
 *
 * Checks all builders/admins for:
 * 1. Expired Free Trials (trialEndDate < now)
 * 2. Expired Subscriptions (subscriptionEndDate < now)
 *
 * Restricts uploadAccess and updates subscriptionStatus.
 */

const User = require('../models/User');
const logger = require('../utils/logger');

async function runSubscriptionCheck() {
  const now = new Date();
  logger.info('⏰ Running daily subscription & trial expiry check...');

  try {
    // 1. Check Expired Trials
    const trialResult = await User.updateMany(
      {
        role: { $in: ['builder', 'builder_admin', 'admin', 'super_admin'] },
        subscriptionStatus: 'trialing',
        trialEndDate: { $lt: now }
      },
      {
        $set: {
          subscriptionStatus: 'expired',
          uploadAccess: false,
          isPremiumActive: false
        }
      }
    );

    if (trialResult.modifiedCount > 0) {
      logger.info(`🔒 Auto-expired ${trialResult.modifiedCount} free trial(s). Access restricted.`);
    }

    // 2. Check Expired Subscriptions
    const subResult = await User.updateMany(
      {
        role: { $in: ['builder', 'builder_admin', 'admin', 'super_admin'] },
        subscriptionStatus: 'active',
        subscriptionEndDate: { $lt: now }
      },
      {
        $set: {
          subscriptionStatus: 'expired',
          uploadAccess: false,
          isPremiumActive: false
        }
      }
    );

    if (subResult.modifiedCount > 0) {
      logger.info(`🔒 Auto-expired ${subResult.modifiedCount} subscription(s). Access restricted.`);
    }

    if (trialResult.modifiedCount === 0 && subResult.modifiedCount === 0) {
      logger.info('✅ No trials or subscriptions expired today.');
    }

    return {
      trialsExpired: trialResult.modifiedCount,
      subscriptionsExpired: subResult.modifiedCount
    };
  } catch (err) {
    logger.error('❌ Subscription check failed:', err.message);
    return null;
  }
}

module.exports = { runSubscriptionCheck };
