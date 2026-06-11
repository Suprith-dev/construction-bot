const mongoose = require('mongoose');

const userSchema = new mongoose.Schema({
  phone:         { type: String, required: true, unique: true },
  email:         { type: String, unique: true, sparse: true, lowercase: true },
  password:      { type: String }, // Hashed password
  mustChangePassword: { type: Boolean, default: false },
  name:          { type: String, default: '' },
  companyName:   { type: String, default: '' },
  flatNo:        { type: String, default: '' },
  role:          { type: String, enum: ['SUPER_ADMIN', 'BUILDER', 'CLIENT', 'super_admin', 'admin', 'builder_admin', 'builder', 'staff', 'client'], required: true },
  projectId:     { type: String }, // Optional for super_admin
  assignedProjects: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Project' }],
  status:        { type: String, enum: ['active', 'inactive'], default: 'active' },
  joinedAt:      { type: Date, default: Date.now },
  expiryDate:    { type: Date },
  otpCode:       { type: String },
  otpExpiry:     { type: Date },
  otpAttempts:   { type: Number, default: 0 },
  lastMessageAt: { type: Date },
  isDeleted:     { type: Boolean, default: false },
  deletedAt:     { type: Date },

  // ── Subscription & Free Trial Fields ──────────────────────
  trialStartDate:        { type: Date },
  trialEndDate:          { type: Date },
  plan:                  { type: String, enum: ['Starter', 'Professional', 'Enterprise', 'free'], default: 'free' },
  billingCycle:          { type: String, enum: ['monthly', 'yearly', 'none'], default: 'none' },
  subscriptionStatus:    { type: String, enum: ['trialing', 'active', 'expired', 'cancelled'], default: 'trialing' },
  subscriptionPlan:      { type: String, enum: ['free', 'premium', 'enterprise'], default: 'free' },
  subscriptionStartDate: { type: Date },
  subscriptionEndDate:   { type: Date },
  isPremiumActive:       { type: Boolean, default: false },
  uploadAccess:          { type: Boolean, default: true },
  paymentStatus:         { type: String, enum: ['pending', 'paid', 'failed'], default: 'pending' },
}, { timestamps: true });

// ── Indexes ─────────────────────────────────────────────
// phone index is created automatically by unique: true — do NOT add it again
userSchema.index({ projectId: 1 });
userSchema.index({ role: 1 });

// ── Pre-save hook: auto-set expiryDate on creation ──────
userSchema.pre('save', function () {
  const now = new Date();
  if (this.isNew) {
    if (!this.expiryDate) {
      this.expiryDate = new Date(this.joinedAt.getTime() + 30 * 24 * 60 * 60 * 1000);
    }
    
    // Auto-start 30-day free trial for builders/admins
    if (['BUILDER', 'SUPER_ADMIN', 'builder', 'builder_admin', 'admin', 'super_admin'].includes(this.role)) {
      if (!this.trialStartDate) this.trialStartDate = now;
      if (!this.trialEndDate) {
        this.trialEndDate = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);
      }
      this.subscriptionStatus = 'trialing';
      this.uploadAccess = true;
    }
  }
});

module.exports = mongoose.model('User', userSchema);
