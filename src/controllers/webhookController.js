const { hasMedia, isValidImageType } = require('../utils/imageValidator');
const { sendMessage: sendReply } = require('../services/whatsappService');
const { sendToProject } = require('../services/broadcastService');
const {
  handleAdminCommand,
  handleClientCommand,
  handleJoinRequest
} = require('../services/webhookService');
const { TIMEOUT_MS, FALLBACK_MESSAGE, WELCOME_MESSAGE, BRAND_NAME } = require('../../config/constants');
const logger = require('../utils/logger');

async function handleIncoming(req, res) {
  try {
    const startTime = Date.now();
    const { NumMedia, MediaUrl0, MediaContentType0, From, Body } = req.body;
    const user = req.user;
    const project = req.project;

    logger.info(`Incoming from ${From} | Media: ${NumMedia} | Body: "${Body || ''}"`);

    // ── TEXT MESSAGE HANDLING ─────────────────────────────
    if (!hasMedia(NumMedia)) {
      const text = (Body || '').trim();
      const textUpper = text.toUpperCase();

      // 1. JOIN command — allowed even without registration
      if (textUpper.startsWith('JOIN ')) {
        const targetProjectId = textUpper.replace('JOIN ', '').trim();
        logger.info(`Join attempt for project: ${targetProjectId} from ${From}`);
        try {
          await handleJoinRequest(From, targetProjectId, user, req.body.ProfileName);
        } catch (err) {
          logger.error('Registration failed:', err.message);
          await sendReply(From, 'Sorry, an error occurred during registration. Please try again later.');
        }
        return res.status(200).send('<Response></Response>');
      }

      // 2. Not registered — show welcome
      if (!user) {
        await sendReply(From, WELCOME_MESSAGE);
        return res.status(200).send('<Response></Response>');
      }

      // 3. Admin commands
      if (user.role === 'admin' || user.role === 'super_admin') {
        if (textUpper.startsWith('ACTIVATE ') || textUpper.startsWith('DEACTIVATE ') || textUpper.startsWith('EXTEND ')) {
          await handleAdminCommand(From, text);
          return res.status(200).send('<Response></Response>');
        }
      }

      // 4. Client/Admin text commands
      if (user.role === 'client' || user.role === 'admin' || user.role === 'super_admin') {
        const handled = await handleClientCommand(From, text, user, project);
        if (handled) return res.status(200).send('<Response></Response>');
      }

      // 5. Builder/Admin text → broadcast to all clients as update
      if ((user.role === 'builder' || user.role === 'admin' || user.role === 'super_admin') && text.length > 0) {
        logger.info(`📢 Text broadcast from ${user.role} ${From}: "${text}"`);
        try {
          const result = await sendToProject(user.projectId, From, `📢 *Update from ${project ? project.projectName : user.projectId}*\n\n${text}`);
          await sendReply(From, `✅ Message broadcast to ${result.sentCount} client(s).${result.failedCount > 0 ? ` (${result.failedCount} failed)` : ''}`);
        } catch (err) {
          logger.error('Text broadcast failed:', err.message);
          await sendReply(From, 'Failed to broadcast your message. Please try again.');
        }
        return res.status(200).send('<Response></Response>');
      }

      // 6. Fallback — show welcome
      await sendReply(From, WELCOME_MESSAGE);
      return res.status(200).send('<Response></Response>');
    }

    // ── IMAGE HANDLING ────────────────────────────────────
    if (!isValidImageType(MediaContentType0)) {
      await sendReply(From, `Unsupported file type. The ${BRAND_NAME} only processes JPG, PNG, or WebP images.`);
      return res.status(200).send('<Response></Response>');
    }

    const protocol = req.headers['x-forwarded-proto'] || req.protocol || 'https';
    const host = req.headers['x-forwarded-host'] || req.headers['host'];
    const autoBaseUrl = host ? `${protocol}://${host}` : '';

    try {
      const { agenda } = require('../jobs/agenda');
      const { JOB_NAME } = require('../jobs/imageAnalysis.job');
      
      // Enqueue the heavy lifting to the background queue with uniqueness constraint
      const jobData = {
        projectId: project ? project.projectId : user.projectId,
        mediaUrl: MediaUrl0,
        from: From,
        autoBaseUrl
      };

      const job = agenda.create(JOB_NAME, jobData);
      job.unique({
        'data.projectId': jobData.projectId,
        'data.mediaUrl': jobData.mediaUrl
      });
      await job.save();

      logger.info(`[Webhook] Image processing job enqueued for ${From} (unique)`);
      
      // Send immediate confirmation to the user
      await sendReply(From, `⏳ Image received! I am analyzing the site progress now. I will notify you once the report is ready.`);
      
      res.status(200).send('<Response></Response>');
    } catch (err) {
      logger.error('Failed to enqueue image processing job:', err.message);
      await sendReply(From, FALLBACK_MESSAGE);
      res.status(200).send('<Response></Response>');
    }
  } catch (err) {
    console.error('HANDLE INCOMING ERROR:', err);
    logger.error('handleIncoming controller failed:', err);
    res.status(500).send('<Response></Response>');
  }
}

module.exports = { handleIncoming };
