const mongoose = require('mongoose');
const config = require('../../config/env');

/**
 * Health check endpoint controller.
 * Returns a detailed JSON payload of the backend's current health status.
 */
async function checkHealth(req, res) {
  const dbState = mongoose.connection.readyState;
  const dbStatus = ['disconnected', 'connected', 'connecting', 'disconnecting'][dbState] || 'unknown';
  
  const health = {
    status: dbState === 1 ? 'healthy' : 'degraded',
    timestamp: new Date().toISOString(),
    version: process.env.npm_package_version || '1.0.0',
    uptime: Math.floor(process.uptime()),
    environment: process.env.NODE_ENV,
    services: {
      database: { status: dbStatus },
      twilio: { configured: !!(config.twilio.accountSid && config.twilio.authToken) },
      gemini: { configured: !!config.gemini.apiKey },
      groq: { configured: !!config.groq.apiKey },
      razorpay: { configured: !!(config.razorpayKeyId && config.razorpayKeySecret) }
    },
    memory: {
      heapUsed: `${Math.round(process.memoryUsage().heapUsed / 1024 / 1024)}MB`,
      heapTotal: `${Math.round(process.memoryUsage().heapTotal / 1024 / 1024)}MB`
    }
  };

  return res.status(dbState === 1 ? 200 : 503).json(health);
}

module.exports = {
  checkHealth
};
