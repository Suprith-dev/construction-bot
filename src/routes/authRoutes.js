const express = require('express');
const { login, logout, getMe, changePassword, requestOTP, verifyOTP, resetPassword } = require('../controllers/authController');
const { verifyToken } = require('../middleware/authMiddleware');
const asyncHandler = require('../middleware/asyncHandler');

const router = express.Router();

router.post('/login', asyncHandler(login));
router.post('/logout', asyncHandler(logout));
router.get('/me', verifyToken, asyncHandler(getMe));
router.post('/change-password', verifyToken, asyncHandler(changePassword));
router.post('/request-otp', asyncHandler(requestOTP));
router.post('/verify-otp', asyncHandler(verifyOTP));
router.post('/reset-password', asyncHandler(resetPassword));

module.exports = router;
