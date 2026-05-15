const axios = require('axios');
const fs = require('fs');
const path = require('path');
const config = require('../../config/env');
const logger = require('./logger');

/**
 * Downloads an image from a URL and saves it to a local folder.
 * 
 * @param {string} url - The Twilio media URL (MediaUrl0)
 * @param {string} fileName - Destination filename (e.g., image-123.jpg)
 * @returns {Promise<string>} - The local relative path from the project root
 */
async function downloadImage(url, fileName) {
  const uploadDir = path.join(process.cwd(), 'public', 'uploads');
  
  // Ensure directory exists (redundant but safe)
  if (!fs.existsSync(uploadDir)) {
    fs.mkdirSync(uploadDir, { recursive: true });
  }

  const localPath = path.join(uploadDir, fileName);

  try {
    const response = await axios({
      url,
      method: 'GET',
      responseType: 'stream',
      auth: {
        username: config.twilio.accountSid,
        password: config.twilio.authToken,
      },
    });

    return new Promise((resolve, reject) => {
      const writer = fs.createWriteStream(localPath);
      response.data.pipe(writer);
      
      writer.on('finish', () => {
        logger.info(`Image downloaded locally: ${localPath}`);
        resolve(`public/uploads/${fileName}`);
      });
      
      writer.on('error', (err) => {
        logger.error(`WriteStream error: ${err.message}`);
        reject(err);
      });
    });
  } catch (err) {
    logger.error(`Download failed for ${url}: ${err.message}`);
    throw err;
  }
}

module.exports = { downloadImage };
