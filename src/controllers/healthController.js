const { getMetrics } = require('../utils/systemMetrics');
const { checkDependencies } = require('../services/healthService');
const config = require('../../config/env');
const logger = require('../utils/logger');

/**
 * Health check endpoint controller.
 * Returns a detailed JSON payload of the backend's current health status.
 */
async function checkHealth(req, res) {
  try {
    const metrics = getMetrics();
    const dependencies = await checkDependencies();

    // Determine overall health
    // If DB is down, consider the app unhealthy but still return 200 so monitors can parse the JSON
    // (Or return 503 depending on DevOps preference, but 200 with { success: false } is common)
    const isOverallHealthy = dependencies.isHealthy;
    
    // Log warnings if unhealthy
    if (!isOverallHealthy) {
      logger.warn(`[Health] Application is currently unhealthy: ${JSON.stringify(dependencies)}`);
    }

    // Check for high memory usage (> 90% of system total might be dangerous, but here we just flag if heapUsed is growing very large)
    // For simplicity, we just provide the metrics to the monitor
    
    return res.status(isOverallHealthy ? 200 : 503).json({
      success: isOverallHealthy,
      status: isOverallHealthy ? 'healthy' : 'unhealthy',
      timestamp: new Date().toISOString(),
      uptime: metrics.uptime,
      environment: config.env,
      database: dependencies.database,
      memory: {
        used: metrics.memory.heapUsed,
        free: metrics.memory.systemFree,
        total: metrics.memory.systemTotal,
        rss: metrics.memory.rss
      },
      cpu: metrics.cpu,
      queue: dependencies.queue,
      uploads: dependencies.uploads
    });

  } catch (error) {
    logger.error(`[Health] Fatal error during health check: ${error.message}`);
    return res.status(500).json({
      success: false,
      status: 'error',
      timestamp: new Date().toISOString(),
      error: 'Failed to complete health check'
    });
  }
}

module.exports = {
  checkHealth
};
