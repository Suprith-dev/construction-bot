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
  ownerPhone: { type: String, required: true },  // whatsapp:+91XXXXXXXXXX of builder who created it
  adminPhones: [{ type: String }],               // additional admins
  builders: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
  status: {
    type: String,
    enum: ['ACTIVE', 'ARCHIVED'],
    default: 'ACTIVE'
  },
  archivedAt: Date,
  archivedBy: String,
  clients: [{ type: String }], // Array of phone numbers
  isDeleted: { type: Boolean, default: false }
}, { timestamps: true });

// ── Indexes ─────────────────────────────────────────────
// projectId index is created automatically by unique: true — do NOT add it again

module.exports = mongoose.model('Project', projectSchema);
