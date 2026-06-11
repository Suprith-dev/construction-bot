const crypto = require('crypto');
const Razorpay = require('razorpay');
const Transaction = require('../models/Transaction');
const User = require('../models/User');
const config = require('../../config/env');
const logger = require('../utils/logger');
const asyncHandler = require('../middleware/asyncHandler');

// Initialize Razorpay
// Note: Fallback keys are for testing only. In production, these MUST come from config.
const razorpay = new Razorpay({
  key_id: config.razorpayKeyId || 'rzp_test_fallbackKeyId',
  key_secret: config.razorpayKeySecret || 'fallbackSecret',
});

// Plan prices in INR (paise)
const PLAN_PRICES = {
  premium: 299900, // ₹2999.00
  enterprise: 999900 // ₹9999.00
};

/**
 * POST /api/payment/create-order
 * Body: { plan: 'premium' | 'enterprise', durationMonths: 1 }
 */
const createOrder = asyncHandler(async (req, res) => {
  const { plan, durationMonths = 1 } = req.body;
  const user = req.user;

  if (!['premium', 'enterprise'].includes(plan)) {
    return res.status(400).json({ success: false, error: 'Invalid plan selected.' });
  }

  const amount = PLAN_PRICES[plan] * durationMonths;

  try {
    const options = {
      amount, // amount in smallest currency unit (paise)
      currency: "INR",
      receipt: `rcpt_${user._id.toString().slice(-8)}_${Date.now()}`
    };

    const order = await razorpay.orders.create(options);

    // Save transaction as 'created'
    await Transaction.create({
      userId: user._id,
      razorpayOrderId: order.id,
      amount: amount / 100, // Store in INR, not paise
      currency: order.currency,
      plan,
      durationMonths,
      status: 'created'
    });

    res.json({
      success: true,
      orderId: order.id,
      amount: order.amount,
      currency: order.currency,
      keyId: config.razorpayKeyId
    });
  } catch (error) {
    logger.error(`[Payment] Failed to create Razorpay order: ${error.message || JSON.stringify(error)}`);
    const errMsg = error.error ? error.error.description : 'Failed to initiate payment. Invalid API Keys?';
    res.status(500).json({ success: false, error: errMsg });
  }
});

/**
 * POST /api/payment/verify
 * Body: { razorpay_payment_id, razorpay_order_id, razorpay_signature }
 */
const verifyPayment = asyncHandler(async (req, res) => {
  const { razorpay_payment_id, razorpay_order_id, razorpay_signature } = req.body;
  const user = req.user;

  if (!razorpay_payment_id || !razorpay_order_id || !razorpay_signature) {
    return res.status(400).json({ success: false, error: 'Missing payment details.' });
  }

  const transaction = await Transaction.findOne({ razorpayOrderId: razorpay_order_id });
  if (!transaction) {
    return res.status(404).json({ success: false, error: 'Transaction not found.' });
  }

  if (transaction.status === 'successful') {
    return res.status(400).json({ success: false, error: 'Payment already processed.' });
  }

  // Verify Signature securely
  const body = razorpay_order_id + "|" + razorpay_payment_id;
  const expectedSignature = crypto
    .createHmac("sha256", config.razorpayKeySecret || 'fallbackSecret')
    .update(body.toString())
    .digest("hex");

  const isAuthentic = expectedSignature === razorpay_signature;

  if (!isAuthentic) {
    transaction.status = 'failed';
    await transaction.save();
    logger.warn(`[Payment] Invalid signature detected for order ${razorpay_order_id}`);
    return res.status(400).json({ success: false, error: 'Payment verification failed.' });
  }

  // Payment is authentic!
  transaction.razorpayPaymentId = razorpay_payment_id;
  transaction.razorpaySignature = razorpay_signature;
  transaction.status = 'successful';
  await transaction.save();

  // Activate Subscription securely
  const now = new Date();
  const endDate = new Date(now.getTime() + transaction.durationMonths * 30 * 24 * 60 * 60 * 1000);

  const dbUser = await User.findById(user._id);
  dbUser.subscriptionStatus = 'active';
  dbUser.subscriptionPlan = transaction.plan;
  dbUser.subscriptionStartDate = now;
  dbUser.subscriptionEndDate = endDate;
  dbUser.isPremiumActive = true;
  dbUser.uploadAccess = true;
  dbUser.paymentStatus = 'paid';

  await dbUser.save();

  logger.info(`[Subscription] ✅ Subscription activated securely for ${dbUser.phone}. Plan: ${transaction.plan}`);

  res.json({
    success: true,
    message: 'Payment verified and subscription activated successfully!',
    subscription: {
      plan: dbUser.subscriptionPlan,
      status: dbUser.subscriptionStatus,
      endDate: dbUser.subscriptionEndDate,
      uploadAccess: dbUser.uploadAccess
    }
  });
});

/**
 * GET /api/payment/history
 */
const getPaymentHistory = asyncHandler(async (req, res) => {
  const transactions = await Transaction.find({ userId: req.user._id })
    .sort({ createdAt: -1 })
    .lean();

  res.json({
    success: true,
    transactions
  });
});

module.exports = {
  createOrder,
  verifyPayment,
  getPaymentHistory
};
