const mongoose = require('mongoose');

const analysisSchema = new mongoose.Schema({
  projectId:  { type: String, required: true },
  imageHash:  { type: String, required: true },   // index defined below — removed inline index: true
  stage:      { type: String, required: true },
  progress:   { type: Number, required: true },
  report:     { type: String, required: true },
  imageUrl:   { type: String },
  reportText: { type: String },
  progressPercentage: { type: Number },
  currentStage:       { type: String },
  reportSent: {
    type: Boolean,
    default: false
  },
  reportSentAt: Date,
  deliveryReportSent: {
    type: Boolean,
    default: false
  },
  deliveryReportSentAt: Date,
  status: {
    type: String,
    enum: ['processing', 'completed', 'failed'],
    default: 'processing'
  }
}, { timestamps: true });

analysisSchema.pre('save', function(next) {
  if (this.report && !this.reportText) this.reportText = this.report;
  if (this.reportText && !this.report) this.report = this.reportText;

  if (this.progress !== undefined && this.progressPercentage === undefined) this.progressPercentage = this.progress;
  if (this.progressPercentage !== undefined && this.progress === undefined) this.progress = this.progressPercentage;

  if (this.stage && !this.currentStage) this.currentStage = this.stage;
  if (this.currentStage && !this.stage) this.stage = this.currentStage;
  
  next();
});

// ── Indexes ─────────────────────────────────────────────
analysisSchema.index({ projectId: 1 });
analysisSchema.index({ imageHash: 1 });

module.exports = mongoose.model('Analysis', analysisSchema);
