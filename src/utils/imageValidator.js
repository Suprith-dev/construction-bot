/**
 * Validates incoming Twilio media payloads.
 */

const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/jpg'];

/**
 * @param {string} contentType – MIME type from Twilio (MediaContentType0)
 * @returns {boolean}
 */
function isValidImageType(contentType) {
  if (!contentType) return false;
  return ALLOWED_TYPES.includes(contentType.toLowerCase().trim());
}

/**
 * @param {string|number} numMedia – NumMedia field from Twilio body
 * @returns {boolean}
 */
function hasMedia(numMedia) {
  return parseInt(numMedia, 10) > 0;
}

module.exports = { isValidImageType, hasMedia };
