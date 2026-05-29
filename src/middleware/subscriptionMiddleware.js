const logger = require('../utils/logger');

/**
 * Middleware to check if the user has an active free trial or an active subscription.
 * Allows access if:
 * 1. User is not a builder/admin (middleware only targets builders)
 * 2. uploadAccess is true
 * 
 * If blocked, returns a 403 Forbidden with a clear message.
 */
const checkUploadAccess = (req, res, next) => {
  const user = req.user;
  
  if (!user) {
    return res.status(401).json({ success: false, error: 'Unauthorized: No user found' });
  }

  // Only builders/admins are subject to subscription checks for uploads
  if (!['builder', 'builder_admin', 'admin', 'super_admin'].includes(user.role)) {
    return next();
  }

  // If uploadAccess is explicitly disabled (via cron job expiring their trial/sub)
  if (user.uploadAccess === false) {
    logger.warn(`[Subscription] Blocked upload attempt by ${user.phone} - Access Expired`);
    return res.status(403).json({
      success: false,
      error: 'FREE_TRIAL_EXPIRED',
      message: 'Free trial expired. Please purchase a subscription plan to continue using upload services.'
    });
  }

  // Fallback: Check if trial or subscription is expired but cron hasn't caught it yet
  const now = new Date();
  if (user.subscriptionStatus === 'trialing' && user.trialEndDate && user.trialEndDate < now) {
    logger.warn(`[Subscription] Blocked upload attempt by ${user.phone} - Trial End Date Passed`);
    return res.status(403).json({
      success: false,
      error: 'FREE_TRIAL_EXPIRED',
      message: 'Free trial expired. Please purchase a subscription plan to continue using upload services.'
    });
  }

  if (user.subscriptionStatus === 'expired' || 
     (user.subscriptionStatus === 'active' && user.subscriptionEndDate && user.subscriptionEndDate < now)) {
    logger.warn(`[Subscription] Blocked upload attempt by ${user.phone} - Subscription Expired`);
    return res.status(403).json({
      success: false,
      error: 'SUBSCRIPTION_EXPIRED',
      message: 'Subscription expired. Please renew your plan to continue using upload services.'
    });
  }

  next();
};

module.exports = { checkUploadAccess };
