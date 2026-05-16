/**
 * Progress computation service.
 *
 * Converts Gemini's stage + work_detected into deterministic
 * progress %, status, risk level, and missing work items.
 */

const { STAGE_RANGES, MISSING_WORK_RULES, VALID_STAGES } = require('../../config/constants');
const logger = require('../utils/logger');

/**
 * Compute progress metrics from Gemini analysis.
 * @param {Object} analysis – { stage, work_detected, description, confidence }
 * @returns {Object} – full progress report
 */
function computeProgress(analysis) {
  let { 
    primary_stage, 
    progress_percent_range, 
    detected_quantities, 
    change_from_previous, 
    client_summary, 
    confidence, 
    next_expected_stage 
  } = analysis;

  let stage = primary_stage || 'Unknown';

  // Normalize stage — fallback to Foundation if unrecognized
  if (!VALID_STAGES.includes(stage)) {
    // Attempt to map common variations
    const stageMap = {
      'Excavation': 'Site Clearing',
      'Beams': 'Columns',
      'MEP Installation': 'Plastering', // Roughly maps to electrical/plumbing timeline
    };
    stage = stageMap[stage] || stage;
    
    if (!VALID_STAGES.includes(stage)) {
      logger.warn(`Unknown stage "${stage}", defaulting to Foundation`);
      stage = 'Foundation';
      confidence = 'Low';
    }
  }

  // Parse progress range string (e.g. "15-30%") into a number
  let progressNum = 0;
  if (typeof progress_percent_range === 'string') {
    const matches = progress_percent_range.match(/\d+/g);
    if (matches && matches.length >= 2) {
      progressNum = Math.round((parseInt(matches[0]) + parseInt(matches[1])) / 2);
    } else if (matches && matches.length === 1) {
      progressNum = parseInt(matches[0]);
    }
  }

  const range = STAGE_RANGES[stage] || { progress: 0 };
  const clampedProgress = progressNum > 0 ? progressNum : range.progress;

  // ── Status & Risk ───────────────────────────────────────────────
  const status = (change_from_previous && change_from_previous.toLowerCase().includes('no ')) ? 'No Recent Modification' : 'Recent Modification';
  const riskLevel = (confidence && confidence.toLowerCase() === 'high') ? 'Low' : 'Medium';

  const nextStage = next_expected_stage || 'None (Completed)';

  // Format quantities into an array of readable strings
  const workDetected = [];
  if (detected_quantities) {
    for (const [key, val] of Object.entries(detected_quantities)) {
      if (Array.isArray(val) && val.length > 0) {
        workDetected.push(`${key.replace(/_/g, ' ')}: ${val.join(', ')}`);
      } else if (typeof val === 'string' && val.trim() !== '' && !val.match(/^(no|none|0)$/i)) {
        workDetected.push(`${key.replace(/_/g, ' ')}: ${val}`);
      }
    }
  }

  const report = {
    stage,
    progress: clampedProgress,
    status,
    riskLevel,
    confidence: confidence || 'Medium',
    workDetected,
    missingWork: [], // No longer explicitly asked for in the new prompt
    nextStage,
    description: client_summary || 'No description provided',
  };

  logger.info('Progress report computed:', JSON.stringify(report));
  return report;
}

module.exports = { computeProgress };
