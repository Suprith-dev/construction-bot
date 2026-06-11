/**
 * Upload Update API Route
 * POST /api/upload-update
 *
 * Accepts a multipart/form-data request with:
 *   - projectId (string)
 *   - image (file)
 *   - note (optional string)
 *
 * Pipeline:
 *   1. Validate inputs
 *   2. Hash image for duplicate detection
 *   3. Run Gemini AI analysis
 *   4. Format report via Groq
 *   5. Broadcast to active project clients via Twilio
 *   6. Save Analysis + Update records
 *   7. Return structured JSON response
 */

const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const Update = require('../models/Update');
const Project = require('../models/Project');
const config = require('../../config/env');
const { analyzeImageBuffer } = require('../services/geminiService');
const { computeProgress } = require('../services/progressService');
const { formatMessage } = require('../services/groqService');
const { sendToProject } = require('../services/broadcastService');
const logger = require('../utils/logger');

async function handleUploadUpdate(req, res) {
  try {
    // ── 1. Validate inputs ──────────────────────────────────
    const { projectId, note } = req.body;

    if (!projectId) {
      return res.status(400).json({ success: false, error: 'projectId is required.' });
    }
    if (!req.file) {
      return res.status(400).json({ success: false, error: 'An image file is required.' });
    }

    // ── 2. Verify project exists ────────────────────────────
    const project = await Project.findOne({ projectId });
    if (!project) {
      return res.status(404).json({ success: false, error: `Project "${projectId}" not found.` });
    }

    // Verify user has access to this project if they are a builder
    if (req.user && req.user.role === 'BUILDER') {
      const isAssociated = project.projectId === req.user.projectId || 
                           (project.builders && project.builders.some(bId => bId.toString() === req.user._id.toString()));
      if (!isAssociated) {
        return res.status(403).json({ success: false, error: 'Forbidden: You do not have access to this project.' });
      }
    }

    const projectName = project.projectName;
    const imageBuffer = fs.readFileSync(req.file.path);
    const mimeType = req.file.mimetype || 'image/jpeg';

    // ── 3. Compute image hash (duplicate detection) ─────────
    const imageHash = crypto.createHash('sha256').update(imageBuffer).digest('hex');

    // ── 4. Build public URL for image ───────────────────────
    let publicImageUrl = null;

    // Priority 1: Use PUBLIC_URL from .env (e.g. your ngrok URL set in .env)
    // Priority 2: Use x-forwarded headers (set by ngrok/reverse proxy)
    // Priority 3: Fall back to req.protocol + host (only works if publicly accessible)
    const forwardedProto = req.headers['x-forwarded-proto'];
    const forwardedHost = req.headers['x-forwarded-host'];
    const autoBaseUrl = forwardedProto && forwardedHost
      ? `${forwardedProto}://${forwardedHost}`
      : `${req.protocol}://${req.get('host')}`;

    const publicBase = config.publicUrl || autoBaseUrl;

    if (publicBase && req.file) {
      const filename = path.basename(req.file.path);
      const baseUrl = publicBase.replace(/\/$/, '');
      publicImageUrl = `${baseUrl}/public/uploads/${filename}`;

      // Bypass ngrok browser warning page for Twilio media fetching
      if (publicImageUrl.includes('ngrok-free.app') || publicImageUrl.includes('ngrok.io')) {
        publicImageUrl += '?ngrok-skip-browser-warning=1';
      }
    }

    logger.info(`[API] Image public URL: ${publicImageUrl || 'none (image will not be attached)'}`);

    // ── 5. Duplicate Detection ────────────────────────────
    const Analysis = require('../models/Analysis');
    const existingAnalysis = await Analysis.findOne({ projectId, imageHash });
    let reportMessage;
    let reportData;
    let isDuplicate = false;

    if (existingAnalysis) {
      logger.info(`[API] Duplicate image detected. Reusing analysis.`);
      reportMessage = existingAnalysis.report;
      reportData = { stage: existingAnalysis.stage, progress: existingAnalysis.progress };
      isDuplicate = true;
    } else {
      // ── 6. Load Reference Image & History ────────────────
      let referenceImageBuffer = null;
      if (project.referenceImageUrl) {
        try {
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

      // ── 7. Run AI Analysis ───────────────────────────────
      logger.info(`[API] Running Gemini analysis synchronously...`);
      const analysisResult = await analyzeImageBuffer(imageBuffer, mimeType, history, referenceImageBuffer);

      // ── 8. Compute & Format Report ────────────────────────
      const { updateHistory } = require('../services/historyService');
      reportData = computeProgress(analysisResult);
      
      const from = config.adminPhone || 'dashboard';
      updateHistory(from, reportData);
      
      reportMessage = await formatMessage(reportData, projectName);

      // ── 9. Store Report ───────────────────────────────────
      await Analysis.create({
        projectId,
        imageHash,
        stage: reportData.stage,
        progress: reportData.progress,
        report: reportMessage,
        status: 'completed',
        reportSent: true,
        reportSentAt: new Date()
      });
      logger.info(`[API] New analysis stored.`);
    }

    // ── 10. Broadcast to Active Clients ───────────────────
    const from = config.adminPhone || 'dashboard';
    const broadcastResult = await sendToProject(projectId, from, reportMessage, publicImageUrl);

    // ── 11. Return detailed response ───────────────────────
    return res.status(200).json({
      success: true,
      projectId,
      projectName,
      message: "Image analyzed successfully. Broadcast queued.",
      status: "completed",
      isDuplicate,
      stage: reportData.stage || "Analysis Pending",
      progress: reportData.progress || 0,
      report: reportMessage,
      summary: reportData.description || "No summary available",
      totalClients: broadcastResult.totalClients || 0,
      sent: broadcastResult.totalClients || 0,   // All active clients are queued to receive it
      failed: 0,
      broadcastStatus: "queued",  // tells frontend it's async
      imageUrl: publicImageUrl
    });

  } catch (err) {
    logger.error('[API] Upload update failed:', err.message);
    return res.status(500).json({ success: false, error: err.message || 'Internal server error' });
  }
}

module.exports = { handleUploadUpdate };
