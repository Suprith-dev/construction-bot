const fs = require('fs');
const csv = require('fast-csv');
const User = require('../models/User');
const Project = require('../models/Project');

const getAllClients = async (filters = {}, page = 1, limit = 50) => {
  const query = { role: 'client', isDeleted: { $ne: true } };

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

const createClientService = async ({ name, phone, projectId, flatNo }) => {
  if (!phone || !projectId) {
    const err = new Error('Phone and projectId are required');
    err.statusCode = 400;
    throw err;
  }

  const cleanPhone = phone.replace('whatsapp:', '');
  const phoneRegex = /^\+?[0-9]{10,15}$/;
  if (!phoneRegex.test(cleanPhone)) {
    const err = new Error('Invalid phone number format. Must be 10-15 digits with optional + prefix');
    err.statusCode = 400;
    throw err;
  }

  const existingUser = await User.findOne({ phone });
  if (existingUser) {
    const err = new Error('Client with this phone already exists');
    err.statusCode = 400;
    throw err;
  }

  const project = await Project.findOne({ projectId });
  if (!project) {
    const err = new Error('Project not found');
    err.statusCode = 404;
    throw err;
  }

  const newClient = await User.create({
    name,
    phone,
    projectId,
    flatNo,
    role: 'client',
    status: 'active'
  });

  // Add client phone to project's clients array
  if (!project.clients.includes(phone)) {
    project.clients.push(phone);
    await project.save();
  }

  return newClient;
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

        const formattedPhone = cleanPhone.startsWith('+') ? cleanPhone : `whatsapp:+91${cleanPhone.replace(/^0+/, '')}`;

        const existingUser = await User.findOne({ phone: { $in: [formattedPhone, cleanPhone, `whatsapp:${cleanPhone}`] } });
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
          role: 'client',
          status: 'active'
        });

        if (!project.clients.includes(formattedPhone)) {
          project.clients.push(formattedPhone);
          await project.save();
        }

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
  client.phone = phone || client.phone;
  client.projectId = projectId || client.projectId;
  client.flatNo = flatNo || client.flatNo;
  client.status = status || client.status;

  await client.save();

  // Sync project arrays if things changed
  if (oldPhone !== client.phone || oldProjectId !== client.projectId) {
    // Remove from old project
    const oldProject = await Project.findOne({ projectId: oldProjectId });
    if (oldProject) {
      oldProject.clients = oldProject.clients.filter(p => p !== oldPhone);
      await oldProject.save();
    }
    // Add to new project
    const newProject = await Project.findOne({ projectId: client.projectId });
    if (newProject && !newProject.clients.includes(client.phone)) {
      newProject.clients.push(client.phone);
      await newProject.save();
    }
  }

  return client;
};

const deleteClientService = async (id) => {
  const client = await User.findByIdAndDelete(id);
  if (!client) {
    const err = new Error('Client not found');
    err.statusCode = 404;
    throw err;
  }

  // Remove from project array
  const project = await Project.findOne({ projectId: client.projectId });
  if (project) {
    project.clients = project.clients.filter(p => p !== client.phone);
    await project.save();
  }

  return client;
};

module.exports = {
  getAllClients,
  createClientService,
  importClientsFromCSV,
  updateClientService,
  deleteClientService
};
