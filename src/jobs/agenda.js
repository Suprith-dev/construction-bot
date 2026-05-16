const Agenda = require('agenda');
const config = require('../../config/env');
const logger = require('../utils/logger');

// Initialize Agenda using the same MongoDB URI
const agenda = new Agenda({
  db: { address: config.db.uri, collection: 'agendaJobs' },
  processEvery: '10 seconds', // Check for new jobs frequently
  maxConcurrency: 5, // Limit concurrent heavy AI processing
});

agenda.on('ready', () => {
  logger.info('✅ Agenda job scheduler ready');
});

agenda.on('error', (err) => {
  logger.error(`❌ Agenda connection error: ${err.message}`);
});

let isStarted = false;

async function startAgenda() {
  if (!isStarted) {
    await agenda.start();
    isStarted = true;
    logger.info('🚀 Agenda started processing jobs');
  }
}

async function stopAgenda() {
  if (isStarted) {
    await agenda.stop();
    isStarted = false;
    logger.info('🛑 Agenda stopped gracefully');
  }
}

module.exports = {
  agenda,
  startAgenda,
  stopAgenda
};
