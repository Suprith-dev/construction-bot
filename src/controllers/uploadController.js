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

    const projectName = project.projectName;
    const imageBuffer = fs.readFileSync(req.file.path);
    const mimeType = req.file.mimetype || 'image/jpeg';

    // ── 3. Compute image hash (duplicate detection) ─────────
    const imageHash = crypto.createHash('sha256').update(imageBuffer).digest('hex');

    // ── 4. Build public URL for image ───────────────────────
    let publicImageUrl = null;
    
    // Auto-detect public URL from request headers (ngrok, etc.)
    const autoBaseUrl = `${req.protocol}://${req.get('host')}`;
    const publicBase = config.publicUrl || autoBaseUrl;
    
    if (publicBase && req.file) {
      const filename = path.basename(req.file.path);
      // Ensure we don't have double slashes and add ngrok bypass if needed
      const baseUrl = publicBase.replace(/\/$/, '');
      publicImageUrl = `${baseUrl}/public/uploads/${filename}`;
      
      // If using ngrok, we MUST append this query param to bypass the landing page for Twilio
      if (publicImageUrl.includes('ngrok-free.app')) {
        publicImageUrl += '?ngrok-skip-browser-warning=1';
      }
    }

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
        report: reportMessage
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
      message: "Image analyzed successfully.",
      status: "completed",
      isDuplicate,
      stage: reportData.stage || "Analysis Pending",
      progress: reportData.progress || 0,
      report: reportMessage,
      summary: reportData.description || "No summary available",
      totalClients: broadcastResult.totalClients || 0,
      sent: broadcastResult.sentCount || 0,
      failed: broadcastResult.failedCount || 0,
      imageUrl: publicImageUrl
    });

  } catch (err) {
    logger.error('[API] Upload update failed:', err.message);
    return res.status(500).json({ success: false, error: err.message || 'Internal server error' });
  }
}

module.exports = { handleUploadUpdate };
