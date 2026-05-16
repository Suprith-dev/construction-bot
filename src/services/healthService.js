const mongoose = require('mongoose');
const fs = require('fs');
const path = require('path');
const RetryQueue = require('../models/RetryQueue');

/**
 * Maps Mongoose readyState integer to a readable string.
 */
function getDatabaseStatus() {
  const states = {
    0: 'disconnected',
    1: 'connected',
    2: 'connecting',
    3: 'disconnecting',
    99: 'uninitialized',
  };
  const stateCode = mongoose.connection.readyState;
  return states[stateCode] || 'unknown';
}

/**
 * Checks if the uploads directory is writable.
 */
async function checkUploadsDirectory() {
  const uploadsPath = path.join(process.cwd(), 'uploads');
  try {
    // If it doesn't exist, we assume the system is fine but hasn't created it yet.
    // If it does exist, we verify we have write access.
    if (fs.existsSync(uploadsPath)) {
      await fs.promises.access(uploadsPath, fs.constants.W_OK);
    }
    return 'writable';
  } catch (err) {
    return `unwritable (${err.code})`;
  }
}

/**
 * Checks the size of the pending retry queue to detect stalls.
 */
async function getQueueStatus() {
  try {
    const pendingCount = await RetryQueue.countDocuments({ status: 'pending' });
    return {
      status: 'active',
      pendingRetries: pendingCount
    };
  } catch (err) {
    return {
      status: 'error',
      error: err.message
    };
  }
}

/**
 * Aggregates all external dependencies status.
 */
async function checkDependencies() {
  const dbStatus = getDatabaseStatus();
  const uploadsStatus = await checkUploadsDirectory();
  const queueStatus = await getQueueStatus();

  const isHealthy = dbStatus === 'connected' && 
                    uploadsStatus === 'writable' && 
                    queueStatus.status !== 'error';

  return {
    isHealthy,
    database: { status: dbStatus },
    uploads: { status: uploadsStatus },
    queue: queueStatus
  };
}

module.exports = {
  checkDependencies,
  getDatabaseStatus
};
