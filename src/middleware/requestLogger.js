const logger = require('../utils/logger');

/**
 * Middleware to log all API requests.
 * Records the method, route, IP address, user (if authenticated), 
 * response status code, and duration in milliseconds.
 */
const requestLogger = (req, res, next) => {
  const start = Date.now();
  
  // Wait until the response is finished before logging
  res.on('finish', () => {
    const duration = Date.now() - start;
    const ip = req.ip || req.connection.remoteAddress;
    const userId = req.user ? req.user._id.toString() : 'guest';
    
    const logData = {
      method: req.method,
      route: req.originalUrl,
      status: res.statusCode,
      ip,
      userId,
      durationMs: duration
    };

    // Construct a readable message
    const message = `[${req.method}] ${req.originalUrl} - Status: ${res.statusCode} - IP: ${ip} - Time: ${duration}ms`;

    // Log to the dedicated requests logger
    if (res.statusCode >= 400) {
      logger.requests.warn(message, logData);
    } else {
      logger.requests.info(message, logData);
    }
  });

  next();
};

module.exports = { requestLogger };
