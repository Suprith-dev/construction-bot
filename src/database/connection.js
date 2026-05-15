const mongoose = require('mongoose');
const logger = require('../utils/logger');
const config = require('../../config/env');

const MONGODB_URI = config.db.uri;

const connectDB = async () => {
  try {
    // Connection options for production-safe Mongoose connection
    const options = {
      serverSelectionTimeoutMS: 5000, // Keep trying to send operations for 5 seconds
      socketTimeoutMS: 45000, // Close sockets after 45 seconds of inactivity
    };

    mongoose.connection.on('connected', () => {
      logger.info('✅ MongoDB connected successfully');
    });

    mongoose.connection.on('error', (err) => {
      logger.error('❌ MongoDB connection error:', err);
    });

    mongoose.connection.on('disconnected', () => {
      logger.warn('[Database] ⚠️ MongoDB disconnected. Attempting to reconnect...');
    });

    mongoose.connection.on('reconnected', () => {
      logger.info('[Database] 🔄 MongoDB reconnected');
    });

    // Handle application termination
    process.on('SIGINT', async () => {
      await mongoose.connection.close();
      logger.info('[Database] 🛑 MongoDB connection closed due to app termination');
      process.exit(0);
    });

    await mongoose.connect(MONGODB_URI, options);

  } catch (error) {
    logger.error(`[Database] ❌ Connection Error: ${error.message}`);
    process.exit(1);
  }
};

module.exports = { connectDB };
