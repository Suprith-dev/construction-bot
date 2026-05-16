const express = require('express');
const { createBuilder, getBuilders, resetPassword, toggleStatus, getLoginHistory } = require('../controllers/builderController');
const { verifyToken, requireRole } = require('../middleware/authMiddleware');
const asyncHandler = require('../utils/asyncHandler');

const router = express.Router();

// All routes require super_admin role
router.use(verifyToken, requireRole(['super_admin']));

router.post('/', asyncHandler(createBuilder));
router.get('/', asyncHandler(getBuilders));
router.put('/:id/reset-password', asyncHandler(resetPassword));
router.put('/:id/status', asyncHandler(toggleStatus));
router.get('/:id/history', asyncHandler(getLoginHistory));

module.exports = router;
