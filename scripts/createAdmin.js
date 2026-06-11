require('dotenv').config();
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const User = require('../src/models/User');

const MONGODB_URI = process.env.MONGODB_URI;

async function createAdmin() {
  try {
    await mongoose.connect(MONGODB_URI);
    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash('admin123', salt);

    const phone = 'whatsapp:+918096886110';
    await User.findOneAndUpdate(
      { phone },
      {
        phone,
        password: hashedPassword,
        role: 'super_admin',
        status: 'active',
        name: 'Admin User'
      },
      { upsert: true, returnDocument: 'after' }
    );

    console.log('Admin user created/updated successfully!');
    console.log('Phone: +918096886110');
    console.log('Password: admin123');
    process.exit(0);
  } catch (err) {
    console.error('Error:', err);
    process.exit(1);
  }
}

createAdmin();
