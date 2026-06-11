const logger = require('../utils/logger');
const { loginUser, changeUserPassword, requestOTPForUser, verifyOTPForUser, resetUserPassword } = require('../services/authService');
const config = require('../../config/env');

const COOKIE_OPTIONS = {
  httpOnly: true,
  secure: config.env === 'production' || !!config.publicUrl?.startsWith('https'),
  sameSite: config.env === 'production' || !!config.publicUrl?.startsWith('https') ? 'none' : 'lax',
  maxAge: 7 * 24 * 60 * 60 * 1000 // 7 days
};

async function login(req, res) {
  try {
    const { phone, email, password } = req.body;
    const identifier = email || phone;
    const { user, token } = await loginUser(identifier, password, req.ip, req.headers['user-agent']);

    res.cookie('token', token, COOKIE_OPTIONS);
    logger.info(`[Auth] User ${user.phone} logged in (${user.role})`);

    return res.status(200).json({
      success: true,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        phone: user.phone,
        role: user.role,
        companyName: user.companyName,
        mustChangePassword: user.mustChangePassword
      }
    });
  } catch (err) {
    logger.error(`[Auth] Login error: ${err.message}`);
    const status = err.statusCode || 500;
    return res.status(status).json({ success: false, error: err.message });
  }
}

async function logout(req, res) {
  res.clearCookie('token', COOKIE_OPTIONS);
  logger.info('[Auth] User logged out');
  return res.status(200).json({ success: true, message: 'Logged out successfully' });
}

async function getMe(req, res) {
  return res.status(200).json({
    success: true,
    user: {
      id: req.user._id,
      name: req.user.name,
      email: req.user.email,
      phone: req.user.phone,
      role: req.user.role,
      companyName: req.user.companyName,
      mustChangePassword: req.user.mustChangePassword
    }
  });
}

async function changePassword(req, res) {
  try {
    const { oldPassword, newPassword } = req.body;
    await changeUserPassword(req.user, oldPassword, newPassword);
    logger.info(`[Auth] Password updated successfully for user ${req.user.phone}`);
    return res.status(200).json({ success: true, message: 'Password updated successfully' });
  } catch (err) {
    logger.error(`[Auth] Password change error: ${err.message}`);
    const status = err.statusCode || 500;
    return res.status(status).json({ success: false, error: err.message });
  }
}

async function requestOTP(req, res) {
  try {
    const { phone } = req.body;
    const user = await requestOTPForUser(phone);
    logger.info(`[Auth] OTP sent to ${user.phone}`);
    return res.status(200).json({ success: true, message: 'OTP sent to WhatsApp' });
  } catch (err) {
    logger.error(`[Auth] requestOTP error: ${err.message}`);
    const status = err.statusCode || 500;
    return res.status(status).json({ success: false, error: err.message });
  }
}

async function verifyOTP(req, res) {
  try {
    const { phone, otp } = req.body;
    const resetToken = await verifyOTPForUser(phone, otp);
    return res.status(200).json({ success: true, resetToken });
  } catch (err) {
    logger.error(`[Auth] verifyOTP error: ${err.message}`);
    const status = err.statusCode || 500;
    return res.status(status).json({ success: false, error: err.message });
  }
}

async function resetPassword(req, res) {
  try {
    const { resetToken, newPassword } = req.body;
    const user = await resetUserPassword(resetToken, newPassword);
    logger.info(`[Auth] Password reset successful for ${user.phone}`);
    return res.status(200).json({ success: true, message: 'Password reset successful' });
  } catch (err) {
    logger.error(`[Auth] resetPassword error: ${err.message}`);
    const status = err.statusCode || 500;
    return res.status(status).json({ success: false, error: err.message });
  }
}

module.exports = { login, logout, getMe, changePassword, requestOTP, verifyOTP, resetPassword };
