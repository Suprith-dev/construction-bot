const AuditLog = require('../models/AuditLog');
const logger = require('../utils/logger');

/**
 * Log an action to the AuditLog collection and Winston logger.
 * @param {object} params
 * @param {string} params.action - 'CREATED' | 'UPDATED' | 'DELETED' | 'RESTORED'
 * @param {string} params.targetType - 'BUILDER' | 'CLIENT' | 'PROJECT'
 * @param {string} params.targetId - The ID of the modified entity
 * @param {string} params.targetModel - 'User' | 'Project'
 * @param {object} params.details - Additional context
 * @param {object} params.req - Express Request object to identify user
 */
const logAudit = async ({ action, targetType, targetId, targetModel, details, req }) => {
  try {
    const performedBy = req?.user?._id;
    const performedByPhone = req?.user?.phone;

    await AuditLog.create({
      action,
      targetType,
      targetId,
      targetModel,
      details,
      performedBy,
      performedByPhone
    });

    logger.info(`[AUDIT] Action: ${action} | Target: ${targetType} (${targetId}) | By: ${performedByPhone || 'System'} | Details: ${JSON.stringify(details || {})}`);
  } catch (err) {
    logger.error(`[AUDIT ERROR] Failed to save audit log: ${err.message}`);
  }
};

module.exports = { logAudit };
