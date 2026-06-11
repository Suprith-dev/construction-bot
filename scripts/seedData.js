require('dotenv').config();
const mongoose = require('mongoose');
const User = require('../src/models/User');
const Project = require('../src/models/Project');

const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/construction-bot';

async function seed() {
  try {
    await mongoose.connect(MONGODB_URI);
    console.log('Connected to MongoDB for seeding...');

   
    await User.deleteMany({});
    await Project.deleteMany({});

    const projectId = 'PROJ-001';

    
    await Project.create({
      projectId,
      projectName: 'Skyline Residency',
      builderPhone: 'whatsapp:+918096886110', // REPLACE with your builder phone
      ownerPhone: 'whatsapp:+918096886110',
      clients: ['whatsapp:+1234567890', 'whatsapp:+0987654321'] // REPLACE with client phones
    });

    // Create Builder
    await User.create({
      name: 'Default Builder',
      phone: 'whatsapp:+918096886110', // REPLACE with your builder phone
      role: 'BUILDER',
      projectId,
      status: 'active',
      subscriptionStatus: 'active'
    });

    // Create Active Builder User
    await User.create({
      name: "Builder User",
      phone: 'whatsapp:+919849446590',
      role: 'BUILDER',
      projectId,
      status: 'active',
      subscriptionStatus: 'active'
    });

    // Create Active Client
    await User.create({
      name: 'Active Client User',
      phone: 'whatsapp:+1234567890',
      role: 'CLIENT',
      projectId,
      status: 'active',
      subscriptionStatus: 'active'
    });

    // Create Expired Client
    await User.create({
      name: 'Expired Client User',
      phone: 'whatsapp:+0987654321', // REPLACE with another test client phone
      role: 'CLIENT',
      projectId,
      status: 'active',
      subscriptionStatus: 'expired'
    });

    console.log('✅ Seeding complete!');
    console.log('Project: Skyline Residency (PROJ-001)');
    console.log('Builder: +91 80968 86110 (Active)');
    console.log('Client 1: +1 234 567 890 (Active)');
    console.log('Client 2: +0 987 654 321 (Expired)');
    
    process.exit(0);
  } catch (err) {
    console.error('Seeding failed:', err.message);
    process.exit(1);
  }
}

seed();
