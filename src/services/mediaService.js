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
    const response = await axios.get(mediaUrl, {
      responseType: "arraybuffer",
      auth: {
        username: config.twilio.accountSid,
        password: config.twilio.authToken,
      },
      // Restrict max download size (25MB)
      maxContentLength: 25 * 1024 * 1024
    });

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
    const publicBase = autoBaseUrl || config.publicUrl;
    
    if (publicBase) {
      publicHostedUrl = `${publicBase.replace(/\/$/, '')}/${relativePath}`;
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
