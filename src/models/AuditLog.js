const mongoose = require('mongoose');

const auditLogSchema = new mongoose.Schema({
  action: { type: String, enum: ['CREATED', 'UPDATED', 'DELETED', 'RESTORED'], required: true },
  targetType: { type: String, enum: ['BUILDER', 'CLIENT', 'PROJECT'], required: true },
  targetId: { type: mongoose.Schema.Types.ObjectId, refPath: 'targetModel', required: true },
  targetModel: { type: String, enum: ['User', 'Project'], required: true },
  details: { type: mongoose.Schema.Types.Mixed },
  performedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  performedByPhone: { type: String }
}, { timestamps: true });

module.exports = mongoose.model('AuditLog', auditLogSchema);
