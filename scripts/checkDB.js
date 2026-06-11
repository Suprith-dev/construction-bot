require('dotenv').config();
const mongoose = require('mongoose');
const Project = require('../src/models/Project');

async function check() {
  const User = require('../src/models/User');
  await mongoose.connect(process.env.MONGODB_URI);
  const projects = await Project.find().lean();
  const users = await User.find().lean();
  console.log('Projects:', JSON.stringify(projects, null, 2));
  console.log('Users:', JSON.stringify(users, null, 2));
  process.exit(0);
}
check();
