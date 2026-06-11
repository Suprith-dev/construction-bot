const mongoose = require('mongoose');

const weeklyReportSchema = new mongoose.Schema({
  projectId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Project',
    required: true
  },
  builderId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  projectName: {
    type: String,
    required: true
  },
  weekStart: {
    type: Date,
    required: true
  },
  weekEnd: {
    type: Date,
    required: true
  },
  excelPath: {
    type: String,
    required: true
  },
  totalUpdates: {
    type: Number,
    required: true
  },
  progressStart: {
    type: Number,
    required: true
  },
  progressEnd: {
    type: Number,
    required: true
  },
  netProgress: {
    type: Number,
    required: true
  },
  generatedAt: {
    type: Date,
    default: Date.now,
    required: true
  },
  createdBy: {
    type: String,
    required: true
  }
}, {
  timestamps: true
});

// ── Indexes ─────────────────────────────────────────────
weeklyReportSchema.index({ projectId: 1 });
weeklyReportSchema.index({ builderId: 1 });
weeklyReportSchema.index({ generatedAt: 1 });

module.exports = mongoose.model('WeeklyReport', weeklyReportSchema);
