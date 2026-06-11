require('dotenv').config();
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const User = require('../src/models/User');
const logger = require('../src/utils/logger');

const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/construction-bot';
const ADMIN_PHONE = process.env.ADMIN_PHONE || '9999999999';

async function seedAdmin() {
  try {
    await mongoose.connect(MONGODB_URI);
    logger.info('Connected to MongoDB');

    const existingAdmin = await User.findOne({ role: 'super_admin' });
    if (existingAdmin) {
      logger.info('Super admin already exists. Skipping seed.');
      process.exit(0);
    }

    // Generate secure random password
    const rawPassword = crypto.randomBytes(8).toString('hex');
    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(rawPassword, salt);

    let admin = await User.findOne({ phone: ADMIN_PHONE });
    if (admin) {
      admin.password = hashedPassword;
      admin.role = 'super_admin';
      admin.mustChangePassword = true;
      admin.status = 'active';
      await admin.save();
      logger.info('Existing user upgraded to super admin.');
    } else {
      admin = await User.create({
        phone: ADMIN_PHONE,
        password: hashedPassword,
        role: 'super_admin',
        mustChangePassword: true,
        status: 'active',
        name: 'System Admin'
      });
    }

    logger.info('=============================================');
    logger.info('✅ SUPER ADMIN CREATED SUCCESSFULLY');
    logger.info(`Phone Number: ${ADMIN_PHONE}`);
    logger.info(`Password:     ${rawPassword}`);
    logger.info('PLEASE SAVE THIS PASSWORD. IT WILL NOT BE SHOWN AGAIN.');
    logger.info('You will be required to change it on your first login.');
    logger.info('=============================================');

    process.exit(0);
  } catch (err) {
    logger.error('Seed failed:', err);
    process.exit(1);
  }
}

seedAdmin();
