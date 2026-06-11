const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const LoginHistory = require('../models/LoginHistory');
const { sendMessage } = require('./whatsappService');
const config = require('../../config/env');

const JWT_SECRET = config.jwt.secret;

/**
 * Finds user supporting multiple phone formats (raw, whatsapp:, +91)
 */
const findUser = async (phone) => {
  let user = await User.findOne({ phone });
  if (!user && !phone.startsWith('whatsapp:')) {
    user = await User.findOne({ phone: `whatsapp:${phone}` });
  }
  if (!user && !phone.startsWith('+') && phone.length === 10) {
    user = await User.findOne({ phone: `whatsapp:+91${phone}` });
  }
  return user;
};

const loginUser = async (identifier, password, ipAddress, userAgent) => {
  let user;
  if (identifier && identifier.includes('@')) {
    user = await User.findOne({ email: identifier.toLowerCase().trim() });
  } else {
    user = await findUser(identifier);
  }

  if (!user) {
    const err = new Error('Invalid email, phone number or password');
    err.statusCode = 401;
    throw err;
  }
  if (user.status !== 'active') {
    const err = new Error('Account deactivated');
    err.statusCode = 403;
    throw err;
  }
  // Client access restriction removed per user request

  if (!user.password) {
    const err = new Error('Password not set for this account. Please use OTP to login or reset your password.');
    err.statusCode = 401;
    throw err;
  }

  const isMatch = await bcrypt.compare(password, user.password);
  if (!isMatch) {
    const err = new Error('Invalid phone number or password');
    err.statusCode = 401;
    throw err;
  }

  const token = jwt.sign({ id: user._id, role: user.role }, JWT_SECRET, { expiresIn: '7d' });

  await LoginHistory.create({
    userId: user._id,
    phone: user.phone,
    ipAddress,
    userAgent
  });

  return { user, token };
};

const changeUserPassword = async (user, oldPassword, newPassword) => {
  const isMatch = await bcrypt.compare(oldPassword, user.password);
  if (!isMatch) {
    const err = new Error('Incorrect old password');
    err.statusCode = 400;
    throw err;
  }

  const salt = await bcrypt.genSalt(10);
  const hashedPassword = await bcrypt.hash(newPassword, salt);

  user.password = hashedPassword;
  user.mustChangePassword = false;
  await user.save();
  return user;
};

const requestOTPForUser = async (phone) => {
  const user = await findUser(phone);
  if (!user) {
    const err = new Error('User not found');
    err.statusCode = 404;
    throw err;
  }
  // Client access restriction removed per user request

  const otp = Math.floor(100000 + Math.random() * 900000).toString();
  const expiry = new Date(Date.now() + 10 * 60 * 1000);

  user.otpCode = otp;
  user.otpExpiry = expiry;
  await user.save();

  const message = `🔐 *Construction Bot Security*\n\nYour recovery code is: *${otp}*\n\nThis code expires in 10 minutes. Do not share it with anyone.`;
  await sendMessage(user.phone, message);

  return user;
};

const verifyOTPForUser = async (phone, otp) => {
  const user = await findUser(phone);
  if (!user || user.otpCode !== otp || new Date() > user.otpExpiry) {
    if (user) {
      user.otpAttempts = (user.otpAttempts || 0) + 1;
      if (user.otpAttempts >= 5) {
        user.otpCode = undefined;
        user.otpExpiry = undefined;
        user.otpAttempts = 0;
        await user.save();
        const err = new Error('Too many failed attempts. OTP invalidated. Please request a new one.');
        err.statusCode = 429;
        throw err;
      }
      await user.save();
    }
    const err = new Error('Invalid or expired OTP');
    err.statusCode = 400;
    throw err;
  }

  const resetToken = jwt.sign({ id: user._id, type: 'reset' }, JWT_SECRET, { expiresIn: '15m' });

  user.otpCode = undefined;
  user.otpExpiry = undefined;
  user.otpAttempts = 0;
  await user.save();

  return resetToken;
};

const resetUserPassword = async (resetToken, newPassword) => {
  let decoded;
  try {
    decoded = jwt.verify(resetToken, JWT_SECRET);
  } catch (e) {
    const err = new Error('Invalid or expired reset session');
    err.statusCode = 400;
    throw err;
  }

  if (decoded.type !== 'reset') {
    const err = new Error('Invalid reset token');
    err.statusCode = 400;
    throw err;
  }

  const user = await User.findById(decoded.id);
  if (!user) {
    const err = new Error('User not found');
    err.statusCode = 404;
    throw err;
  }

  const salt = await bcrypt.genSalt(10);
  user.password = await bcrypt.hash(newPassword, salt);
  user.mustChangePassword = false;
  await user.save();

  return user;
};

module.exports = {
  loginUser,
  changeUserPassword,
  requestOTPForUser,
  verifyOTPForUser,
  resetUserPassword
};
