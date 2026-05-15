const User = require('../models/User');
const logger = require('../utils/logger');

/**
 * MOCK Subscription Purchase Endpoint
 * POST /api/subscription/purchase
 * 
 * Body: { plan: 'premium' | 'enterprise', durationMonths: 1 }
 * 
 * Simulates a payment gateway response and activates the subscription.
 */
async function purchaseSubscription(req, res) {
  try {
    const { plan, durationMonths = 1 } = req.body;
    const user = req.user;

    if (!['premium', 'enterprise'].includes(plan)) {
      return res.status(400).json({ success: false, error: 'Invalid plan selected.' });
    }

    if (!['builder', 'builder_admin', 'admin', 'super_admin'].includes(user.role)) {
      return res.status(403).json({ success: false, error: 'Only builders can purchase subscriptions.' });
    }

    // --- MOCK PAYMENT PROCESSING ---
    logger.subscriptions.info(`[Subscription] Processing mock payment for ${user.phone} for ${plan} plan.`);
    const paymentSuccess = true; // Assume payment succeeds

    if (!paymentSuccess) {
      user.paymentStatus = 'failed';
      await user.save();
      return res.status(400).json({ success: false, error: 'Payment failed.' });
    }
    // -------------------------------

    const now = new Date();
    const endDate = new Date(now.getTime() + durationMonths * 30 * 24 * 60 * 60 * 1000);

    user.subscriptionStatus = 'active';
    user.subscriptionPlan = plan;
    user.subscriptionStartDate = now;
    user.subscriptionEndDate = endDate;
    user.isPremiumActive = true;
    user.uploadAccess = true;
    user.paymentStatus = 'paid';

    await user.save();

    logger.subscriptions.info(`[Subscription] ✅ Subscription activated for ${user.phone}. Plan: ${plan}, Expires: ${endDate.toDateString()}`);

    return res.status(200).json({
      success: true,
      message: 'Subscription activated successfully.',
      subscription: {
        plan: user.subscriptionPlan,
        status: user.subscriptionStatus,
        startDate: user.subscriptionStartDate,
        endDate: user.subscriptionEndDate,
        uploadAccess: user.uploadAccess
      }
    });

  } catch (err) {
    logger.subscriptions.error(`[Subscription] Purchase failed: ${err.message}`);
    return res.status(500).json({ success: false, error: 'Internal server error processing subscription.' });
  }
}

/**
 * Get Subscription Status Endpoint
 * GET /api/subscription/status
 */
async function getSubscriptionStatus(req, res) {
  try {
    const user = req.user;
    
    let daysRemaining = 0;
    if (user.trialEndDate) {
      const now = new Date();
      const end = new Date(user.trialEndDate);
      daysRemaining = Math.max(0, Math.ceil((end - now) / (1000 * 60 * 60 * 24)));
    }

    return res.status(200).json({
      success: true,
      subscription: {
        trialStartDate: user.trialStartDate,
        trialEndDate: user.trialEndDate,
        subscriptionStatus: user.subscriptionStatus,
        subscriptionPlan: user.subscriptionPlan,
        subscriptionStartDate: user.subscriptionStartDate,
        subscriptionEndDate: user.subscriptionEndDate,
        isPremiumActive: user.isPremiumActive,
        uploadAccess: user.uploadAccess,
        paymentStatus: user.paymentStatus,
        daysRemaining
      }
    });
  } catch (err) {
    logger.subscriptions.error(`[Subscription] Status check failed: ${err.message}`);
    return res.status(500).json({ success: false, error: 'Internal server error.' });
  }
}

/**
 * Cancel Subscription Endpoint
 * POST /api/subscription/cancel
 */
async function cancelSubscription(req, res) {
  try {
    const user = req.user;

    if (user.subscriptionStatus !== 'active' && user.subscriptionStatus !== 'trialing') {
      return res.status(400).json({ success: false, error: 'No active subscription to cancel.' });
    }

    // Update user subscription status
    user.subscriptionStatus = 'cancelled';
    user.isPremiumActive = false;
    user.uploadAccess = false;
    
    await user.save();

    logger.subscriptions?.info(`[Subscription] 🛑 Subscription cancelled for ${user.phone}`);

    return res.status(200).json({
      success: true,
      message: 'Subscription cancelled successfully.',
      subscription: {
        subscriptionStatus: user.subscriptionStatus,
        isPremiumActive: user.isPremiumActive,
        uploadAccess: user.uploadAccess
      }
    });

  } catch (err) {
    logger.subscriptions?.error(`[Subscription] Cancel failed: ${err.message}`);
    return res.status(500).json({ success: false, error: 'Internal server error processing cancellation.' });
  }
}

module.exports = { purchaseSubscription, getSubscriptionStatus, cancelSubscription };
