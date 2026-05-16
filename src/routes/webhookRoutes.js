/**
 * Route registration for the webhook + health check.
 */

const { Router } = require('express');
const { twilioSignatureValidator } = require('../middleware/twilioSignatureValidator');
const { identifySender } = require('../middleware/identifySender');
const { loadProject } = require('../middleware/loadProject');
const { subscriptionValidator } = require('../middleware/subscriptionValidator');
const { handleIncoming } = require('../controllers/webhookController');
const asyncHandler = require('../utils/asyncHandler');

const router = Router();

// Twilio sends POST to this endpoint
// Pipeline: validateSignature → identifySender → loadProject → subscriptionValidator → handleIncoming
router.post('/webhook', twilioSignatureValidator, identifySender, loadProject, subscriptionValidator, asyncHandler(handleIncoming));

// Health check
router.get('/health', (_req, res) => {
  res.json({
    status: 'ok',
    uptime: Math.round(process.uptime()),
    timestamp: new Date().toISOString(),
  });
});

module.exports = router;
