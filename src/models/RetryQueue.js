const mongoose = require('mongoose');

const retryQueueSchema = new mongoose.Schema({
  updateId: { type: mongoose.Schema.Types.ObjectId, ref: 'Update', required: true },
  projectId: { type: String, required: true },
  clientPhone: { type: String, required: true },
  message: { type: String, required: true },
  mediaUrl: { type: String, default: null },
  retryCount: { type: Number, default: 0 },
  maxRetries: { type: Number, default: 3 },
  failureReason: { type: String },
  nextRetryAt: { type: Date, required: true },
  status: { 
    type: String, 
    enum: ['pending', 'processing', 'successful', 'failed_permanently'], 
    default: 'pending' 
  }
}, { timestamps: true });

// ── Indexes for fast queue polling ──────────────────────────────────
retryQueueSchema.index({ status: 1, nextRetryAt: 1 });

module.exports = mongoose.model('RetryQueue', retryQueueSchema);
