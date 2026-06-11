/**
 * Groq formatting service.
 *
 * Takes structured progress data and uses Groq (LLaMA 3) to produce
 * a polished WhatsApp message. Falls back to a JS template if Groq fails.
 */

const Groq = require('groq-sdk');
const logger = require('../utils/logger');
const config = require('../../config/env');
const { BRAND_NAME } = require('../../config/constants');

let groqClient;

function getClient() {
  if (!groqClient && config.groq.apiKey) {
    groqClient = new Groq({ apiKey: config.groq.apiKey });
  }
  return groqClient;
}

/**
 * JS template fallback — used if Groq is unreachable.
 */
function buildFallbackMessage(report, projectName) {
  const workLines = report.workDetected && report.workDetected.length > 0 
    ? report.workDetected.map((w) => `- ${w}`).join('\n') 
    : '- N/A (Tracking Mode Active)';

  return `Project Name: ${projectName}
Current Stage: ${report.stage}
Estimated Progress: ${report.progress}%
Visible Work:
${workLines}
Next Expected Stage: ${report.nextStage}
Date: ${new Date().toLocaleDateString()}`;
}

/**
 * Format the progress report into a WhatsApp message via Groq.
 * @param {Object} report – output from progressService.computeProgress()
 * @param {string} projectName - The name of the project
 * @returns {Promise<string>} – formatted message
 */
async function formatMessage(report, projectName) {
  const prompt = `You are a professional construction project assistant. Format the following data into a clean WhatsApp message.

DATA:
${JSON.stringify(report, null, 2)}
Project Name: ${projectName}

FORMAT (use this EXACT template — no deviations):

Project Name: {projectName}
Current Stage: {stage}
Estimated Progress: {progress}%
Visible Work:
- {each item from workDetected}
Next Expected Stage: {nextStage}
Date: {today's date in local format}

Rules:
- Use ONLY the data provided
- Do NOT add extra commentary
- Do NOT invent data
- Return ONLY the formatted message`;

  const client = getClient();

  // If Groq API key is not configured, skip straight to fallback — no crash
  if (!client) {
    logger.warn('[Groq] API key not configured — using fallback template');
    return buildFallbackMessage(report, projectName);
  }

  try {
    logger.info('Sending to Groq for formatting...');
    const completion = await client.chat.completions.create({
      model: 'llama-3.3-70b-versatile',
      messages: [{ role: 'user', content: prompt }],
      temperature: 0.1,
      max_tokens: 500,
    });

    const formatted = completion.choices[0]?.message?.content?.trim();
    if (!formatted) {
      throw new Error('Empty Groq response');
    }

    logger.info('Groq formatting complete');
    return formatted;
  } catch (err) {
    logger.warn(`[Groq] Formatting failed, using fallback template: ${err.message}`);
    return buildFallbackMessage(report, projectName);  // ← projectName was missing before
  }
}

module.exports = { formatMessage, buildFallbackMessage };
