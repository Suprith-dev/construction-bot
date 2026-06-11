const RetryQueue = require('../models/RetryQueue');
const asyncHandler = require('../middleware/asyncHandler');

/**
 * Get all retry queue items
 */
const getRetryQueue = asyncHandler(async (req, res) => {
  const page = parseInt(req.query.page) || 1;
  const limit = parseInt(req.query.limit) || 50;
  const skip = (page - 1) * limit;

  const [items, total] = await Promise.all([
    RetryQueue.find()
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    RetryQueue.countDocuments()
  ]);

  res.json({
    success: true,
    items,
    total,
    totalPages: Math.ceil(total / limit)
  });
});

/**
 * Manually trigger a retry for a permanently failed item
 */
const triggerRetry = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const item = await RetryQueue.findById(id);

  if (!item) {
    return res.status(404).json({ success: false, error: 'Retry item not found' });
  }

  // Reset counters to allow it to be picked up by the chron job immediately
  item.status = 'pending';
  item.retryCount = 0;
  item.nextRetryAt = new Date();
  await item.save();

  res.json({ success: true, message: 'Message queued for manual retry' });
});

module.exports = {
  getRetryQueue,
  triggerRetry
};
