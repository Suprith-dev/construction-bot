const express = require('express');
const { purchaseSubscription, getSubscriptionStatus, cancelSubscription } = require('../controllers/subscriptionController');
const { verifyToken } = require('../middleware/authMiddleware');
const asyncHandler = require('../middleware/asyncHandler');

const router = express.Router();

router.use(verifyToken);

router.get('/status', asyncHandler(getSubscriptionStatus));
router.post('/purchase', express.json(), asyncHandler(purchaseSubscription));
router.post('/cancel', asyncHandler(cancelSubscription));

module.exports = router;
