/**
 * WhatsApp Service Abstraction
 * 
 * Provides unified interfaces for sending messages/notifications.
 * Wraps Twilio by default but can be swapped with other WhatsApp Business API providers.
 */

const twilioHelper = require('../utils/twilioHelper');
const logger = require('../utils/logger');

/**
 * Send a WhatsApp text/media message.
 * 
 * @param {string} to - Recipient number
 * @param {string} body - Message body text
 * @param {string} mediaUrl - Optional media attachment URL
 * @returns {Promise<object>} Sending receipt status
 */
async function sendMessage(to, body, mediaUrl = null) {
  try {
    logger.debug(`[WhatsAppService] Sending to ${to}...`);
    const receipt = await twilioHelper.sendReply(to, body, mediaUrl);
    return receipt;
  } catch (err) {
    logger.error(`[WhatsAppService] Error sending to ${to}: ${err.message}`);
    throw err;
  }
}

module.exports = {
  sendMessage
};
