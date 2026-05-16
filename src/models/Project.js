const mongoose = require('mongoose');

const projectSchema = new mongoose.Schema({
  projectId: { type: String, required: true, unique: true },
  projectName: { type: String, required: true },
  location: { type: String, default: '' },
  towers: { type: Number, default: 1 },
  floors: { type: Number, default: 1 },
  completionDate: { type: Date },
  description: { type: String, default: '' },
  referenceImageUrl: { type: String }, // Relative path to reference image
  builderPhone: { type: String, required: true },
  status: { type: String, enum: ['active', 'completed', 'paused'], default: 'active' },
  clients: [{ type: String }], // Array of phone numbers
  isDeleted: { type: Boolean, default: false }
}, { timestamps: true });

// ── Indexes ─────────────────────────────────────────────
projectSchema.index({ projectId: 1 });

module.exports = mongoose.model('Project', projectSchema);
