/**
 * Broadcast Service — sends updates to all active clients in a project.
 *
 * Features:
 * - Fetches active clients from MongoDB
 * - Sends messages individually (continues even if some fail)
 * - Tracks delivery and failure counts
 * - Saves an Update record for audit trail
 */

const User = require('../models/User');
const Update = require('../models/Update');
const RetryQueue = require('../models/RetryQueue');
const { sendReply } = require('../utils/twilioHelper');
const logger = require('../utils/logger');

/**
 * Broadcasts a message to all active clients within a specific project.
 *
 * @param {string} projectId   - The project to broadcast to
 * @param {string} senderPhone - The builder/admin who triggered the broadcast
 * @param {string} message     - The formatted report text
 * @param {string} mediaUrl    - Optional public URL of the site photo
 * @returns {Object} { sentCount, failedCount, totalClients, failedNumbers }
 */
async function sendToProject(projectId, senderPhone, message, mediaUrl = null) {
  // 1. Fetch active clients in this project
  const activeClients = await User.find({
    projectId,
    role: 'client',
    status: 'active',
    isDeleted: false
  }).lean();

  logger.info(`📡 Broadcasting to project ${projectId}`);
  logger.info(`   Active clients found: ${activeClients.length}`);

  if (activeClients.length === 0) {
    logger.info('   No active clients to broadcast to. Skipping.');
    const update = await Update.create({
      projectId,
      senderPhone,
      message,
      imageUrl: mediaUrl,
      sentCount: 0,
      failedCount: 0,
      failedNumbers: [],
      status: 'completed' // Assume we add a status field mentally, or just leave it
    });
    return { sentCount: 0, failedCount: 0, totalClients: 0, failedNumbers: [] };
  }

  // 2. Save Initial Update Record
  const updateRecord = await Update.create({
    projectId,
    senderPhone,
    message,
    imageUrl: mediaUrl,
    sentCount: 0,
    failedCount: 0,
    failedNumbers: [],
  });

  // 3. Fire and Forget Background Processing
  // We do not await this function so the Webhook controller can return immediately
  processBroadcastInBackground(updateRecord._id, activeClients, message, mediaUrl).catch(err => {
    logger.error(`[Broadcast] Background job failed: ${err.message}`);
  });

  // Return immediately
  return { 
    sentCount: 0, 
    failedCount: 0, 
    totalClients: activeClients.length, 
    failedNumbers: [],
    message: 'Broadcast started in background'
  };
}

/**
 * Processes messages in batches to respect Twilio Rate Limits
 */
async function processBroadcastInBackground(updateId, clients, message, mediaUrl) {
  const BATCH_SIZE = 20; // Twilio limits vary, 20 concurrent is safe for small-medium apps
  const DELAY_MS = 500;  // 500ms delay between batches

  let sentCount = 0;
  let failedCount = 0;
  const failedNumbers = [];
  const deliveryReports = [];

  for (let i = 0; i < clients.length; i += BATCH_SIZE) {
    const batch = clients.slice(i, i + BATCH_SIZE);
    
    // Process batch concurrently
    const batchResults = await Promise.allSettled(
      batch.map(client => 
        sendReply(client.phone, message, mediaUrl)
          .then(msg => ({ client, msg }))
          .catch(err => { 
            err.client = client; 
            throw err; 
          })
      )
    );

    // Tally results
    for (const result of batchResults) {
      if (result.status === 'fulfilled') {
        sentCount++;
        const phone = result.value.client.phone;
        const sid = result.value.msg.sid;
        const status = result.value.msg.status;
        deliveryReports.push({ phone, sid, status });
        logger.info(`[Delivery] ✅ Message sent successfully to ${phone} - SID: ${sid}`);
      } else {
        failedCount++;
        const phone = result.reason ? result.reason.clientPhone : 'unknown'; // fallback
        // We actually map { client, msg } on success, on failure we might just get an Error.
        // Let's ensure sendReply errors are enriched. Wait, we can't easily extract client from result.reason unless we wrap it in the catch block inside the map.
        // Let's look at how the map is defined: 
        // batch.map(client => sendReply(client.phone, message, mediaUrl).then(msg => ({ client, msg })).catch(err => { err.client = client; throw err; }))
        const client = result.reason.client;
        if (client) {
          failedNumbers.push(client.phone);
          
          // Enqueue for retry (+1 minute for attempt 1)
          const nextRetryAt = new Date(Date.now() + 60 * 1000);
          await RetryQueue.create({
            updateId,
            projectId: client.projectId,
            clientPhone: client.phone,
            message,
            mediaUrl,
            failureReason: result.reason.message,
            nextRetryAt,
            status: 'pending'
          });
          logger.error(`[Delivery] ❌ Message failed to ${client.phone}. Queued for retry. Reason: ${result.reason.message}`);
        } else {
           logger.error(`[Delivery] ❌ Message failed - Reason: ${result.reason.message}`);
        }
      }
    }

    // Delay between batches to prevent Twilio HTTP 429 Too Many Requests
    if (i + BATCH_SIZE < clients.length) {
      await new Promise(resolve => setTimeout(resolve, DELAY_MS));
    }
  }

  // 4. Update the DB record with final tally
  await Update.findByIdAndUpdate(updateId, {
    sentCount,
    failedCount,
    failedNumbers,
    deliveryReports
  });

  logger.info(`📊 Broadcast [${updateId}] finished: ${sentCount} delivered, ${failedCount} failed.`);
}

async function sendSingleUpdate(clientId, message) {
  const client = await User.findById(clientId);
  if (!client) throw new Error('Client not found');

  logger.info(`📡 Sending test message to ${client.phone}`);
  await sendReply(client.phone, message);
  return { success: true };
}

module.exports = { sendToProject, sendSingleUpdate };
