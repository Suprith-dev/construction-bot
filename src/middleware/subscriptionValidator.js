const logger = require('../utils/logger');
const { sendMessage: sendReply } = require('../services/whatsappService');
const { hasMedia } = require('../utils/imageValidator');
const { BRAND_NAME } = require('../../config/constants');

/**
 * Validates if the user is allowed to upload images based on their role and subscription status.
 */
async function subscriptionValidator(req, res, next) {
  const { NumMedia, From } = req.body;
  const user = req.user;

  // We only enforce this on media uploads
  if (!hasMedia(NumMedia)) {
    return next();
  }

  // 1. Must be registered
  if (!user) {
    await sendReply(From, `Sorry, you are not registered yet. 👷\n\nTo join a project as a client, please send:\n*JOIN <PROJECT_CODE>*`);
    return res.status(200).send('<Response></Response>');
  }

  // 2. Must be a builder or admin to upload images
  if (user.role !== 'builder' && user.role !== 'admin' && user.role !== 'super_admin') {
    await sendReply(From, `Only project builders can upload site images for analysis to ${BRAND_NAME}.`);
    return res.status(200).send('<Response></Response>');
  }

  // 3. Subscription Rules
  const now = new Date();
  let isSubscriptionValid = true;

  if (user.uploadAccess === false) {
    isSubscriptionValid = false;
  } else if (user.subscriptionStatus === 'trialing' && user.trialEndDate && user.trialEndDate < now) {
    isSubscriptionValid = false;
  } else if (user.subscriptionStatus === 'expired' || 
            (user.subscriptionStatus === 'active' && user.subscriptionEndDate && user.subscriptionEndDate < now)) {
    isSubscriptionValid = false;
  }

  if (!isSubscriptionValid) {
    logger.warn(`[Subscription] Webhook upload blocked for ${From} - Subscription Expired`);
    await sendReply(From, `⚠️ *Access Restricted*\n\nYour free trial or subscription has expired. Please upgrade your subscription plan to continue processing site images.\n\nReply with *STATUS* to view your account details.`);
    return res.status(200).send('<Response></Response>');
  }

  // If we made it here, they have active access
  next();
}

module.exports = { subscriptionValidator };
