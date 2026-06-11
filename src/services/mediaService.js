const fs = require('fs');
const path = require('path');
const axios = require('axios');
const crypto = require('crypto');
const config = require('../../config/env');
const logger = require('../utils/logger');

class MediaService {
  /**
   * Securely downloads an image from Twilio
   * @param {string} mediaUrl - The Twilio media URL
   * @param {string} projectId - The associated project ID
   * @returns {Promise<{localAbsolutePath: string, publicHostedUrl: string, imageHash: string, mimeType: string}>}
   */
  static async downloadTwilioImage(mediaUrl, projectId, autoBaseUrl = '') {
    logger.info(`[MediaService] Downloading media from Twilio: ${mediaUrl}`);

    // Fetch as stream/buffer to check size and hash without loading massive files blindly into memory
    // (In a more advanced setup, we'd pipe this stream directly to S3)
    // Verify Twilio env variables are loaded correctly
    console.log('TWILIO_ACCOUNT_SID:', process.env.TWILIO_ACCOUNT_SID);
    console.log('AUTH TOKEN EXISTS:', !!process.env.TWILIO_AUTH_TOKEN);

    let finalUrl = mediaUrl;
    let useAuth = true;

    // Resolve the redirect manually to avoid forwarding Twilio Basic Auth to Amazon S3
    try {
      const redirectCheck = await axios.get(mediaUrl, {
        maxRedirects: 0,
        auth: {
          username: config.twilio.accountSid,
          password: config.twilio.authToken,
        },
        validateStatus: (status) => status === 302 || status === 301 || (status >= 200 && status < 300)
      });

      if (redirectCheck.status === 302 || redirectCheck.status === 301) {
        finalUrl = redirectCheck.headers.location;
        useAuth = false;
        logger.info(`[MediaService] Resolved Twilio redirect to S3: ${finalUrl}`);
      }
    } catch (err) {
      if (err.response && (err.response.status === 302 || err.response.status === 301)) {
        finalUrl = err.response.headers.location;
        useAuth = false;
        logger.info(`[MediaService] Resolved Twilio redirect via catch: ${finalUrl}`);
      } else {
        logger.warn(`[MediaService] Redirect check failed: ${err.message}. Trying standard fetch.`);
      }
    }

    const axiosOptions = {
      responseType: "arraybuffer",
      maxContentLength: 25 * 1024 * 1024
    };

    if (useAuth) {
      axiosOptions.auth = {
        username: config.twilio.accountSid,
        password: config.twilio.authToken,
      };
    }

    const response = await axios.get(finalUrl, axiosOptions);

    const mimeType = response.headers["content-type"] || "image/jpeg";
    const imageBuffer = Buffer.from(response.data);

    // Hash for duplicate detection
    const imageHash = crypto.createHash('sha256').update(imageBuffer).digest('hex');

    // Generate unique secure filename
    const timestamp = Date.now();
    const ext = mimeType === 'image/png' ? '.png' : mimeType === 'image/webp' ? '.webp' : '.jpg';
    const fileName = `site-${projectId}-${timestamp}${ext}`;

    // Define paths
    const uploadDir = path.join(process.cwd(), 'public', 'uploads', 'whatsapp-media');
    
    // Ensure directory exists
    if (!fs.existsSync(uploadDir)) {
      fs.mkdirSync(uploadDir, { recursive: true });
    }

    const localAbsolutePath = path.join(uploadDir, fileName);
    
    // Write to disk (Future: upload to S3 here)
    fs.writeFileSync(localAbsolutePath, imageBuffer);
    logger.info(`[MediaService] Media saved locally: ${localAbsolutePath}`);

    const relativePath = `public/uploads/whatsapp-media/${fileName}`;
    let publicHostedUrl = null;
    const publicBase = config.publicUrl || autoBaseUrl;
    
    if (publicBase) {
      publicHostedUrl = `${publicBase.replace(/\/$/, '')}/${relativePath}`;
      if (publicHostedUrl.includes('ngrok-free.app')) {
        publicHostedUrl += '?ngrok-skip-browser-warning=1';
      }
    }

    return {
      localAbsolutePath,
      publicHostedUrl,
      imageHash,
      mimeType,
      imageBuffer // Pass buffer down so Gemini can use it immediately without re-reading
    };
  }
}

module.exports = MediaService;
