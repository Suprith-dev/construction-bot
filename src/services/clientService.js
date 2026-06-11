const fs = require('fs');
const logger = require('../utils/logger');
const csv = require('fast-csv');
const User = require('../models/User');
const Project = require('../models/Project');

const getAllClients = async (filters = {}, page = 1, limit = 50) => {
  const query = { role: 'CLIENT', isDeleted: false };

  if (filters.status) query.status = filters.status;
  if (filters.projectId) query.projectId = filters.projectId;
  if (filters.search) {
    query.$or = [
      { name: new RegExp(filters.search, 'i') },
      { phone: new RegExp(filters.search, 'i') }
    ];
  }

  const skip = (page - 1) * limit;

  const [clients, total] = await Promise.all([
    User.find(query).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
    User.countDocuments(query)
  ]);

  // Map with project names
  const enrichedClients = await Promise.all(clients.map(async (c) => {
    const project = await Project.findOne({ projectId: c.projectId });
    return {
      id: c._id,
      name: c.name || 'Unknown Client',
      phone: c.phone,
      email: c.email,
      projectId: c.projectId,
      project: project ? project.projectName : c.projectId,
      flatNo: c.flatNo || '-',
      status: c.status,
      joinedAt: c.joinedAt,
      expiryDate: c.expiryDate,
    };
  }));

  return {
    clients: enrichedClients,
    total,
    totalPages: Math.ceil(total / limit)
  };
};

const createClientService = async ({ name, phone, email, projectId, flatNo, status }) => {
  if (!phone || !projectId) {
    const err = new Error('Phone number and project are required');
    err.statusCode = 400;
    throw err;
  }

  let cleanEmail = null;
  if (email) {
    cleanEmail = email.toLowerCase().trim();
    const existingEmail = await User.findOne({ email: cleanEmail });
    if (existingEmail) {
      const err = new Error(`A user with email ${cleanEmail} already exists`);
      err.statusCode = 409;
      throw err;
    }
  }

  // Step 1: Strip everything except digits and leading +
  let cleaned = phone
    .replace(/^whatsapp:/i, '')   // remove whatsapp: prefix if present
    .replace(/[\s\-().]/g, '')    // remove spaces, dashes, parens, dots
    .trim();

  // Step 2: Validate — must be 10 to 15 digits with optional leading +
  const phoneRegex = /^\+?[0-9]{10,15}$/;
  if (!phoneRegex.test(cleaned)) {
    const err = new Error(`Invalid phone number "${phone}". Enter 10 digits (e.g. 9876543210) or full international format (e.g. +919876543210).`);
    err.statusCode = 400;
    throw err;
  }

  // Step 3: Build canonical whatsapp:+CountryCode format
  let formattedPhone;
  if (cleaned.startsWith('+')) {
    // Already has country code: +919876543210 → whatsapp:+919876543210
    formattedPhone = `whatsapp:${cleaned}`;
  } else if (cleaned.length === 10) {
    // Indian 10-digit number without country code: 9876543210 → whatsapp:+919876543210
    formattedPhone = `whatsapp:+91${cleaned}`;
  } else if (cleaned.length === 12 && cleaned.startsWith('91')) {
    // 12-digit with country code but no +: 919876543210 → whatsapp:+919876543210
    formattedPhone = `whatsapp:+${cleaned}`;
  } else {
    formattedPhone = `whatsapp:+${cleaned}`;
  }

  // Step 4: Duplicate check across all possible stored formats
  const existingUser = await User.findOne({
    phone: {
      $in: [
        formattedPhone,
        cleaned,
        `+${cleaned}`,
        `whatsapp:${cleaned}`,
        `whatsapp:+91${cleaned}`
      ]
    }
  });
  if (existingUser) {
    if (existingUser.isDeleted) {
      const err = new Error('This account was previously deleted. Would you like to restore it?');
      err.statusCode = 400;
      err.restoreRequired = true;
      err.userId = existingUser._id;
      err.userType = 'client';
      err.phone = formattedPhone;
      throw err;
    }
    const err = new Error(`A client with phone ${formattedPhone} already exists`);
    err.statusCode = 409;
    throw err;
  }

  // Step 5: Verify project exists
  const project = await Project.findOne({ projectId, isDeleted: { $ne: true } });
  if (!project) {
    const err = new Error(`Project "${projectId}" not found`);
    err.statusCode = 404;
    throw err;
  }

  const crypto = require('crypto');
  const bcrypt = require('bcryptjs');
  const rawPassword = crypto.randomBytes(6).toString('hex');
  const salt = await bcrypt.genSalt(10);
  const hashedPassword = await bcrypt.hash(rawPassword, salt);

  // Step 6: Create client with normalized phone
  const newClient = await User.create({
    name: name || 'Client',
    phone: formattedPhone,       // always stored as whatsapp:+91XXXXXXXXXX
    email: cleanEmail || undefined,
    password: hashedPassword,
    mustChangePassword: true,
    projectId,
    assignedProjects: [project._id],
    flatNo: flatNo || '-',
    role: 'CLIENT', // Standard uppercase
    status: status || 'active',
    isDeleted: false,
  });

  // Step 7: Add to project's clients array atomically using $addToSet
  await Project.updateOne(
    { projectId },
    { $addToSet: { clients: formattedPhone } }
  );

  // Step 8: Send onboarding invitation via WhatsApp & Email
  const { sendMessage } = require('./whatsappService');
  const config = require('../../config/env');
  const loginUrl = `${config.frontendUrl}/login`;
  const projectName = project ? project.projectName : projectId;
  
  const invitation = `Welcome to BuildTrack.\n\nProject:\n${projectName}\n\nUsername:\n${cleanEmail || formattedPhone}\n\nTemporary Password:\n${rawPassword}\n\nLogin URL:\n${loginUrl}\n\nPlease change your password after first login.`;
  
  let whatsappSent = false;
  let emailSent = false;

  try {
    await sendMessage(formattedPhone, invitation);
    logger.info(`[ClientService] Onboarding invitation sent to client ${formattedPhone}`);
    whatsappSent = true;
  } catch (sendErr) {
    logger.error(`[ClientService] Failed to send onboarding invitation to client ${formattedPhone}: ${sendErr.message}`);
  }

  if (cleanEmail) {
    try {
      const { sendClientInvitationEmail } = require('./emailService');
      await sendClientInvitationEmail({
        clientName: name || 'Client',
        email: cleanEmail,
        projectName,
        temporaryPassword: rawPassword,
        loginUrl: loginUrl
      });
      emailSent = true;
    } catch (emailErr) {
      logger.error(`[ClientService] Failed to send onboarding email to client ${cleanEmail}: ${emailErr.message}`);
    }
  }

  logger.info(`[ClientService] ✅ New client created: ${formattedPhone} → project ${projectId}`);
  return {
    client: newClient,
    temporaryPassword: rawPassword,
    deliveryStatus: {
      emailSent,
      whatsappSent
    }
  };
};

const importClientsFromCSV = async (filePath) => {
  const errors = [];
  let processed = 0;
  let total = 0;

  try {
    const stream = fs.createReadStream(filePath).pipe(csv.parse({ headers: true, ignoreEmpty: true, trim: true }));

    for await (const row of stream) {
      total++;
      try {
        const { name, phone, projectId, flatNo } = row;

        if (!phone || !projectId) {
          errors.push({ row, error: 'Missing phone or projectId' });
          continue;
        }

        const cleanPhone = phone.replace('whatsapp:', '');
        const phoneRegex = /^\+?[0-9]{10,15}$/;
        if (!phoneRegex.test(cleanPhone)) {
          errors.push({ row, error: 'Invalid phone number format' });
          continue;
        }

        const formattedPhone = cleanPhone.startsWith('+') ? `whatsapp:${cleanPhone}` : `whatsapp:+91${cleanPhone.replace(/^0+/, '')}`;

        const existingUser = await User.findOne({ phone: formattedPhone });
        if (existingUser) {
          errors.push({ row, error: 'User already exists' });
          continue;
        }

        const project = await Project.findOne({ projectId, isDeleted: { $ne: true } });
        if (!project) {
          errors.push({ row, error: 'Project not found' });
          continue;
        }

        await User.create({
          name: name || 'Client',
          phone: formattedPhone,
          projectId,
          flatNo: flatNo || '-',
          role: 'CLIENT',
          status: 'active'
        });

        // Add to project's clients array atomically using $addToSet
        await Project.updateOne(
          { projectId },
          { $addToSet: { clients: formattedPhone } }
        );

        processed++;
      } catch (err) {
        errors.push({ row, error: err.message });
      }
    }

    try { fs.unlinkSync(filePath); } catch (_) {}

    return {
      processed,
      total,
      failed: errors.length,
      errors: errors.slice(0, 10) // Only send first 10 errors to avoid huge JSON payloads
    };

  } catch (streamErr) {
    try { fs.unlinkSync(filePath); } catch (_) {}
    throw new Error('Failed to parse CSV: ' + streamErr.message);
  }
};

const updateClientService = async (id, { name, phone, projectId, flatNo, status }) => {
  const client = await User.findById(id);
  if (!client) {
    const err = new Error('Client not found');
    err.statusCode = 404;
    throw err;
  }

  // If phone or projectId changed, we might need to update the Project clients array
  const oldPhone = client.phone;
  const oldProjectId = client.projectId;

  client.name = name || client.name;
  
  if (phone) {
    const cleanPhone = phone.replace('whatsapp:', '');
    const phoneRegex = /^\+?[0-9]{10,15}$/;
    if (!phoneRegex.test(cleanPhone)) {
      const err = new Error('Invalid phone number format. Must be 10-15 digits with optional + prefix');
      err.statusCode = 400;
      throw err;
    }
    client.phone = cleanPhone.startsWith('+') ? `whatsapp:${cleanPhone}` : `whatsapp:+91${cleanPhone.replace(/^0+/, '')}`;
  }

  client.projectId = projectId || client.projectId;
  client.flatNo = flatNo || client.flatNo;
  client.status = status || client.status;

  await client.save();

  // Sync project arrays if things changed
  if (oldPhone !== client.phone || oldProjectId !== client.projectId) {
    // Remove from old project atomically
    if (oldProjectId) {
      await Project.updateOne(
        { projectId: oldProjectId },
        { $pull: { clients: oldPhone } }
      );
    }
    // Add to new project atomically
    if (client.projectId) {
      await Project.updateOne(
        { projectId: client.projectId },
        { $addToSet: { clients: client.phone } }
      );
    }
  }

  return client;
};

const deleteClientService = async (id) => {
  const client = await User.findById(id);
  if (!client) {
    const err = new Error('Client not found');
    err.statusCode = 404;
    throw err;
  }

  client.isDeleted = true;
  client.deletedAt = new Date();
  client.status = 'inactive';
  await client.save();

  if (client.projectId) {
    await Project.updateOne(
      { projectId: client.projectId },
      { $pull: { clients: client.phone } }
    );
  }

  return client;
};

const restoreClientService = async (id, { name, flatNo, projectId, status }) => {
  const client = await User.findById(id);
  if (!client) {
    const err = new Error('Client not found');
    err.statusCode = 404;
    throw err;
  }

  if (!client.isDeleted) {
    const err = new Error('Client is not deleted');
    err.statusCode = 400;
    throw err;
  }

  // Restore client fields
  client.isDeleted = false;
  client.deletedAt = null;
  client.status = status || 'active';
  if (name) client.name = name;
  if (flatNo) client.flatNo = flatNo;
  
  if (projectId) {
    client.projectId = projectId;
    const project = await Project.findOne({ projectId });
    if (project) {
      client.assignedProjects = [project._id];
    }
  }

  await client.save();

  // Add to project's clients array atomically using $addToSet
  if (client.projectId) {
    await Project.updateOne(
      { projectId: client.projectId },
      { $addToSet: { clients: client.phone } }
    );
  }

  return client;
};

module.exports = {
  getAllClients,
  createClientService,
  importClientsFromCSV,
  updateClientService,
  deleteClientService,
  restoreClientService
};
