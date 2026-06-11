const { agenda } = require('./agenda');
const MediaService = require('../services/mediaService');
const { analyzeImageBuffer } = require('../services/geminiService');
const { computeProgress } = require('../services/progressService');
const { formatMessage, buildFallbackMessage } = require('../services/groqService');
const { sendToProject } = require('../services/broadcastService');
const { updateHistory } = require('../services/historyService');
const { sendMessage: sendReply } = require('../services/whatsappService');
const Analysis = require('../models/Analysis');
const Project = require('../models/Project');
const logger = require('../utils/logger');

const JOB_NAME = 'process whatsapp image';

agenda.define(JOB_NAME, { 
  priority: 'high',
  concurrency: 3,       // Max 3 image jobs running simultaneously
  lockLifetime: 10 * 60 * 1000  // Lock job for 10 minutes max
}, async (job) => {
  const { projectId, mediaUrl, from, autoBaseUrl } = job.attrs.data;
  logger.info(`[Job: ${JOB_NAME}] Started processing image for project: ${projectId}`);

  let analysis = null;
  let reportMessage = null;

  try {
    // 1. Load project
    const project = await Project.findOne({ projectId });
    const projectName = project ? project.projectName : projectId;

    // 2. Download Image Securely
    const mediaObj = await MediaService.downloadTwilioImage(mediaUrl, projectId, autoBaseUrl);
    const { publicHostedUrl, imageHash, mimeType, imageBuffer } = mediaObj;

    // 3. Duplicate Detection & Idempotency Check
    const existingAnalysis = await Analysis.findOne({ projectId, imageHash });

    if (existingAnalysis) {
      if (existingAnalysis.reportSent === true) {
        logger.info('Job already completed');
        logger.info('Analysis already completed and delivered. Skipping.');
        return;
      }
      logger.info(`[Job: ${JOB_NAME}] Existing incomplete analysis found. Reusing it.`);
      analysis = existingAnalysis;
      reportMessage = existingAnalysis.report;
      
      if (analysis.status !== 'processing') {
        analysis.status = 'processing';
        await analysis.save();
      }
    } else {
      // Create analysis in 'processing' status initially
      analysis = await Analysis.create({
        projectId,
        imageHash,
        stage: 'Pending',
        progress: 0,
        report: 'Analysis in progress...',
        status: 'processing',
        reportSent: false
      });
      logger.info(`[Job: ${JOB_NAME}] New analysis created in processing status.`);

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

      const historyAnalysis = await Analysis.findOne({ projectId, status: 'completed' }).sort({ createdAt: -1 });
      const history = historyAnalysis ? { project_stage: historyAnalysis.stage, progress: historyAnalysis.progress } : null;

      // 5. Run AI Analysis
      logger.info(`[Job: ${JOB_NAME}] Running Gemini analysis...`);
      let analysisResult;
      let isFallback = false;
      try {
        analysisResult = await analyzeImageBuffer(imageBuffer, mimeType, history, referenceImageBuffer);
        if (analysisResult && analysisResult.isFallback) {
          isFallback = true;
        }
      } catch (err) {
        logger.error(`[Job: ${JOB_NAME}] AI Analysis threw error: ${err.message}. Invoking local fallback.`);
        const { generateFallbackConstructionReport } = require('../services/geminiService');
        analysisResult = generateFallbackConstructionReport(history);
        isFallback = true;
      }

      // 6. Compute & Format Report
      const reportData = computeProgress(analysisResult);
      updateHistory(from, reportData);
      let formattedReport = await formatMessage(reportData, projectName);

      // Ensure reportMessage is NEVER null
      if (!formattedReport) {
        formattedReport = buildFallbackMessage(reportData, projectName);
      }

      if (isFallback) {
        reportMessage = `⚠️ AI analysis service temporarily unavailable.\n\nA basic site report has been generated instead.\n\n${formattedReport}`;
      } else {
        reportMessage = formattedReport;
      }

      // Update Analysis details
      analysis.stage = reportData.stage;
      analysis.progress = reportData.progress;
      analysis.report = reportMessage;
      await analysis.save();
    }

    // 8. Broadcast to Active Clients
    const broadcastResult = await sendToProject(projectId, from, reportMessage, publicHostedUrl);
    console.log("BROADCAST RESULT:", JSON.stringify(broadcastResult, null, 2));

    // 9. Send Confirmation back to Builder (Idempotency Guard)
    const successReply = `✅ *Analysis Complete*\n\n${reportMessage}\n\n📡 Sending updates to ${broadcastResult.totalClients} client(s).`;
    
    if (!analysis.reportSent) {
      console.log("REPORT MESSAGE:");
      console.log(reportMessage);

      // Notify the sender and all other active builders
      const recipientPhones = new Set();
      recipientPhones.add(from);

      const activeBuilders = await User.find({
        projectId,
        role: { $in: ['BUILDER', 'builder'] },
        status: 'active',
        isDeleted: { $ne: true }
      }).lean();

      for (const builder of activeBuilders) {
        recipientPhones.add(builder.phone);
      }

      const User = require('../models/User'); // ensure model is loaded
      if (project) {
        if (project.builderPhone) recipientPhones.add(project.builderPhone);
        if (project.ownerPhone) recipientPhones.add(project.ownerPhone);
      }

      for (const phone of recipientPhones) {
        try {
          const twilioRes = await sendReply(phone, successReply);
          console.log(`[Analysis Job] Completion notice sent to: ${phone} - SID: ${twilioRes ? twilioRes.sid : 'unknown'}`);
        } catch (sendErr) {
          logger.error(`[Analysis Job] Failed to notify builder ${phone}: ${sendErr.message}`);
        }
      }

      analysis.reportSent = true;
      analysis.reportSentAt = new Date();
      analysis.status = 'completed';
      await analysis.save();
    } else {
      logger.info('Skipping duplicate report send');
      analysis.status = 'completed';
      await analysis.save();
    }

    logger.info(`[Job: ${JOB_NAME}] Finished processing successfully.`);

  } catch (err) {
    logger.error(`[Job: ${JOB_NAME}] Failed: ${err.message}`);
    if (analysis) {
      analysis.status = 'failed';
      await analysis.save();
    }
    
    const isGeminiUnavailable = err.message && (
      err.message.includes('503') ||
      err.message.includes('unavailable') ||
      err.message.includes('high demand') ||
      err.message.includes('try again later') ||
      (err.message.includes('All') && err.message.includes('models failed'))
    );

    if (isGeminiUnavailable) {
      // Tell the builder to wait — don't send scary error message
      console.log("REPORT MESSAGE:");
      console.log(reportMessage);
      const twilioRes = await sendReply(from, `⏳ Our AI is currently experiencing high demand. Your image has been received and we will retry the analysis automatically. Please wait a few minutes.`);
      console.log("SEND REPLY STATUS:", twilioRes ? twilioRes.status : 'unknown');
      console.log("TWILIO SID:", twilioRes ? twilioRes.sid : 'unknown');
    } else {
      // Real error — tell builder something went wrong
      console.log("REPORT MESSAGE:");
      console.log(reportMessage);
      const twilioRes = await sendReply(from, `⚠️ Analysis failed for your site photo.\n\nError: ${err.message}\n\nPlease try sending the image again.`);
      console.log("SEND REPLY STATUS:", twilioRes ? twilioRes.status : 'unknown');
      console.log("TWILIO SID:", twilioRes ? twilioRes.sid : 'unknown');
    }
    
    throw err; // Re-throw so Agenda can mark it as failed (and retry if configured)
  }
});

module.exports = {
  JOB_NAME
};
