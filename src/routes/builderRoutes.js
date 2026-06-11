const express = require('express');
const { 
  createBuilder, 
  getBuilders, 
  resetPassword, 
  toggleStatus, 
  getLoginHistory,
  getBuilderById,
  updateBuilder,
  deleteBuilder,
  restoreBuilder,
  resendBuilderInvite
} = require('../controllers/builderController');
const { verifyToken, requireRole } = require('../middleware/authMiddleware');
const asyncHandler = require('../middleware/asyncHandler');

const router = express.Router();

// All routes require SUPER_ADMIN role
router.use(verifyToken, requireRole(['SUPER_ADMIN']));

router.post('/', asyncHandler(createBuilder));
router.post('/:id/restore', asyncHandler(restoreBuilder));
router.post('/:id/resend-invite', asyncHandler(resendBuilderInvite));
router.get('/', asyncHandler(getBuilders));
router.get('/:id', asyncHandler(getBuilderById));
router.put('/:id', asyncHandler(updateBuilder));
router.delete('/:id', asyncHandler(deleteBuilder));
router.put('/:id/reset-password', asyncHandler(resetPassword));
router.put('/:id/status', asyncHandler(toggleStatus));
router.get('/:id/history', asyncHandler(getLoginHistory));

module.exports = router;
