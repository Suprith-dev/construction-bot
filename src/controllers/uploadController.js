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

    // ── 5. Enqueue Async Job ──────────────────────────────
    const { agenda } = require('../jobs/agenda');
    const { JOB_NAME } = require('../jobs/imageAnalysis.job');

    await agenda.now(JOB_NAME, {
      projectId,
      mediaUrl: publicImageUrl, // Here we pass the local public URL since Twilio isn't involved
      from: config.adminPhone || 'dashboard',
      autoBaseUrl
    });

    logger.info(`[API] Upload job enqueued for project ${projectId}`);

    // ── 6. Clean up temp upload file (Let the worker handle its own copy, or just use the public url)
    // Actually, if we pass publicImageUrl to MediaService in the worker, it will try to download it via Axios.
    // That's perfectly fine, it standardizes the pipeline.
    // However, if we unlink it now, the worker might fail to download it.
    // So we don't unlink it here.

    // ── 7. Return immediate response ───────────────────────────
    return res.status(200).json({
      success: true,
      projectId,
      projectName,
      message: "Image uploaded successfully. Analysis is processing in the background.",
      status: "processing"
    });

  } catch (err) {
    logger.error('[API] Upload update failed:', err.message);
    return res.status(500).json({ success: false, error: err.message || 'Internal server error' });
  }
}

module.exports = { handleUploadUpdate };
