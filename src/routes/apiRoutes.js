/**
 * API Routes — Dashboard REST endpoints
 */

const express = require('express');
const multer = require('multer');
const path = require('path');
const router = express.Router();
const { handleUploadUpdate } = require('../controllers/uploadController');
const { createProject, getProjects, getProjectById } = require('../controllers/projectController');
const { getClients, createClient, importClients, updateClient, deleteClient, sendTestMessage } = require('../controllers/clientController');
const { getReports, getDashboardStats, syncUpdateStatus } = require('../controllers/reportController');
const { getRetryQueue, triggerRetry } = require('../controllers/retryController');
const { createOrder, verifyPayment, getPaymentHistory } = require('../controllers/paymentController');
const { verifyToken } = require('../middleware/authMiddleware');
const { checkUploadAccess } = require('../middleware/subscriptionMiddleware');
const asyncHandler = require('../utils/asyncHandler');

// ── Multer config: store uploads temporarily ────────────────
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const dir = path.join(process.cwd(), 'public', 'uploads');
    require('fs').mkdirSync(dir, { recursive: true });
    cb(null, dir);
  },
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname) || '.jpg';
    cb(null, `upload-${Date.now()}${ext}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 25 * 1024 * 1024 }, // 25 MB (to support large reference architectural renders)
  fileFilter: (req, file, cb) => {
    if (file.mimetype.startsWith('image/')) cb(null, true);
    else cb(new Error('Only image files are allowed'));
  },
});

const csvUpload = multer({
  storage,
  fileFilter: (req, file, cb) => {
    if (file.mimetype === 'text/csv' || file.originalname.endsWith('.csv')) cb(null, true);
    else cb(new Error('Only CSV files are allowed'));
  }
});

// ── Endpoints ───────────────────────────────────────────────

// Require authentication for all dashboard routes
router.use(verifyToken);

// Upload construction progress update (requires 'image' field)
router.post('/upload-update', upload.single('image'), checkUploadAccess, asyncHandler(handleUploadUpdate));

// Projects
router.get('/projects/:projectId', asyncHandler(getProjectById));
router.get('/projects', asyncHandler(getProjects));
router.post('/projects', upload.single('referenceImage'), asyncHandler(createProject));

// Clients
router.get('/clients', asyncHandler(getClients));
router.post('/clients', express.json(), asyncHandler(createClient));
router.put('/clients/:id', express.json(), asyncHandler(updateClient));
router.delete('/clients/:id', asyncHandler(deleteClient));
router.post('/clients/:id/test-message', express.json(), asyncHandler(sendTestMessage));
router.post('/clients/bulk', csvUpload.single('file'), asyncHandler(importClients));

// Reports & Dashboard
router.get('/reports', asyncHandler(getReports));
router.get('/updates/:id/sync', asyncHandler(syncUpdateStatus));
router.get('/dashboard-stats', asyncHandler(getDashboardStats));

// Retry Queue
router.get('/retry-queue', asyncHandler(getRetryQueue));
router.post('/retry-queue/:id/retry', asyncHandler(triggerRetry));

// Payments & Billing
router.post('/payment/create-order', asyncHandler(createOrder));
router.post('/payment/verify', asyncHandler(verifyPayment));
router.get('/payment/history', asyncHandler(getPaymentHistory));

// Trial Status
router.get('/user/trial-status', asyncHandler(async (req, res) => {
  const User = require('../models/User');
  const user = await User.findById(req.user.id);
  if (!user) return res.status(404).json({ success: false, error: 'User not found' });

  const now = new Date();
  const trialEnd = user.trialEndDate ? new Date(user.trialEndDate) : null;
  const isExpired = trialEnd ? now > trialEnd : false;
  const daysRemaining = trialEnd ? Math.max(0, Math.ceil((trialEnd - now) / (1000 * 60 * 60 * 24))) : 0;

  res.json({
    success: true,
    isTrialActive: user.subscriptionStatus === 'trialing' && !isExpired && user.uploadAccess !== false,
    daysRemaining,
    trialStartDate: user.trialStartDate,
    trialEndDate: user.trialEndDate,
    subscriptionPlan: user.subscriptionPlan,
    subscriptionStatus: (user.subscriptionStatus === 'trialing' && isExpired) ? 'expired' : user.subscriptionStatus,
    isExpired
  });
}));

// Multer error handler
router.use((err, req, res, next) => {
  if (err.code === 'LIMIT_FILE_SIZE') {
    return res.status(413).json({ success: false, error: 'File too large. Maximum 25MB.' });
  }
  if (err.message === 'Only image files are allowed') {
    return res.status(415).json({ success: false, error: err.message });
  }
  next(err);
});

module.exports = router;
