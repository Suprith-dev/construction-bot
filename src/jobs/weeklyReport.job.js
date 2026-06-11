const cron = require('node-cron');
const { generateWeeklyReports } = require('../services/weeklyReportService');
const logger = require('../utils/logger');

// Schedule job to run every Saturday at 18:00 (6 PM) in Asia/Kolkata timezone
cron.schedule('0 18 * * 6', async () => {
  logger.info('[WeeklyReport] Scheduled cron triggered at 6:00 PM Saturday.');
  try {
    await generateWeeklyReports();
  } catch (err) {
    logger.error('[WeeklyReport] Failed during scheduled execution:', err);
  }
}, {
  scheduled: true,
  timezone: 'Asia/Kolkata'
});

logger.info('⏰ Weekly Report cron job scheduled (every Saturday at 6:00 PM)');
