require('dotenv').config();
const mongoose = require('mongoose');
const User = require('../src/models/User');
const Project = require('../src/models/Project');
const logger = require('../src/utils/logger');

const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/construction-bot';

async function run() {
  try {
    await mongoose.connect(MONGODB_URI);
    console.log('Connected to MongoDB...');

    // Ensure Skyline project exists
    let project = await Project.findOne({ projectId: 'SKYLINE' });
    if (!project) {
      project = await Project.create({
        projectId: 'SKYLINE',
        projectName: 'Skyline Residency',
        builderPhone: 'whatsapp:+918096886110',
        ownerPhone: 'whatsapp:+918096886110',
        clients: []
      });
      console.log('Created project SKYLINE');
    }

    const phone = 'whatsapp:+919849446590';
    let user = await User.findOne({ phone });

    if (user) {
      user.name = "Builder User";
      user.role = "builder";
      user.status = "active";
      user.projectId = "SKYLINE";
      user.subscriptionStatus = 'active';
      await user.save();
      console.log('Updated existing user:', user);
    } else {
      user = await User.create({
        name: "Builder User",
        phone,
        role: "builder",
        status: "active",
        projectId: "SKYLINE",
        subscriptionStatus: 'active'
      });
      console.log('Created new user:', user);
    }

    logger.info(`Builder access granted to whatsapp:+919849446590`);
    
    console.log('Final user record in DB:');
    console.log(JSON.stringify(user, null, 2));
    
    await mongoose.connection.close();
    process.exit(0);
  } catch (err) {
    console.error('Failed to create/update builder:', err);
    process.exit(1);
  }
}

run();
