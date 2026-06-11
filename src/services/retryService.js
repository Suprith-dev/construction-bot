const RetryQueue = require('../models/RetryQueue');
const Update = require('../models/Update');
const { sendMessage: sendReply } = require('./whatsappService');
const logger = require('../utils/logger');

/**
 * Calculates exponential backoff based on the current retry count.
 * Attempt 1 -> 1 min
 * Attempt 2 -> 5 min
 * Attempt 3 -> 15 min
 * Default -> base * (5 ^ count) roughly
 */
function getNextRetryTime(currentRetryCount) {
  let delayMinutes = 1;
  if (currentRetryCount === 1) delayMinutes = 5;
  if (currentRetryCount === 2) delayMinutes = 15;
  
  return new Date(Date.now() + delayMinutes * 60 * 1000);
}

/**
 * Scans the RetryQueue for pending messages that are due for a retry.
 * Uses atomic findOneAndUpdate to prevent duplicate processing by concurrent jobs.
 */
async function processRetryQueue() {
  let hasMore = true;

  while (hasMore) {
    // 1. Atomically find and lock ONE pending message due for retry
    const job = await RetryQueue.findOneAndUpdate(
      { 
        status: 'pending', 
        nextRetryAt: { $lte: new Date() } 
      },
      { 
        $set: { status: 'processing' } 
      },
      { returnDocument: 'after', sort: { nextRetryAt: 1 } }
    );

    if (!job) {
      hasMore = false; // Queue is empty for now
      break;
    }

    const attemptNumber = job.retryCount + 1;
    logger.info(`[RetryWorker] 🔄 Processing retry attempt ${attemptNumber}/${job.maxRetries} for ${job.clientPhone}`);

    try {
      // 2. Attempt delivery
      const msgResult = await sendReply(job.clientPhone, job.message, job.mediaUrl);
      
      // 3. Success Workflow
      job.status = 'successful';
      await job.save();

      // Update the original Broadcast Update record
      await Update.findByIdAndUpdate(job.updateId, {
        $inc: { sentCount: 1, failedCount: -1 },
        $push: { 
          deliveryReports: { 
            phone: job.clientPhone, 
            sid: msgResult.sid, 
            status: 'delivered (retry)' 
          } 
        },
        $pull: { failedNumbers: job.clientPhone }
      });

      logger.info(`[RetryWorker] ✅ Retry successful for ${job.clientPhone}. SID: ${msgResult.sid}`);

    } catch (err) {
      // 4. Failure Workflow
      job.retryCount += 1;
      job.failureReason = err.message;

      if (job.retryCount >= job.maxRetries) {
        job.status = 'failed_permanently';
        logger.error(`[RetryWorker] ❌ Message permanently failed for ${job.clientPhone} after ${job.retryCount} attempts. Reason: ${err.message}`);
      } else {
        job.status = 'pending';
        job.nextRetryAt = getNextRetryTime(job.retryCount);
        logger.warn(`[RetryWorker] ⚠️ Retry ${job.retryCount} failed for ${job.clientPhone}. Next attempt at ${job.nextRetryAt.toISOString()}`);
      }

      await job.save();
    }
  }
}

module.exports = {
  processRetryQueue
};
