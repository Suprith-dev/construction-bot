const mongoose = require('mongoose');
const logger = require('../utils/logger');
const config = require('../../config/env');

const MONGODB_URI = config.db.uri;

const MONGO_OPTIONS = {
  serverSelectionTimeoutMS: 30000,   // 30s — enough time for Atlas cold start
  socketTimeoutMS: 75000,            // 75s socket idle timeout
  heartbeatFrequencyMS: 10000,       // ping Atlas every 10s to keep connection alive
  maxPoolSize: 10,                   // connection pool
  retryWrites: true,
  retryReads: true,
};

const connectDB = async () => {
  try {
    mongoose.connection.on('connected', () => {
      logger.info('✅ MongoDB connected successfully');
    });

    mongoose.connection.on('error', (err) => {
      logger.error('❌ MongoDB connection error:', err.message);
    });

    mongoose.connection.on('disconnected', () => {
      logger.warn('[Database] ⚠️ MongoDB disconnected. Attempting to reconnect...');
    });

    mongoose.connection.on('reconnected', () => {
      logger.info('[Database] 🔄 MongoDB reconnected');
    });

    process.on('SIGINT', async () => {
      await mongoose.connection.close();
      logger.info('[Database] 🛑 MongoDB connection closed due to app termination');
      process.exit(0);
    });

    // Fix deprecated `new: true` option globally — use returnDocument: 'after' as default
    mongoose.set('returnDocument', 'after');

    // Suppress strictQuery deprecation warning
    mongoose.set('strictQuery', false);

    await mongoose.connect(MONGODB_URI, MONGO_OPTIONS);

  } catch (error) {
    logger.error(`[Database] ❌ Connection Error: ${error.message}`);
    process.exit(1);
  }
};

module.exports = { connectDB };
