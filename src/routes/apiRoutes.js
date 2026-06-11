/**
 * API Routes — Dashboard REST endpoints
 */

const express = require('express');
const multer = require('multer');
const path = require('path');
const router = express.Router();
const { handleUploadUpdate } = require('../controllers/uploadController');
const { createProject, getProjects, getProjectById, getProjectStats, archiveProject, restoreProject, deleteProject } = require('../controllers/projectController');
const { getClients, createClient, importClients, updateClient, deleteClient, sendTestMessage, restoreClient, resendClientInvite } = require('../controllers/clientController');
const { getReports, getDashboardStats, syncUpdateStatus } = require('../controllers/reportController');
const { getWeeklyReports, downloadWeeklyReport } = require('../controllers/weeklyReportController');
const { getRetryQueue, triggerRetry } = require('../controllers/retryController');
const { createOrder, verifyPayment, getPaymentHistory } = require('../controllers/paymentController');
const { verifyToken, requireRole } = require('../middleware/authMiddleware');
const { checkUploadAccess } = require('../middleware/subscriptionMiddleware');
const asyncHandler = require('../middleware/asyncHandler');
const { getDashboardSummary, getUpdates } = require('../controllers/dashboardController');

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
router.post('/upload-update', requireRole(['BUILDER', 'SUPER_ADMIN']), upload.single('image'), checkUploadAccess, asyncHandler(handleUploadUpdate));

// Projects
router.get('/projects/:projectId/stats', requireRole(['BUILDER', 'SUPER_ADMIN', 'CLIENT']), asyncHandler(getProjectStats));
router.get('/projects/:projectId', requireRole(['BUILDER', 'SUPER_ADMIN', 'CLIENT']), asyncHandler(getProjectById));
router.get('/projects', requireRole(['BUILDER', 'SUPER_ADMIN']), asyncHandler(getProjects));
router.post('/projects', requireRole(['SUPER_ADMIN']), upload.single('referenceImage'), asyncHandler(createProject));
router.patch('/projects/:projectId/archive', requireRole(['BUILDER', 'SUPER_ADMIN']), asyncHandler(archiveProject));
router.patch('/projects/:projectId/restore', requireRole(['BUILDER', 'SUPER_ADMIN']), asyncHandler(restoreProject));
router.delete('/projects/:projectId', requireRole(['BUILDER', 'SUPER_ADMIN']), asyncHandler(deleteProject));

// Clients
router.get('/clients', requireRole(['BUILDER', 'SUPER_ADMIN']), asyncHandler(getClients));
router.post('/clients', requireRole(['BUILDER', 'SUPER_ADMIN']), asyncHandler(createClient));
router.post('/clients/:id/restore', requireRole(['BUILDER', 'SUPER_ADMIN']), asyncHandler(restoreClient));
router.post('/clients/:id/resend-invite', requireRole(['BUILDER', 'SUPER_ADMIN']), asyncHandler(resendClientInvite));
router.put('/clients/:id', requireRole(['BUILDER', 'SUPER_ADMIN']), asyncHandler(updateClient));
router.delete('/clients/:id', requireRole(['BUILDER', 'SUPER_ADMIN']), asyncHandler(deleteClient));
router.post('/clients/:id/test-message', requireRole(['BUILDER', 'SUPER_ADMIN']), express.json(), asyncHandler(sendTestMessage));
router.post('/clients/bulk', requireRole(['BUILDER', 'SUPER_ADMIN']), csvUpload.single('file'), asyncHandler(importClients));

// Reports & Dashboard
router.get('/reports', requireRole(['BUILDER', 'SUPER_ADMIN', 'CLIENT']), asyncHandler(getReports));
router.get('/weekly-reports', requireRole(['BUILDER', 'SUPER_ADMIN']), asyncHandler(getWeeklyReports));
router.get('/weekly-reports/:id/download', requireRole(['BUILDER', 'SUPER_ADMIN']), asyncHandler(downloadWeeklyReport));
router.get('/updates/:id/sync', requireRole(['BUILDER', 'SUPER_ADMIN']), asyncHandler(syncUpdateStatus));
router.get('/dashboard-stats', requireRole(['BUILDER', 'SUPER_ADMIN', 'CLIENT']), asyncHandler(getDashboardStats));
router.get('/dashboard/summary', requireRole(['BUILDER', 'SUPER_ADMIN', 'CLIENT']), asyncHandler(getDashboardSummary));
router.get('/updates', requireRole(['BUILDER', 'SUPER_ADMIN', 'CLIENT']), asyncHandler(getUpdates));

// Retry Queue
router.get('/retry-queue', requireRole(['SUPER_ADMIN']), asyncHandler(getRetryQueue));
router.post('/retry-queue/:id/retry', requireRole(['SUPER_ADMIN']), asyncHandler(triggerRetry));

// Payments & Billing
router.post('/payment/create-order', requireRole(['BUILDER', 'SUPER_ADMIN']), asyncHandler(createOrder));
router.post('/payment/verify', requireRole(['BUILDER', 'SUPER_ADMIN']), asyncHandler(verifyPayment));
router.get('/payment/history', requireRole(['SUPER_ADMIN']), asyncHandler(getPaymentHistory));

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
