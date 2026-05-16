const mongoose = require('mongoose');

const analysisSchema = new mongoose.Schema({
  projectId:  { type: String, required: true },
  imageHash:  { type: String, required: true, index: true },
  stage:      { type: String, required: true },
  progress:   { type: Number, required: true },
  report:     { type: String, required: true },
}, { timestamps: true });

// ── Indexes ─────────────────────────────────────────────
analysisSchema.index({ projectId: 1 });
analysisSchema.index({ imageHash: 1 });

module.exports = mongoose.model('Analysis', analysisSchema);
