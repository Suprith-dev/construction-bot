const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const User = require('../models/User');
const LoginHistory = require('../models/LoginHistory');
const logger = require('../utils/logger');
const { logAudit } = require('../services/auditService');

async function createBuilder(req, res) {
  logger.info('[Builder] Step 1: Request received');
  try {
    const { name, companyName, email, phone, projectMode, projectName, assignedProjectId, plan } = req.body;
    logger.info('[Builder] Step 1.1: Request body parameters parsed', { name, companyName, email, phone, projectMode, projectName, assignedProjectId, plan });

    const Project = require('../models/Project');
    const { sendMessage } = require('../services/whatsappService');
    const config = require('../../config/env');
    const emailService = require('../services/emailService');

    logger.info('[Builder] Step 2: Validating input and config');
    
    // Check config parameters
    const smtpHost = process.env.SMTP_HOST;
    const smtpUser = process.env.SMTP_USER;
    const smtpPass = process.env.SMTP_PASS;
    logger.info(`[Builder] Step 2.1: Checking SMTP Config - Host: ${smtpHost}, User: ${smtpUser ? 'Set' : 'Missing'}, Pass: ${smtpPass ? 'Set' : 'Missing'}`);
    
    const twilioSid = config.twilio.accountSid;
    const twilioToken = config.twilio.authToken;
    const twilioPhone = config.twilio.phoneNumber;
    logger.info(`[Builder] Step 2.2: Checking WhatsApp Config - Twilio SID: ${twilioSid ? 'Set' : 'Missing'}, Token: ${twilioToken ? 'Set' : 'Missing'}, Phone: ${twilioPhone}`);

    // Verify invitation service is imported and valid
    if (typeof sendMessage !== 'function') {
      throw new Error('[Builder] Missing invitation service: sendMessage is not a function or is missing from whatsappService');
    }
    if (!emailService || typeof emailService.sendBuilderInvitationEmail !== 'function') {
      throw new Error('[Builder] Missing invitation service: sendBuilderInvitationEmail is not a function or is missing from emailService');
    }

    if (!phone || !email || !name) {
      logger.warn('[Builder] Step 2.3: Validation failed - name, email, or phone is missing');
      return res.status(400).json({ success: false, error: 'Full Name, Email, and Phone are required', message: 'Full Name, Email, and Phone are required' });
    }
    const mode = projectMode || 'create';
    if (mode === 'create' && !projectName) {
      logger.warn('[Builder] Step 2.4: Validation failed - projectName is missing in create mode');
      return res.status(400).json({ success: false, error: 'Project Name is required when creating a new project', message: 'Project Name is required when creating a new project' });
    }
    if (mode === 'assign' && !assignedProjectId) {
      logger.warn('[Builder] Step 2.5: Validation failed - assignedProjectId is missing in assign mode');
      return res.status(400).json({ success: false, error: 'Project Selection is required when assigning an existing project', message: 'Project Selection is required when assigning an existing project' });
    }

    // Normalize phone number
    let cleaned = phone
      .replace(/^whatsapp:/i, '')   // remove whatsapp: prefix if present
      .replace(/[\s\-().]/g, '')    // remove spaces, dashes, parens, dots
      .trim();

    // Validate — must be 10 to 15 digits with optional leading +
    const phoneRegex = /^\+?[0-9]{10,15}$/;
    if (!phoneRegex.test(cleaned)) {
      logger.warn(`[Builder] Step 2.6: Validation failed - phone regex failed for: ${phone}`);
      return res.status(400).json({
        success: false,
        error: `Invalid phone number "${phone}". Enter 10 digits (e.g. 9876543210) or full international format (e.g. +919876543210).`,
        message: `Invalid phone number "${phone}". Enter 10 digits (e.g. 9876543210) or full international format (e.g. +919876543210).`
      });
    }

    // Build canonical whatsapp:+CountryCode format
    let formattedPhone;
    if (cleaned.startsWith('+')) {
      formattedPhone = `whatsapp:${cleaned}`;
    } else if (cleaned.length === 10) {
      formattedPhone = `whatsapp:+91${cleaned}`;
    } else if (cleaned.length === 12 && cleaned.startsWith('91')) {
      formattedPhone = `whatsapp:+${cleaned}`;
    } else {
      formattedPhone = `whatsapp:+${cleaned}`;
    }

    logger.info(`[Builder] Step 2.7: Phone normalized to canonical format: ${formattedPhone}`);
    const cleanEmail = email.toLowerCase().trim();

    logger.info('[Builder] Step 3: Checking duplicate phone');
    logger.info('[Builder] Before User.findOne (phone)');
    const existingPhone = await User.findOne({ phone: formattedPhone });
    logger.info('[Builder] After User.findOne (phone)');

    if (existingPhone) {
      logger.warn(`[Builder] Step 3.1: Duplicate phone found for ${formattedPhone}`);
      if (existingPhone.isDeleted) {
        return res.status(400).json({
          success: false,
          restoreRequired: true,
          error: 'This account was previously deleted. Would you like to restore it?',
          message: 'This account was previously deleted. Would you like to restore it?',
          userId: existingPhone._id,
          userType: 'builder',
          phone: formattedPhone
        });
      }
      return res.status(400).json({ success: false, error: 'A user with this phone number already exists', message: 'A user with this phone number already exists' });
    }

    logger.info('[Builder] Step 4: Checking duplicate email');
    logger.info('[Builder] Before User.findOne (email)');
    const existingEmail = await User.findOne({ email: cleanEmail });
    logger.info('[Builder] After User.findOne (email)');

    if (existingEmail) {
      logger.warn(`[Builder] Step 4.1: Duplicate email found for ${cleanEmail}`);
      if (existingEmail.isDeleted) {
        return res.status(400).json({
          success: false,
          restoreRequired: true,
          error: 'This account was previously deleted. Would you like to restore it?',
          message: 'This account was previously deleted. Would you like to restore it?',
          userId: existingEmail._id,
          userType: 'builder',
          email: cleanEmail
        });
      }
      return res.status(400).json({ success: false, error: 'A user with this email address already exists', message: 'A user with this email address already exists' });
    }

    let projectId;
    let resolvedProjectName;
    let project;

    logger.info(`[Builder] Step 5: Setting up project (mode: ${mode})`);
    if (mode === 'create') {
      // Generate project ID
      projectId = projectName.replace(/[^a-zA-Z0-9]/g, '').toUpperCase().substring(0, 15);
      if (!projectId) {
        logger.warn('[Builder] Step 5.1: Failed to derive alphanumeric projectId from projectName');
        return res.status(400).json({
          success: false,
          error: 'Project Name must contain alphanumeric characters to generate a valid Project ID',
          message: 'Project Name must contain alphanumeric characters to generate a valid Project ID'
        });
      }

      logger.info(`[Builder] Step 5.2: Derived projectId is ${projectId}. Checking for duplicate project ID.`);
      logger.info('[Builder] Before Project.findOne (projectId)');
      const existingProject = await Project.findOne({ projectId });
      logger.info('[Builder] After Project.findOne (projectId)');
      if (existingProject) {
        logger.warn(`[Builder] Step 5.3: Duplicate project found for ID: ${projectId}`);
        return res.status(400).json({ success: false, error: `Project ID ${projectId} (derived from ${projectName}) already exists.`, message: `Project ID ${projectId} (derived from ${projectName}) already exists.` });
      }

      resolvedProjectName = projectName;
    } else {
      logger.info(`[Builder] Step 5.4: Locating existing project for ID: ${assignedProjectId}`);
      logger.info('[Builder] Before Project.findOne (assignedProjectId)');
      project = await Project.findOne({ projectId: assignedProjectId, isDeleted: { $ne: true } });
      logger.info('[Builder] After Project.findOne (assignedProjectId)');
      if (!project) {
        logger.warn(`[Builder] Step 5.5: Project not found for ID: ${assignedProjectId}`);
        return res.status(400).json({ success: false, error: 'The selected project does not exist', message: 'The selected project does not exist' });
      }
      projectId = project.projectId;
      resolvedProjectName = project.projectName;
    }

    logger.info('[Builder] Step 6: Generating temporary password and hashing');
    const rawPassword = crypto.randomBytes(6).toString('hex');
    
    logger.info('[Builder] Before bcrypt.genSalt');
    const salt = await bcrypt.genSalt(10);
    logger.info('[Builder] After bcrypt.genSalt');
    
    logger.info('[Builder] Before bcrypt.hash');
    const hashedPassword = await bcrypt.hash(rawPassword, salt);
    logger.info('[Builder] After bcrypt.hash');

    logger.info('[Builder] Step 7: Creating builder user in database');
    logger.info('[Builder] Before User.create');
    const newBuilder = await User.create({
      name,
      companyName,
      email: cleanEmail,
      phone: formattedPhone,
      password: hashedPassword,
      role: 'BUILDER', // Standard uppercase
      mustChangePassword: true,
      status: 'active',
      projectId,
      plan: plan || 'free'
    });
    logger.info('[Builder] After User.create');

    // Double check that role was created correctly
    if (!newBuilder || newBuilder.role !== 'BUILDER') {
      throw new Error(`[Builder] Builder role registration mismatch. User ID: ${newBuilder ? newBuilder._id : 'null'}`);
    }

    logger.info('[Builder] Step 8: Associating builder with project');
    if (mode === 'create') {
      // Validate Project fields before creating
      if (!projectId || !resolvedProjectName || !formattedPhone) {
        throw new Error(`[Builder] Project schema fields validation failed prior to creation: projectId=${projectId}, projectName=${resolvedProjectName}, phone=${formattedPhone}`);
      }
      if (!formattedPhone.startsWith('whatsapp:')) {
        throw new Error(`[Builder] Project ownerPhone validation failed: "${formattedPhone}" is not formatted correctly`);
      }

      logger.info('[Builder] Before Project.create');
      project = await Project.create({
        projectId,
        projectName: resolvedProjectName,
        builderPhone: formattedPhone,
        ownerPhone: formattedPhone,
        builders: [newBuilder._id],
        clients: []
      });
      logger.info('[Builder] After Project.create');
    } else {
      logger.info('[Builder] Before Project.updateOne');
      await Project.updateOne({ _id: project._id }, { $addToSet: { builders: newBuilder._id } });
      logger.info('[Builder] After Project.updateOne');
    }

    // Double check project.builders array is initialized and contains this builder
    logger.info('[Builder] Step 8.1: Verifying builders array on project');
    const updatedProj = await Project.findOne({ projectId });
    if (!updatedProj || !updatedProj.builders || !updatedProj.builders.includes(newBuilder._id)) {
      logger.warn('[Builder] Project builders array validation warning: builders list does not contain this user, force updating...');
      await Project.updateOne({ projectId }, { $addToSet: { builders: newBuilder._id } });
    }

    logger.info('[Builder] Step 8.2: Linking assigned project to User document');
    newBuilder.assignedProjects = [project._id];
    
    logger.info('[Builder] Before newBuilder.save');
    await newBuilder.save();
    logger.info('[Builder] After newBuilder.save');

    logger.info('[Builder] Step 9: Logging audit action');
    logger.info('[Builder] Before logAudit');
    await logAudit({
      action: 'CREATED',
      targetType: 'BUILDER',
      targetId: newBuilder._id,
      targetModel: 'User',
      details: { name, companyName, phone: formattedPhone, projectId },
      req
    });
    logger.info('[Builder] After logAudit');

    logger.info('[Builder] Step 10: Sending onboarding invitation');
    const loginUrl = `${config.frontendUrl}/login`;
    const invitationMessage = `Welcome to Construction Bot.\n\nProject:\n${resolvedProjectName}\n\nUsername:\n${cleanEmail}\n\nTemporary Password:\n${rawPassword}\n\nLogin URL:\n${loginUrl}\n\nPlease change your password after first login.`;

    let whatsappSent = false;
    let emailSent = false;

    try {
      logger.info('[Builder] Before sendMessage');
      await sendMessage(formattedPhone, invitationMessage);
      logger.info('[Builder] After sendMessage');
      logger.info(`[API] Onboarding invite sent to builder ${formattedPhone}`);
      whatsappSent = true;
    } catch (sendErr) {
      logger.error(`[API] Failed to send onboarding invite to builder ${formattedPhone}: ${sendErr.message}`, sendErr);
    }

    try {
      logger.info('[Builder] Before sendBuilderInvitationEmail');
      await emailService.sendBuilderInvitationEmail({
        builderName: name,
        email: cleanEmail,
        projectName: resolvedProjectName,
        temporaryPassword: rawPassword,
        loginUrl: loginUrl
      });
      logger.info('[Builder] After sendBuilderInvitationEmail');
      emailSent = true;
    } catch (emailErr) {
      logger.error(`[API] Failed to send onboarding email to builder ${cleanEmail}: ${emailErr.message}`, emailErr);
    }

    logger.info('[Builder] Step 11: Returning success response');
    return res.status(201).json({ 
      success: true, 
      user: {
        id: newBuilder._id,
        phone: newBuilder.phone,
        email: newBuilder.email,
        name: newBuilder.name,
        role: newBuilder.role,
        status: newBuilder.status,
        projectId: newBuilder.projectId
      },
      project,
      temporaryPassword: rawPassword,
      deliveryStatus: {
        emailSent,
        whatsappSent
      }
    });
  } catch (error) {
    logger.error('[Builder] CREATE FAILED', {
      message: error.message,
      stack: error.stack,
      name: error.name
    });
    console.error('[Builder] CREATE FAILED:', error);
    
    // Parse Mongoose validation errors
    if (error.name === 'ValidationError') {
      const message = Object.values(error.errors).map(val => val.message).join(', ');
      return res.status(400).json({ success: false, error: message, message: message, stack: error.stack });
    }

    if (error.code === 11000) {
      const message = 'Duplicate field value entered';
      return res.status(400).json({ success: false, error: message, message: message, stack: error.stack });
    }

    return res.status(500).json({ 
      success: false, 
      error: error.message, 
      message: error.message,
      stack: process.env.NODE_ENV === 'development'
        ? error.stack
        : undefined
    });
  }
}

async function getBuilders(req, res) {
  try {
    // Return all users that are builders
    const builders = await User.find({ role: 'BUILDER', isDeleted: false })
      .select('-password')
      .sort({ createdAt: -1 })
      .lean();
    
    return res.status(200).json({ success: true, builders });
  } catch (err) {
    logger.error('[API] getBuilders error:', err);
    return res.status(500).json({ success: false, error: err.message });
  }
}

async function resetPassword(req, res) {
  try {
    const { id } = req.params;
    
    const user = await User.findById(id);
    if (!user) return res.status(404).json({ success: false, error: 'User not found' });

    const rawPassword = crypto.randomBytes(6).toString('hex');
    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(rawPassword, salt);

    user.password = hashedPassword;
    user.mustChangePassword = true;
    await user.save();

    logger.info(`[API] Admin reset password for ${user.phone}`);

    return res.status(200).json({ 
      success: true, 
      message: 'Password reset successfully',
      temporaryPassword: rawPassword 
    });
  } catch (err) {
    logger.error('[API] resetPassword error:', err);
    return res.status(500).json({ success: false, error: err.message });
  }
}

async function toggleStatus(req, res) {
  try {
    const { id } = req.params;
    const { status } = req.body;

    const user = await User.findById(id);
    if (!user) return res.status(404).json({ success: false, error: 'User not found' });

    // Prevent deactivating oneself
    if (user._id.toString() === req.user._id.toString()) {
      return res.status(400).json({ success: false, error: 'Cannot deactivate your own account' });
    }

    user.status = status;
    await user.save();

    logger.info(`[API] Admin changed status for ${user.phone} to ${status}`);

    return res.status(200).json({ success: true, user: { id: user._id, status: user.status } });
  } catch (err) {
    logger.error('[API] toggleStatus error:', err);
    return res.status(500).json({ success: false, error: err.message });
  }
}

async function getLoginHistory(req, res) {
  try {
    const { id } = req.params;
    const history = await LoginHistory.find({ userId: id }).sort({ timestamp: -1 }).limit(50).lean();
    return res.status(200).json({ success: true, history });
  } catch (err) {
    logger.error('[API] getLoginHistory error:', err);
    return res.status(500).json({ success: false, error: err.message });
  }
}

module.exports = { 
  createBuilder, 
  getBuilders, 
  resetPassword, 
  toggleStatus, 
  getLoginHistory,
  getBuilderById,
  updateBuilder,
  deleteBuilder,
  restoreBuilder,
  resendBuilderInvite
};

async function getBuilderById(req, res) {
  try {
    const { id } = req.params;
    const builder = await User.findOne({ _id: id, isDeleted: { $ne: true } }).select('-password').lean();
    if (!builder) {
      return res.status(404).json({ success: false, error: 'Builder not found' });
    }

    const Project = require('../models/Project');
    const Analysis = require('../models/Analysis');

    const project = await Project.findOne({ projectId: builder.projectId, isDeleted: { $ne: true } }).lean();
    
    const clientsCount = await User.countDocuments({ 
      role: 'CLIENT', 
      projectId: builder.projectId, 
      isDeleted: { $ne: true } 
    });

    const reportsCount = await Analysis.countDocuments({ 
      projectId: builder.projectId 
    });

    const lastLogin = await LoginHistory.findOne({ userId: builder._id })
      .sort({ timestamp: -1 })
      .lean();

    return res.status(200).json({
      success: true,
      builder,
      stats: {
        clientsCount,
        reportsCount,
        lastLogin,
        projectName: project ? project.projectName : 'No Assigned Project'
      }
    });
  } catch (err) {
    logger.error('[API] getBuilderById error:', err);
    return res.status(500).json({ success: false, error: err.message });
  }
}

async function updateBuilder(req, res) {
  try {
    const { id } = req.params;
    const { name, companyName, email, phone, plan, status, projectId } = req.body;
    
    const builder = await User.findOne({ _id: id, isDeleted: { $ne: true } });
    if (!builder) {
      return res.status(404).json({ success: false, error: 'Builder not found' });
    }

    const oldPhone = builder.phone;

    if (phone && phone !== builder.phone) {
      let cleaned = phone
        .replace(/^whatsapp:/i, '')
        .replace(/[\s\-().]/g, '')
        .trim();

      const phoneRegex = /^\+?[0-9]{10,15}$/;
      if (!phoneRegex.test(cleaned)) {
        return res.status(400).json({
          success: false,
          error: `Invalid phone number "${phone}". Enter 10 digits (e.g. 9876543210) or full international format (e.g. +919876543210).`,
          message: `Invalid phone number "${phone}". Enter 10 digits (e.g. 9876543210) or full international format (e.g. +919876543210).`
        });
      }

      let normalizedPhone;
      if (cleaned.startsWith('+')) {
        normalizedPhone = `whatsapp:${cleaned}`;
      } else if (cleaned.length === 10) {
        normalizedPhone = `whatsapp:+91${cleaned}`;
      } else if (cleaned.length === 12 && cleaned.startsWith('91')) {
        normalizedPhone = `whatsapp:+${cleaned}`;
      } else {
        normalizedPhone = `whatsapp:+${cleaned}`;
      }

      const existing = await User.findOne({ phone: normalizedPhone, _id: { $ne: id } });
      if (existing) {
        return res.status(400).json({ success: false, error: 'Phone number already in use by another account', message: 'Phone number already in use by another account' });
      }
      builder.phone = normalizedPhone;

      // Update phone reference in projects
      const Project = require('../models/Project');
      await Project.updateMany(
        { $or: [{ ownerPhone: oldPhone }, { builderPhone: oldPhone }] },
        { $set: { ownerPhone: normalizedPhone, builderPhone: normalizedPhone } }
      );
    }

    if (email && email !== builder.email) {
      const cleanEmail = email.toLowerCase().trim();
      const existing = await User.findOne({ email: cleanEmail, _id: { $ne: id } });
      if (existing) {
        return res.status(400).json({ success: false, error: 'Email address already in use by another account' });
      }
      builder.email = cleanEmail;
    }

    if (name !== undefined) builder.name = name;
    if (companyName !== undefined) builder.companyName = companyName;
    if (plan !== undefined) builder.plan = plan;
    if (status !== undefined) builder.status = status;
    if (projectId !== undefined) builder.projectId = projectId;

    await builder.save();

    await logAudit({
      action: 'UPDATED',
      targetType: 'BUILDER',
      targetId: builder._id,
      targetModel: 'User',
      details: { name, companyName, plan, status, projectId },
      req
    });

    logger.info(`[API] Admin updated builder account: ${builder.phone}`);

    return res.status(200).json({ success: true, user: builder });
  } catch (err) {
    logger.error('[API] updateBuilder error:', err);
    return res.status(500).json({ success: false, error: err.message });
  }
}

async function deleteBuilder(req, res) {
  try {
    const { id } = req.params;
    const builder = await User.findOne({ _id: id, isDeleted: false });
    if (!builder) {
      return res.status(404).json({ success: false, error: 'Builder not found' });
    }

    builder.isDeleted = true;
    builder.deletedAt = new Date();
    builder.status = 'inactive';
    await builder.save();

    await logAudit({
      action: 'DELETED',
      targetType: 'BUILDER',
      targetId: builder._id,
      targetModel: 'User',
      details: { phone: builder.phone },
      req
    });

    logger.info(`[API] Admin soft-deleted builder account: ${builder.phone}`);

    return res.status(200).json({ success: true, message: 'Builder soft-deleted successfully' });
  } catch (err) {
    logger.error('[API] deleteBuilder error:', err);
    return res.status(500).json({ success: false, error: err.message });
  }
}

async function restoreBuilder(req, res) {
  try {
    const { id } = req.params;
    const { name, companyName, plan, projectName } = req.body;
    const Project = require('../models/Project');

    const builder = await User.findById(id);
    if (!builder) {
      return res.status(404).json({ success: false, error: 'Builder not found', message: 'Builder not found' });
    }

    if (!builder.isDeleted) {
      return res.status(400).json({ success: false, error: 'Builder is not deleted', message: 'Builder is not deleted' });
    }

    builder.isDeleted = false;
    builder.deletedAt = null;
    builder.status = 'active';
    if (name) builder.name = name;
    if (companyName) builder.companyName = companyName;
    if (plan) builder.plan = plan;

    let projectId = builder.projectId;
    let project = null;

    if (projectName) {
      projectId = projectName.replace(/[^a-zA-Z0-9]/g, '').toUpperCase().substring(0, 15);
      project = await Project.findOne({ projectId });
      if (!project) {
        project = await Project.create({
          projectId,
          projectName,
          builderPhone: builder.phone,
          ownerPhone: builder.phone,
          builders: [builder._id],
          clients: []
        });
      } else {
        project.isDeleted = false;
        project.builderPhone = builder.phone;
        project.ownerPhone = builder.phone;
        await project.save();
        await Project.updateOne({ _id: project._id }, { $addToSet: { builders: builder._id } });
      }
      builder.projectId = projectId;
      builder.assignedProjects = [project._id];
    }

    await builder.save();

    await logAudit({
      action: 'RESTORED',
      targetType: 'BUILDER',
      targetId: builder._id,
      targetModel: 'User',
      details: { name, companyName, plan, projectId },
      req
    });

    logger.info(`[API] Admin restored builder account: ${builder.phone}`);

    return res.status(200).json({ success: true, user: builder });
  } catch (err) {
    logger.error('[API] restoreBuilder error:', err);
    return res.status(500).json({ success: false, error: err.message, message: err.message });
  }
}

async function resendBuilderInvite(req, res) {
  try {
    const { id } = req.params;
    const builder = await User.findOne({ _id: id, isDeleted: false });
    if (!builder) {
      return res.status(404).json({ success: false, error: 'Builder not found', message: 'Builder not found' });
    }

    const Project = require('../models/Project');
    const project = await Project.findOne({ projectId: builder.projectId, isDeleted: { $ne: true } });
    const projectName = project ? project.projectName : builder.projectId;

    // Generate a new temporary password
    const rawPassword = crypto.randomBytes(6).toString('hex');
    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(rawPassword, salt);

    builder.password = hashedPassword;
    builder.mustChangePassword = true;
    await builder.save();

    const config = require('../../config/env');
    const { sendMessage } = require('../services/whatsappService');
    const { sendBuilderInvitationEmail } = require('../services/emailService');

    const loginUrl = `${config.frontendUrl}/login`;
    const invitationMessage = `Welcome to Construction Bot.\n\nProject:\n${projectName}\n\nUsername:\n${builder.email}\n\nTemporary Password:\n${rawPassword}\n\nLogin URL:\n${loginUrl}\n\nPlease change your password after first login.`;

    let whatsappSent = false;
    let emailSent = false;

    try {
      await sendMessage(builder.phone, invitationMessage);
      whatsappSent = true;
    } catch (err) {
      logger.error(`Failed to resend WhatsApp invite to builder: ${err.message}`);
    }

    try {
      await sendBuilderInvitationEmail({
        builderName: builder.name,
        email: builder.email,
        projectName,
        temporaryPassword: rawPassword,
        loginUrl: loginUrl
      });
      emailSent = true;
    } catch (err) {
      logger.error(`Failed to resend Email invite to builder: ${err.message}`);
    }

    return res.status(200).json({
      success: true,
      message: 'Invitation resent successfully',
      deliveryStatus: {
        emailSent,
        whatsappSent
      },
      temporaryPassword: rawPassword
    });
  } catch (err) {
    logger.error('Resend builder invite failed', err);
    return res.status(500).json({ success: false, error: err.message, message: err.message });
  }
}
