const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const User = require('../models/User');
const LoginHistory = require('../models/LoginHistory');
const logger = require('../utils/logger');

async function createBuilder(req, res) {
  try {
    const { phone, name, role } = req.body;
    
    if (!phone) {
      return res.status(400).json({ success: false, error: 'Phone number is required' });
    }

    const existingUser = await User.findOne({ phone });
    if (existingUser) {
      return res.status(400).json({ success: false, error: 'User with this phone already exists' });
    }

    const rawPassword = crypto.randomBytes(6).toString('hex');
    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(rawPassword, salt);

    const newUser = await User.create({
      phone,
      name,
      password: hashedPassword,
      role: role || 'builder_admin',
      mustChangePassword: true,
      status: 'active'
    });

    logger.info(`[API] Admin created new user ${phone} with role ${newUser.role}`);

    return res.status(201).json({ 
      success: true, 
      user: {
        id: newUser._id,
        phone: newUser.phone,
        name: newUser.name,
        role: newUser.role,
        status: newUser.status
      },
      temporaryPassword: rawPassword 
    });
  } catch (err) {
    logger.error('[API] createBuilder error:', err);
    return res.status(500).json({ success: false, error: err.message });
  }
}

async function getBuilders(req, res) {
  try {
    // Return all users that are not clients
    const builders = await User.find({ role: { $ne: 'client' } })
      .select('-password')
      .sort({ createdAt: -1 })
      .lean();
    
    return res.status(200).json({ success: true, builders });
  } catch (err) {
    logger.error('[API] getBuilders error:', err);
    return res.status(500).json({ success: false, error: err.message });
  }
}

async function resetPassword(req, res) {
  try {
    const { id } = req.params;
    
    const user = await User.findById(id);
    if (!user) return res.status(404).json({ success: false, error: 'User not found' });

    const rawPassword = crypto.randomBytes(6).toString('hex');
    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(rawPassword, salt);

    user.password = hashedPassword;
    user.mustChangePassword = true;
    await user.save();

    logger.info(`[API] Admin reset password for ${user.phone}`);

    return res.status(200).json({ 
      success: true, 
      message: 'Password reset successfully',
      temporaryPassword: rawPassword 
    });
  } catch (err) {
    logger.error('[API] resetPassword error:', err);
    return res.status(500).json({ success: false, error: err.message });
  }
}

async function toggleStatus(req, res) {
  try {
    const { id } = req.params;
    const { status } = req.body;

    const user = await User.findById(id);
    if (!user) return res.status(404).json({ success: false, error: 'User not found' });

    // Prevent deactivating oneself
    if (user._id.toString() === req.user._id.toString()) {
      return res.status(400).json({ success: false, error: 'Cannot deactivate your own account' });
    }

    user.status = status;
    await user.save();

    logger.info(`[API] Admin changed status for ${user.phone} to ${status}`);

    return res.status(200).json({ success: true, user: { id: user._id, status: user.status } });
  } catch (err) {
    logger.error('[API] toggleStatus error:', err);
    return res.status(500).json({ success: false, error: err.message });
  }
}

async function getLoginHistory(req, res) {
  try {
    const { id } = req.params;
    const history = await LoginHistory.find({ userId: id }).sort({ timestamp: -1 }).limit(50).lean();
    return res.status(200).json({ success: true, history });
  } catch (err) {
    logger.error('[API] getLoginHistory error:', err);
    return res.status(500).json({ success: false, error: err.message });
  }
}

module.exports = { createBuilder, getBuilders, resetPassword, toggleStatus, getLoginHistory };
