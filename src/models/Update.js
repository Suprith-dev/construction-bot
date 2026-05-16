const mongoose = require('mongoose');

const updateSchema = new mongoose.Schema({
  projectId:     { type: String, required: true, index: true },
  senderPhone:   { type: String, required: true },
  message:       { type: String, required: true },
  imageUrl:      { type: String, default: null },
  sentCount:     { type: Number, default: 0 },
  failedCount:   { type: Number, default: 0 },
  failedNumbers: [{ type: String }],
  deliveryReports: [{
    phone: String,
    sid: String,
    status: { type: String, default: 'queued' }
  }],
}, { timestamps: true });

// ── Indexes ─────────────────────────────────────────────
updateSchema.index({ projectId: 1 });

module.exports = mongoose.model('Update', updateSchema);
