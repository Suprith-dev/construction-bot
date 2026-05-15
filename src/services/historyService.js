/**
 * Lightweight In-Memory History Service
 *
 * Keeps track of previous analysis states for structural consistency across multiple images.
 * Maps WhatsApp numbers (userId) to their previous construction analysis report.
 * Works perfectly for MVPs without a dedicated Database overhead.
 */

const userHistory = new Map();

function getHistory(userId) {
  return userHistory.get(userId) || null;
}

function updateHistory(userId, report) {
  userHistory.set(userId, {
    project_stage: report.stage,
    progress: report.progress,
    timestamp: Date.now(),
  });
}

function clearHistory(userId) {
  userHistory.delete(userId);
}

module.exports = {
  getHistory,
  updateHistory,
  clearHistory,
};
