const logger = require('../utils/logger');
const ApiError = require('../utils/ApiError');
const config = require('../../config/env');

/**
 * Global Error Handler Middleware.
 * Standardizes API error responses and securely handles stack traces.
 */
const errorHandler = (err, req, res, next) => {
  let error = err;

  // If the error is not an instance of our custom ApiError, convert it
  if (!(error instanceof ApiError)) {
    const statusCode = error.statusCode ? error.statusCode : 500;
    const message = error.message || 'Internal Server Error';
    error = new ApiError(statusCode, message, false, err.stack);
  }

  // --- Mongoose Specific Errors ---
  // Bad ObjectId
  if (err.name === 'CastError') {
    const message = `Resource not found. Invalid: ${err.path}`;
    error = new ApiError(404, message);
  }

  // Duplicate Key Error (e.g. unique phone number)
  if (err.code === 11000) {
    const message = `Duplicate field value entered`;
    error = new ApiError(400, message);
  }

  // Validation Error
  if (err.name === 'ValidationError') {
    const message = Object.values(err.errors).map(val => val.message).join(', ');
    error = new ApiError(400, message);
  }

  // --- JWT Specific Errors ---
  if (err.name === 'JsonWebTokenError') {
    error = new ApiError(401, 'Invalid token. Please log in again.');
  }
  if (err.name === 'TokenExpiredError') {
    error = new ApiError(401, 'Your token has expired. Please log in again.');
  }

  // --- Multer Upload Errors ---
  if (err.name === 'MulterError') {
    if (err.code === 'LIMIT_FILE_SIZE') {
      error = new ApiError(400, 'File is too large.');
    } else {
      error = new ApiError(400, err.message);
    }
  }

  // --- Logging ---
  if (error.statusCode >= 500) {
    logger.error(`[Server Error] ${error.message} \nStack: ${error.stack}`);
  } else {
    logger.warn(`[Client Error] ${error.message} - Path: ${req.originalUrl}`);
  }

  // --- Standardized JSON Response ---
  const response = {
    success: false,
    message: error.message,
    ...(config.env === 'development' && { stack: error.stack })
  };

  res.status(error.statusCode).json(response);
};

module.exports = errorHandler;
