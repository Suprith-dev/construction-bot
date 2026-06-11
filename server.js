/**
 * Application entry point.
 *
 * Loads env, bootstraps Express, registers routes.
 */

const config = require('./config/env');
const fs = require('fs');
const path = require('path');

// Ensure upload directory exists
const uploadsDir = path.join(process.cwd(), 'public', 'uploads');
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}

const express = require('express');
const cors = require('cors');
const mongoose = require('mongoose');
const { connectDB } = require('./src/database/connection');
const cookieParser = require('cookie-parser');
const cron = require('node-cron');
const webhookRoutes = require('./src/routes/webhookRoutes');
const apiRoutes = require('./src/routes/apiRoutes');
const authRoutes = require('./src/routes/authRoutes');
const builderRoutes = require('./src/routes/builderRoutes');
const subscriptionRoutes = require('./src/routes/subscriptionRoutes');
const logger = require('./src/utils/logger');
const User = require('./src/models/User');
const Project = require('./src/models/Project');
const { runExpiryCheck } = require('./src/jobs/expiryJob');
const { runSubscriptionCheck } = require('./src/jobs/subscriptionJob');
const { runRetryCheck } = require('./src/jobs/retryJob');
const { startAgenda, stopAgenda } = require('./src/jobs/agenda');
require('./src/jobs/imageAnalysis.job'); // Load job definitions
require('./src/jobs/weeklyReport.job');
const errorHandler = require('./src/middlewares/errorHandler');
const { DEFAULT_PROJECT_ID, DEFAULT_PROJECT_NAME, DEFAULT_BUILDER_PHONE } = require('./config/constants');

const ADMIN_PHONE = config.adminPhone || DEFAULT_BUILDER_PHONE;

async function bootstrapData() {
  try {
    // Debug log all projects
    const allProjects = await Project.find({}).lean();
    logger.info(`🔍 DEBUG: All Projects in DB:\n${JSON.stringify(allProjects, null, 2)}`);

    // 0. Startup Normalization Task (Role Normalization to Uppercase)
    const allUsers = await User.find({ isDeleted: { $ne: true } });
    for (const u of allUsers) {
      let updated = false;
      let newRole = u.role;
      if (['super_admin', 'admin', 'builder_admin'].includes(u.role)) {
        newRole = 'SUPER_ADMIN';
        updated = true;
      } else if (['builder'].includes(u.role)) {
        newRole = 'BUILDER';
        updated = true;
      } else if (['client'].includes(u.role)) {
        newRole = 'CLIENT';
        updated = true;
      }
      if (updated) {
        u.role = newRole;
        await u.save();
        logger.info(`🔄 Normalized role for user ${u.phone} to ${newRole}`);
      }
    }

    // 1. Ensure Default Project Exists
    const project = await Project.findOne({ projectId: DEFAULT_PROJECT_ID });
    if (!project) {
      await Project.create({
        projectId: DEFAULT_PROJECT_ID,
        projectName: DEFAULT_PROJECT_NAME,
        builderPhone: DEFAULT_BUILDER_PHONE,
        ownerPhone: DEFAULT_BUILDER_PHONE,
        clients: []
      });
      logger.info(`🚀 Default project created: ${DEFAULT_PROJECT_ID}`);
    } else if (!project.ownerPhone) {
      project.ownerPhone = DEFAULT_BUILDER_PHONE;
      await project.save();
      logger.info(`🚀 Default project ownerPhone normalized: ${DEFAULT_PROJECT_ID}`);
    }

    // 2. Ensure Primary Builder is Registered
    const builder = await User.findOne({ phone: DEFAULT_BUILDER_PHONE });
    if (!builder) {
      await User.create({
        phone: DEFAULT_BUILDER_PHONE,
        role: 'BUILDER',
        projectId: DEFAULT_PROJECT_ID,
        status: 'active',
        uploadAccess: true,
        subscriptionStatus: 'active',
      });
      logger.info(`👷 Primary builder registered: ${DEFAULT_BUILDER_PHONE}`);
    } else if (builder.role !== 'BUILDER' && builder.role !== 'SUPER_ADMIN') {
      builder.role = 'BUILDER';
      await builder.save();
      logger.info(`👷 Primary builder role normalized to BUILDER: ${DEFAULT_BUILDER_PHONE}`);
    }

    // 3. Ensure Admin User Exists
    const admin = await User.findOne({ phone: ADMIN_PHONE, role: { $in: ['SUPER_ADMIN', 'super_admin'] } });
    if (!admin) {
      // If builder already exists with same phone, don't overwrite — just upgrade role
      const existing = await User.findOne({ phone: ADMIN_PHONE });
      if (existing) {
        existing.role = 'SUPER_ADMIN';
        existing.uploadAccess = true;
        existing.subscriptionStatus = 'active';
        await existing.save();
        logger.info(`🛡️ Existing user ${ADMIN_PHONE} upgraded to admin`);
      } else {
        await User.create({
          phone: ADMIN_PHONE,
          role: 'SUPER_ADMIN',
          projectId: DEFAULT_PROJECT_ID,
          status: 'active',
          mustChangePassword: true,
          uploadAccess: true,
          subscriptionStatus: 'active',
        });
        logger.info(`🛡️ Admin user registered: ${ADMIN_PHONE}`);
      }
    }

    // 4. Migrate old users: backfill missing expiryDate
    const now = new Date();
    const migrated = await User.updateMany(
      { expiryDate: { $exists: false } },
      { $set: { expiryDate: new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000) } }
    );
    if (migrated.modifiedCount > 0) {
      logger.info(`📦 Migrated ${migrated.modifiedCount} user(s): backfilled expiryDate`);
    }

    // Also backfill any users with expiryDate = null
    const migratedNull = await User.updateMany(
      { expiryDate: null },
      { $set: { expiryDate: new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000) } }
    );
    if (migratedNull.modifiedCount > 0) {
      logger.info(`📦 Migrated ${migratedNull.modifiedCount} user(s): fixed null expiryDate`);
    }

    // 5. Migrate old projects and users: backfill missing isDeleted
    const migratedProjects = await Project.updateMany(
      { isDeleted: { $exists: false } },
      { $set: { isDeleted: false } }
    );
    if (migratedProjects.modifiedCount > 0) {
      logger.info(`📦 Migrated ${migratedProjects.modifiedCount} project(s): backfilled isDeleted=false`);
    }

    // Backfill isDeleted: false for all users that don't have the field set
    const backfillResult = await User.updateMany(
      { isDeleted: { $exists: false } },
      { $set: { isDeleted: false } }
    );
    if (backfillResult.modifiedCount > 0) {
      logger.info(`🔧 Migration: Backfilled isDeleted=false for ${backfillResult.modifiedCount} user(s)`);
    }

    // Backfill ownerPhone and builderPhone for legacy projects if missing
    const migratedOwnerPhones = await Project.updateMany(
      { ownerPhone: { $exists: false } },
      { $set: { ownerPhone: DEFAULT_BUILDER_PHONE } }
    );
    if (migratedOwnerPhones.modifiedCount > 0) {
      logger.info(`📦 Migrated ${migratedOwnerPhones.modifiedCount} project(s): backfilled ownerPhone`);
    }

    const migratedBuilderPhones = await Project.updateMany(
      { builderPhone: { $exists: false } },
      { $set: { builderPhone: DEFAULT_BUILDER_PHONE } }
    );
    if (migratedBuilderPhones.modifiedCount > 0) {
      logger.info(`📦 Migrated ${migratedBuilderPhones.modifiedCount} project(s): backfilled builderPhone`);
    }

    // Migrate legacy projects to ACTIVE status
    const { modifiedCount } = await Project.updateMany(
      { status: { $nin: ['ACTIVE', 'ARCHIVED'] } },
      { $set: { status: 'ACTIVE' } }
    );
    if (modifiedCount > 0) {
      logger.info(`Migrated ${modifiedCount} legacy projects to ACTIVE status`);
    }

    // 6. Backfill uploadAccess and subscriptionStatus for existing builders/admins
    const migratedBuilders = await User.updateMany(
      {
        role: { $in: ['BUILDER', 'SUPER_ADMIN', 'builder', 'admin', 'super_admin'] },
        uploadAccess: { $exists: false }
      },
      { $set: { uploadAccess: true, subscriptionStatus: 'active' } }
    );
    if (migratedBuilders.modifiedCount > 0) {
      logger.info(`📦 Migrated ${migratedBuilders.modifiedCount} builder/admin user(s): backfilled uploadAccess=true`);
    }

    // 7. Migrate Project/User relationship:
    // Update all projects to populate their builders array based on User's projectId mapping
    const projects = await Project.find({ isDeleted: { $ne: true } });
    for (const proj of projects) {
      const associatedBuilders = await User.find({
        role: { $in: ['BUILDER', 'builder'] },
        projectId: proj.projectId,
        isDeleted: { $ne: true }
      });
      const builderIds = associatedBuilders.map(b => b._id);
      proj.builders = builderIds;
      await proj.save();
    }

    // Update all users to populate assignedProjects based on their projectId
    const users = await User.find({ isDeleted: { $ne: true } });
    for (const u of users) {
      if (u.projectId) {
        const proj = await Project.findOne({ projectId: u.projectId, isDeleted: { $ne: true } });
        if (proj) {
          u.assignedProjects = [proj._id];
          await u.save();
        }
      }
    }

  } catch (err) {
    logger.error('❌ Bootstrapping failed: ' + err.message);
    logger.error(err.stack);
  }
}

// Database connection is initialized in startServer()

const app = express();
const PORT = config.port;

// ── Middleware ────────────────────────────────────────────
// CORS — dynamically allow localhost and ngrok origins
app.use(cors({
  origin: (origin, callback) => {
    // Allow requests with no origin (like mobile apps or curl)
    if (!origin) return callback(null, true);

    const allowedPatterns = [
      /^http:\/\/localhost(:\d+)?$/,
      /^http:\/\/127\.0\.0\.1(:\d+)?$/,
      /\.ngrok-free\.app$/,
      /\.ngrok\.io$/
    ];

    const isAllowed = allowedPatterns.some(pattern =>
      pattern instanceof RegExp ? pattern.test(origin) : origin.includes(pattern)
    );

    if (isAllowed) {
      callback(null, true);
    } else {
      logger.warn(`Blocked by CORS: ${origin}`);
      callback(new Error('Not allowed by CORS'));
    }
  },
  credentials: true,
}));
app.use(cookieParser());

// Serve static files from 'public' folder
app.use('/public', express.static('public'));

// ── Body parsing (MUST be before any routes) ─────────────
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// ── Request Logging ────────────────────────────────────────
const { requestLogger } = require('./src/middleware/requestLogger');
app.use(requestLogger);

// ── Routes ───────────────────────────────────────────────
const { checkHealth } = require('./src/controllers/healthController');

app.get('/health', checkHealth);

app.use('/api/auth', authRoutes);
app.use('/api/builders', builderRoutes);
app.use('/api/subscription', subscriptionRoutes);
app.use('/api', apiRoutes);
app.post('/webhook-test', (req, res) => {
  console.log('WEBHOOK TEST HIT');
  console.log(req.body);
  res.status(200).send('OK');
});
app.use((req, res, next) => {
  console.log('[GLOBAL]', req.method, req.originalUrl);
  next();
});
app.use('/', webhookRoutes);

// ── 404 handler ──────────────────────────────────────────
app.use((_req, res) => {
  res.status(404).json({ error: 'Not found' });
});

// ── Global error handler ─────────────────────────────────
app.use(errorHandler);

// ── Start ────────────────────────────────────────────────
const startServer = async () => {
  try {
    await connectDB();
    await bootstrapData();

    cron.schedule('0 0 * * *', async () => {
      await runExpiryCheck();
      await runSubscriptionCheck();
    });

    // Process the retry queue every minute
    cron.schedule('* * * * *', async () => {
      await runRetryCheck();
    });

    logger.info('⏰ Expiry and Subscription cron jobs scheduled (daily at midnight)');
    logger.info('⏰ Retry job scheduled (every minute)');

    await runExpiryCheck();
    await runSubscriptionCheck();
    await runRetryCheck();

    await startAgenda();

    const server = app.listen(PORT, () => {
      logger.info(`🏗️  Construction Bot running on port ${PORT}`);
      logger.info(`   Webhook URL: http://localhost:${PORT}/webhook`);
      logger.info(`   Health:      http://localhost:${PORT}/health`);
    });

    const shutdown = async () => {
      logger.info('🛑 Shutting down gracefully...');
      await stopAgenda();
      server.close(() => {
        logger.info('HTTP server closed.');
      });
      await mongoose.connection.close(false);
      logger.info('MongoDB connection closed.');
      process.exit(0);
    };

    process.on('SIGINT', shutdown);
    process.on('SIGTERM', shutdown);

  } catch (err) {
    logger.error('❌ Server startup failed:', err);
    process.exit(1);
  }
};

startServer();

// Graceful shutdown on fatal async errors
process.on('unhandledRejection', (err) => {
  logger.error(`[Fatal] Unhandled Rejection: ${err.name} - ${err.message}`);
  logger.error(err.stack);
  // Give Winston 1 second to flush to disk before exiting
  setTimeout(() => {
    process.exit(1);
  }, 1000);
});

process.on('uncaughtException', (err) => {
  logger.error(`[Fatal] Uncaught Exception: ${err.name} - ${err.message}`);
  logger.error(err.stack);
  setTimeout(() => {
    process.exit(1);
  }, 1000);
});