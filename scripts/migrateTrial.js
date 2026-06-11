const mongoose = require('mongoose');
require('dotenv').config();
const User = require('../src/models/User');

const DB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/construction-bot';

async function migrateTrial() {
  try {
    await mongoose.connect(DB_URI);
    console.log('Connected to MongoDB');

    // Find users who are builders/admins and do not have a trial start date
    const users = await User.find({
      role: { $in: ['builder', 'builder_admin', 'admin', 'super_admin'] },
      trialStartDate: { $exists: false }
    });

    console.log(`Found ${users.length} users needing trial migration.`);

    let migrated = 0;
    for (const user of users) {
      const start = user.joinedAt || user.createdAt || new Date();
      const end = new Date(start.getTime() + 30 * 24 * 60 * 60 * 1000);
      const isExpired = new Date() > end;
      
      await User.findByIdAndUpdate(user._id, {
        trialStartDate: start,
        trialEndDate: end,
        subscriptionStatus: isExpired ? 'expired' : 'trialing',
        subscriptionPlan: 'free',
        uploadAccess: !isExpired
      });
      migrated++;
    }

    console.log(`Successfully migrated ${migrated} users.`);
    process.exit(0);
  } catch (error) {
    console.error('Migration failed:', error);
    process.exit(1);
  }
}

migrateTrial();
