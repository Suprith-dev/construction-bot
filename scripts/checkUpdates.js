require('dotenv').config();
const mongoose = require('mongoose');
const Update = require('../src/models/Update');

async function check() {
  await mongoose.connect(process.env.MONGODB_URI);
  const updates = await Update.find().sort({ createdAt: -1 }).limit(5).lean();
  console.log('Recent Updates:', JSON.stringify(updates, null, 2));
  process.exit(0);
}
check();
