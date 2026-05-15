const logger = require('../utils/logger');
const { processRetryQueue } = require('../services/retryService');

let isRunning = false;

/**
 * Runs the retry check queue safely.
 * Uses an `isRunning` lock to prevent overlapping runs if a queue takes longer than the interval.
 */
async function runRetryCheck() {
  if (isRunning) return;

  isRunning = true;
  try {
    await processRetryQueue();
  } catch (err) {
    logger.error(`[RetryJob] ❌ Error processing retry queue: ${err.message}`);
  } finally {
    isRunning = false;
  }
}

module.exports = {
  runRetryCheck
};
