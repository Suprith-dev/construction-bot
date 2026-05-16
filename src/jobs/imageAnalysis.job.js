const { agenda } = require('./agenda');
const MediaService = require('../services/mediaService');
const { analyzeImageBuffer } = require('../services/geminiService');
const { computeProgress } = require('../services/progressService');
const { formatMessage } = require('../services/groqService');
const { sendToProject } = require('../services/broadcastService');
const { updateHistory } = require('../services/historyService');
const { sendReply } = require('../utils/twilioHelper');
const Analysis = require('../models/Analysis');
const Project = require('../models/Project');
const logger = require('../utils/logger');

const JOB_NAME = 'process whatsapp image';

agenda.define(JOB_NAME, async (job) => {
  const { projectId, mediaUrl, from, autoBaseUrl } = job.attrs.data;
  logger.info(`[Job: ${JOB_NAME}] Started processing image for project: ${projectId}`);

  try {
    // 1. Load project
    const project = await Project.findOne({ projectId });
    const projectName = project ? project.projectName : projectId;

    // 2. Download Image Securely
    const mediaObj = await MediaService.downloadTwilioImage(mediaUrl, projectId, autoBaseUrl);
    const { publicHostedUrl, imageHash, mimeType, imageBuffer } = mediaObj;

    // 3. Duplicate Detection
    const existingAnalysis = await Analysis.findOne({ projectId, imageHash });
    let reportMessage;

    if (existingAnalysis) {
      logger.info(`[Job: ${JOB_NAME}] Duplicate image detected. Reusing analysis.`);
      reportMessage = existingAnalysis.report;
    } else {
      // 4. Load Reference Image & History
      let referenceImageBuffer = null;
      if (project && project.referenceImageUrl) {
        try {
          const fs = require('fs');
          const path = require('path');
          const fileName = path.basename(project.referenceImageUrl);
          const refPath = path.join(process.cwd(), 'public', 'uploads', fileName);
          if (fs.existsSync(refPath)) {
            referenceImageBuffer = fs.readFileSync(refPath);
          }
        } catch (e) {
          logger.warn(`Failed to load reference image: ${e.message}`);
        }
      }

      const historyAnalysis = await Analysis.findOne({ projectId }).sort({ createdAt: -1 });
      const history = historyAnalysis ? { project_stage: historyAnalysis.stage, progress: historyAnalysis.progress } : null;

      // 5. Run AI Analysis
      logger.info(`[Job: ${JOB_NAME}] Running Gemini analysis...`);
      const analysisResult = await analyzeImageBuffer(imageBuffer, mimeType, history, referenceImageBuffer);

      // 6. Compute & Format Report
      const reportData = computeProgress(analysisResult);
      updateHistory(from, reportData);
      reportMessage = await formatMessage(reportData, projectName);

      // 7. Store Report
      await Analysis.create({
        projectId,
        imageHash,
        stage: reportData.stage,
        progress: reportData.progress,
        report: reportMessage
      });
      logger.info(`[Job: ${JOB_NAME}] New analysis stored.`);
    }

    // 8. Broadcast to Active Clients
    const broadcastResult = await sendToProject(projectId, from, reportMessage, publicHostedUrl);
    
    // 9. Send Confirmation back to Builder
    const successReply = `✅ Analysis complete!\n\nUpdate broadcasted to ${broadcastResult.sentCount} client(s).`;
    await sendReply(from, successReply);
    
    logger.info(`[Job: ${JOB_NAME}] Finished processing successfully.`);

  } catch (err) {
    logger.error(`[Job: ${JOB_NAME}] Failed: ${err.message}`);
    // Send failure message to the builder so they know it didn't just hang
    await sendReply(from, `⚠️ An error occurred while analyzing the image. Please try uploading again later.\n\nError details: ${err.message}`);
    throw err; // Trigger Agenda retry mechanism if configured
  }
});

module.exports = {
  JOB_NAME
};
