const os = require('os');

/**
 * Formats bytes into a human-readable string (MB/GB).
 */
function formatBytes(bytes) {
  if (bytes === 0) return '0 Bytes';
  const k = 1024;
  const sizes = ['Bytes', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}

/**
 * Formats seconds into a human-readable uptime string (e.g., "4h 23m 12s").
 */
function formatUptime(seconds) {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = Math.floor(seconds % 60);
  
  const parts = [];
  if (h > 0) parts.push(`${h}h`);
  if (m > 0) parts.push(`${m}m`);
  parts.push(`${s}s`);
  return parts.join(' ');
}

/**
 * Retrieves core system metrics.
 */
function getMetrics() {
  const memoryUsage = process.memoryUsage();
  
  return {
    uptime: formatUptime(process.uptime()),
    uptimeSeconds: Math.floor(process.uptime()),
    memory: {
      rss: formatBytes(memoryUsage.rss), // Resident Set Size (total memory allocated for process execution)
      heapTotal: formatBytes(memoryUsage.heapTotal), // Total size of the allocated heap
      heapUsed: formatBytes(memoryUsage.heapUsed), // Actual memory used during the execution
      systemFree: formatBytes(os.freemem()),
      systemTotal: formatBytes(os.totalmem())
    },
    cpu: {
      cores: os.cpus().length,
      loadAverage: os.loadavg() // 1, 5, 15 minute load averages
    }
  };
}

module.exports = {
  getMetrics,
  formatBytes,
  formatUptime
};
