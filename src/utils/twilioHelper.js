/**
 * Thin wrapper around the Twilio SDK for sending WhatsApp replies.
 */

const twilio = require('twilio');
const logger = require('./logger');
const config = require('../../config/env');

let client;

function getClient() {
  if (!client) {
    client = twilio(config.twilio.accountSid, config.twilio.authToken);
  }
  return client;
}

function formatWhatsAppNumber(phone) {
  if (!phone) return '';
  let str = phone.toString().trim();
  
  // If it already has the prefix, just ensure it's clean
  if (str.startsWith('whatsapp:')) {
    return str;
  }
  
  // Remove all non-numeric characters except +
  let clean = str.replace(/[^0-9+]/g, '');
  
  // If it starts with + but no whatsapp:
  if (clean.startsWith('+')) {
    return `whatsapp:${clean}`;
  }
  
  // If it's a 10-digit number (India fallback)
  if (clean.length === 10) {
    return `whatsapp:+91${clean}`;
  }

  // General fallback: add + and whatsapp:
  return `whatsapp:+${clean}`;
}

/**
 * Send a WhatsApp message via Twilio.
 * @param {string} to   – recipient phone number
 * @param {string} body – message text
 * @param {string} mediaUrl - optional media URL
 */
async function sendReply(to, body, mediaUrl = null) {
  try {
    const formattedTo = formatWhatsAppNumber(to);
    const payload = {
      from: config.twilio.phoneNumber,
      to: formattedTo,
      body,
    };

    if (mediaUrl) {
      payload.mediaUrl = [mediaUrl];
    }

    // EXTREME DEBUG LOGGING
    console.log('\n--- [DEBUG] Twilio Payload ---');
    console.dir(payload, { depth: null });
    console.log('------------------------------\n');

    try {
      logger.info(`[Twilio] Sending WhatsApp to ${formattedTo}...`);
      const message = await getClient().messages.create(payload);
      logger.info(`[Twilio] Success! SID: ${message.sid}${mediaUrl ? ' (with media)' : ''}`);
      return message;
    } catch (err) {
      if (mediaUrl) {
        logger.warn(`[Twilio] Media delivery failed for ${to}. Error: ${err.message}. Retrying text-only...`);
        // Fallback: Remove media and try again
        delete payload.mediaUrl;
        const retryMessage = await getClient().messages.create(payload);
        logger.info(`[Twilio] Fallback success! SID: ${retryMessage.sid} (text-only)`);
        return retryMessage;
      }
      throw err;
    }
  } catch (err) {
    logger.error(`[Twilio] CRITICAL FAILURE for ${to}: ${err.message}`);
    throw err; // Re-throw so broadcastService knows it failed
  }
}

module.exports = { sendReply };
