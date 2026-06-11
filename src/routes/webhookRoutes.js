/**
 * Route registration for the webhook + health check.
 */

const { Router } = require('express');
const config = require('../../config/env');
const { twilioSignatureValidator } = require('../middleware/twilioSignatureValidator');
const { identifySender } = require('../middleware/identifySender');
const { loadProject } = require('../middleware/loadProject');
const { subscriptionValidator } = require('../middleware/subscriptionValidator');
const { handleIncoming } = require('../controllers/webhookController');
const asyncHandler = require('../middleware/asyncHandler');

const router = Router();

// Twilio sends POST to this endpoint
// Pipeline: validateSignature → identifySender → loadProject → subscriptionValidator → handleIncoming
const bypassSignature = process.env.BYPASS_SIGNATURE === 'true' || config.env !== 'production';

router.post(
  '/webhook',
  (req, res, next) => {
    console.log('[DEBUG WEBHOOK] 1. Request reached /webhook');
    console.log('Webhook AccountSid:', req.body.AccountSid);
    console.log('Media Download AccountSid:', process.env.TWILIO_ACCOUNT_SID);
    console.log('Headers:', JSON.stringify(req.headers));
    console.log('Body:', JSON.stringify(req.body));
    next();
  },
  (req, res, next) => {
    if (bypassSignature) {
      console.log('[DEBUG WEBHOOK] twilioSignatureValidator Bypassed');
      return next();
    }
    return twilioSignatureValidator(req, res, next);
  },
  (req, res, next) => {
    console.log('[DEBUG WEBHOOK] 2. Passed twilioSignatureValidator');
    next();
  },
  identifySender,
  (req, res, next) => {
    console.log('[DEBUG WEBHOOK] 3. Passed identifySender. req.user:', req.user ? req.user.phone : 'null');
    next();
  },
  loadProject,
  (req, res, next) => {
    console.log('[DEBUG WEBHOOK] 4. Passed loadProject. req.project:', req.project ? req.project.projectId : 'null');
    next();
  },
  subscriptionValidator,
  (req, res, next) => {
    console.log('[DEBUG WEBHOOK] 5. Passed subscriptionValidator');
    next();
  },
  asyncHandler(handleIncoming)
);

// Top-level route test for verifying Twilio Sandbox reachability
router.post('/webhook-test', (req, res) => {
  console.log('[DEBUG WEBHOOK-TEST] Webhook test hit!');
  console.log('Headers:', JSON.stringify(req.headers));
  console.log('Body:', JSON.stringify(req.body));
  res.sendStatus(200);
});

// Health check
router.get('/health', (_req, res) => {
  res.json({
    status: 'ok',
    uptime: Math.round(process.uptime()),
    timestamp: new Date().toISOString(),
  });
});

module.exports = router;

