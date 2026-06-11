const logger = require('../utils/logger');
const { logAudit } = require('../services/auditService');
const {
  getAllClients,
  createClientService,
  importClientsFromCSV,
  updateClientService,
  deleteClientService,
  restoreClientService
} = require('../services/clientService');

async function getClients(req, res) {
  try {
    const { page = 1, limit = 50, status, search, projectId } = req.query;
    const filters = { status, search, projectId };
    const result = await getAllClients(filters, parseInt(page), parseInt(limit));
    return res.status(200).json({ success: true, ...result });
  } catch (err) {
    logger.error('[API] getClients failed:', err.message);
    const status = err.statusCode || 500;
    return res.status(status).json({ success: false, error: err.message });
  }
}

async function createClient(req, res) {
  try {
    logger.info('[API] createClient called with body:', JSON.stringify(req.body));
    const { client, temporaryPassword, deliveryStatus } = await createClientService(req.body);

    await logAudit({
      action: 'CREATED',
      targetType: 'CLIENT',
      targetId: client._id,
      targetModel: 'User',
      details: { name: client.name, phone: client.phone, projectId: client.projectId },
      req
    });

    return res.status(201).json({ 
      success: true, 
      client, 
      temporaryPassword, 
      deliveryStatus 
    });
  } catch (err) {
    // Log with full detail so we can debug
    logger.error('[API] createClient failed:', err.message || JSON.stringify(err));

    // Mongoose duplicate key error (unique index violation)
    if (err.code === 11000) {
      return res.status(409).json({
        success: false,
        error: 'A client with this phone number already exists.'
      });
    }

    // Mongoose validation error
    if (err.name === 'ValidationError') {
      const messages = Object.values(err.errors).map(e => e.message).join(', ');
      return res.status(400).json({
        success: false,
        error: `Validation failed: ${messages}`
      });
    }

    const status = err.statusCode || 500;
    const message = err.message || 'Failed to create client. Please try again.';
    return res.status(status).json({
      success: false,
      error: message,
      message: message,
      restoreRequired: err.restoreRequired,
      userId: err.userId,
      userType: err.userType,
      phone: err.phone
    });
  }
}

async function importClients(req, res) {
  if (!req.file) {
    return res.status(400).json({ success: false, error: 'No file uploaded' });
  }

  try {
    const result = await importClientsFromCSV(req.file.path);
    return res.status(200).json({
      success: true,
      message: `Imported ${result.processed} clients`,
      ...result
    });
  } catch (err) {
    logger.error('[API] importClients failed:', err.message);
    const status = err.statusCode || 500;
    return res.status(status).json({ success: false, error: err.message });
  }
}

async function updateClient(req, res) {
  try {
    const { id } = req.params;
    const client = await updateClientService(id, req.body);

    await logAudit({
      action: 'UPDATED',
      targetType: 'CLIENT',
      targetId: client._id,
      targetModel: 'User',
      details: { name: client.name, phone: client.phone, projectId: client.projectId },
      req
    });

    return res.status(200).json({ success: true, client });
  } catch (err) {
    logger.error('[API] updateClient failed:', err.message);
    const status = err.statusCode || 500;
    return res.status(status).json({ success: false, error: err.message });
  }
}

async function deleteClient(req, res) {
  try {
    const { id } = req.params;
    const client = await deleteClientService(id);

    await logAudit({
      action: 'DELETED',
      targetType: 'CLIENT',
      targetId: client._id,
      targetModel: 'User',
      details: { phone: client.phone },
      req
    });

    return res.status(200).json({ success: true, message: 'Client deleted' });
  } catch (err) {
    logger.error('Delete client failed', err);
    const status = err.statusCode || 500;
    return res.status(status).json({ success: false, error: err.message });
  }
}

async function restoreClient(req, res) {
  try {
    const { id } = req.params;
    const client = await restoreClientService(id, req.body);

    await logAudit({
      action: 'RESTORED',
      targetType: 'CLIENT',
      targetId: client._id,
      targetModel: 'User',
      details: { name: client.name, phone: client.phone, projectId: client.projectId },
      req
    });

    return res.status(200).json({ success: true, client });
  } catch (err) {
    logger.error('[API] restoreClient failed:', err.message);
    const status = err.statusCode || 500;
    return res.status(status).json({ success: false, error: err.message, message: err.message });
  }
}

async function sendTestMessage(req, res) {
  try {
    const { id } = req.params;
    const { sendSingleUpdate } = require('../services/broadcastService');
    await sendSingleUpdate(id, '🚀 BuildTrack: This is a manual test message for your WhatsApp connection.');
    return res.status(200).json({ success: true, message: 'Test message sent' });
  } catch (err) {
    logger.error('[API] sendTestMessage failed:', err.message);
    return res.status(500).json({ success: false, error: err.message });
  }
}

async function resendClientInvite(req, res) {
  try {
    const { id } = req.params;
    const User = require('../models/User');
    const client = await User.findOne({ _id: id, isDeleted: false });
    if (!client) {
      return res.status(404).json({ success: false, error: 'Client not found', message: 'Client not found' });
    }

    const Project = require('../models/Project');
    const project = await Project.findOne({ projectId: client.projectId, isDeleted: { $ne: true } });
    const projectName = project ? project.projectName : client.projectId;

    // Generate a new temporary password
    const crypto = require('crypto');
    const bcrypt = require('bcryptjs');
    const rawPassword = crypto.randomBytes(6).toString('hex');
    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(rawPassword, salt);

    client.password = hashedPassword;
    client.mustChangePassword = true;
    await client.save();

    const config = require('../../config/env');
    const { sendMessage } = require('../services/whatsappService');
    const { sendClientInvitationEmail } = require('../services/emailService');

    const loginUrl = `${config.frontendUrl}/login`;
    const invitationMessage = `Welcome to BuildTrack.\n\nProject:\n${projectName}\n\nUsername:\n${client.email || client.phone}\n\nTemporary Password:\n${rawPassword}\n\nLogin URL:\n${loginUrl}\n\nPlease change your password after first login.`;

    let whatsappSent = false;
    let emailSent = false;

    try {
      await sendMessage(client.phone, invitationMessage);
      whatsappSent = true;
    } catch (err) {
      logger.error(`Failed to resend WhatsApp invite to client: ${err.message}`);
    }

    if (client.email) {
      try {
        await sendClientInvitationEmail({
          clientName: client.name,
          email: client.email,
          projectName,
          temporaryPassword: rawPassword,
          loginUrl: loginUrl
        });
        emailSent = true;
      } catch (err) {
        logger.error(`Failed to resend Email invite to client: ${err.message}`);
      }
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
    logger.error('Resend client invite failed', err);
    return res.status(500).json({ success: false, error: err.message, message: err.message });
  }
}

module.exports = { getClients, createClient, importClients, updateClient, deleteClient, sendTestMessage, restoreClient, resendClientInvite };
