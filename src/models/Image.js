const mongoose = require('mongoose');

const imageSchema = new mongoose.Schema({
  projectId: { type: String, required: true },
  imageUrl: { type: String, required: true },
  analysisResult: { type: mongoose.Schema.Types.Mixed, required: true }
}, { timestamps: true });

// Create a compound index for faster lookup and potentially to handle duplicates per project
imageSchema.index({ imageUrl: 1 }, { unique: false });

module.exports = mongoose.model('Image', imageSchema);
