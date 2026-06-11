require('dotenv').config();

const logger = require('../src/utils/logger'); // Note: ensure logger doesn't rely on env.js circularly

const env = process.env.NODE_ENV || 'development';

const config = {
  env,
  port: process.env.PORT || 3000,
  publicUrl: process.env.PUBLIC_URL,
  frontendUrl: process.env.FRONTEND_URL || 'http://localhost:5173',
  adminPhone: process.env.ADMIN_PHONE, // Can be undefined, defaults to DEFAULT_BUILDER_PHONE in constants
  db: {
    uri: process.env.MONGODB_URI,
  },
  jwt: {
    secret: process.env.JWT_SECRET,
    expiresIn: process.env.JWT_EXPIRES_IN || '30d'
  },
  stripe: {
    secretKey: process.env.STRIPE_SECRET_KEY,
    webhookSecret: process.env.STRIPE_WEBHOOK_SECRET,
  },
  twilio: {
    accountSid: process.env.TWILIO_ACCOUNT_SID,
    authToken: process.env.TWILIO_AUTH_TOKEN,
    phoneNumber: process.env.TWILIO_PHONE_NUMBER || process.env.TWILIO_WHATSAPP_NUMBER
  },
  gemini: {
    apiKey: process.env.GEMINI_API_KEY
  },
  groq: {
    apiKey: process.env.GROQ_API_KEY
  },
  razorpayKeyId: process.env.RAZORPAY_KEY_ID,
  razorpayKeySecret: process.env.RAZORPAY_KEY_SECRET
};

// --- Validation Logic ---
// We want to ensure the application immediately crashes on boot if a critical production secret is missing.
const requiredProductionKeys = [
  { key: 'db.uri', value: config.db.uri },
  { key: 'jwt.secret', value: config.jwt.secret },
  { key: 'gemini.apiKey', value: config.gemini.apiKey }
];

if (env === 'production') {
  let hasMissingKey = false;
  
  requiredProductionKeys.forEach(({ key, value }) => {
    if (!value) {
      logger.error(`[Config Error] ❌ Missing required production environment variable for: ${key}`);
      hasMissingKey = true;
    }
  });

  if (hasMissingKey) {
    logger.error('🛑 Server boot aborted due to missing critical environment variables.');
    process.exit(1);
  }
}

// In development, if MONGODB_URI is missing, fallback to local so developers can still work seamlessly
if (!config.db.uri) {
  logger.warn('⚠️ MONGODB_URI not found in .env! Falling back to local MongoDB.');
  config.db.uri = 'mongodb://localhost:27017/construction-bot';
}

if (!config.jwt.secret) {
  logger.warn('⚠️ JWT_SECRET not found in .env! Using insecure fallback. DO NOT DO THIS IN PRODUCTION.');
  config.jwt.secret = 'development_fallback_secret_do_not_use';
}

const warnIfMissing = (key, value) => {
  if (!value) logger.warn(`⚠️ [Config] ${key} is not set — some features will not work`);
};

warnIfMissing('TWILIO_ACCOUNT_SID', config.twilio.accountSid);
warnIfMissing('TWILIO_AUTH_TOKEN', config.twilio.authToken);
warnIfMissing('TWILIO_WHATSAPP_NUMBER', config.twilio.phoneNumber);
warnIfMissing('GEMINI_API_KEY', config.gemini.apiKey);
warnIfMissing('RAZORPAY_KEY_ID', config.razorpayKeyId);

module.exports = config;
