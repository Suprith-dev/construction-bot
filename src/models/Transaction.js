const mongoose = require('mongoose');

const transactionSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  razorpayOrderId: { type: String, required: true },
  razorpayPaymentId: { type: String },
  razorpaySignature: { type: String },
  amount: { type: Number, required: true },
  currency: { type: String, default: 'INR' },
  plan: { type: String, enum: ['premium', 'enterprise'], required: true },
  status: { type: String, enum: ['created', 'successful', 'failed', 'cancelled'], default: 'created' },
  durationMonths: { type: Number, default: 1 },
}, { timestamps: true });

transactionSchema.index({ userId: 1 });
transactionSchema.index({ razorpayOrderId: 1 });

module.exports = mongoose.model('Transaction', transactionSchema);
