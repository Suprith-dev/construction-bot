const fs = require('fs');
const path = require('path');
const Project = require('../models/Project');
const User = require('../models/User');
const Update = require('../models/Update');
const Analysis = require('../models/Analysis');
const { DEFAULT_BUILDER_PHONE } = require('../../config/constants');
const logger = require('../utils/logger');
const config = require('../../config/env');

const createProjectService = async (data, file, ownerPhone) => {
  const { projectName, location, towers, floors, completionDate, description } = data;

  if (!projectName) {
    const err = new Error('projectName is required');
    err.statusCode = 400;
    throw err;
  }
  if (!file) {
    const err = new Error('referenceImage is required');
    err.statusCode = 400;
    throw err;
  }

  // Generate unique ID like SKYLINE, GREENVALLEY
  const projectId = projectName.replace(/[^a-zA-Z0-9]/g, '').toUpperCase().substring(0, 15);

  // Validate uniqueness
  const existing = await Project.findOne({ projectId, isDeleted: { $ne: true } });
  if (existing) {
    try { fs.unlinkSync(file.path); } catch (_) {}
    const err = new Error(`Project ID ${projectId} already exists. Try a different name.`);
    err.statusCode = 400;
    throw err;
  }

  const publicBase = config.publicUrl || 'http://localhost:3000';
  const filename = path.basename(file.path);
  let publicImageUrl = `${publicBase.replace(/\/$/, '')}/public/uploads/${filename}`;

  if (publicImageUrl.includes('ngrok-free.app')) {
    publicImageUrl += '?ngrok-skip-browser-warning=1';
  }

  const project = await Project.create({
    projectId,
    projectName,
    location,
    towers: towers ? parseInt(towers) : 1,
    floors: floors ? parseInt(floors) : 1,
    completionDate: completionDate ? new Date(completionDate) : null,
    description,
    referenceImageUrl: publicImageUrl,
    builderPhone: config.adminPhone || DEFAULT_BUILDER_PHONE,
    ownerPhone: ownerPhone || config.adminPhone || DEFAULT_BUILDER_PHONE,
    status: 'ACTIVE',
  });

  return project;
};

const getProjectsService = async (user, status = 'ACTIVE') => {
  let query = { isDeleted: { $ne: true } };

  if (status === 'ACTIVE') {
    query.$and = [
      {
        $or: [
          { status: 'ACTIVE' },
          { status: { $exists: false } }
        ]
      }
    ];
  } else {
    query.status = status;
  }

  if (user && user.role === 'BUILDER') {
    if (!query.$and) query.$and = [];
    query.$and.push({
      $or: [
        { projectId: user.projectId },
        { builders: user._id },
        { ownerPhone: user.phone },
        { builderPhone: user.phone },
        { ownerPhone: { $exists: false } }
      ]
    });
  }

  const projects = await Project.find(query).sort({ createdAt: -1 }).lean();

  // Fix N+1 Query Problem by using aggregation/Promise.all properly
  const projectStats = await Promise.all(projects.map(async (p) => {
    const [clientsCount, updatesCount, latestAnalysis] = await Promise.all([
      User.countDocuments({ projectId: p.projectId, role: { $in: ['CLIENT', 'client'] }, status: 'active', isDeleted: { $ne: true } }),
      Update.countDocuments({ projectId: p.projectId }),
      Analysis.findOne({ projectId: p.projectId }).sort({ createdAt: -1 }).lean()
    ]);

    return {
      id: p.projectId,
      name: p.projectName,
      location: p.location,
      towers: p.towers,
      floors: p.floors,
      status: p.status,
      clientsCount,
      updatesCount,
      startDate: p.createdAt,
      expectedCompletion: p.completionDate,
      builderPhone: p.builderPhone,
      referenceImageUrl: p.referenceImageUrl,
      progress: latestAnalysis?.progress || 0,
      stage: latestAnalysis?.stage || 'Planning'
    };
  }));

  return projectStats;
};

const getProjectByIdService = async (projectId, user) => {
  const project = await Project.findOne({ projectId, isDeleted: { $ne: true } }).lean();

  if (!project) {
    const err = new Error('Project not found');
    err.statusCode = 404;
    throw err;
  }

  if (user && user.role === 'BUILDER') {
    const isAssociated = project.projectId === user.projectId || 
                         (project.builders && project.builders.some(bId => bId.toString() === user._id.toString()));
    if (!isAssociated) {
      const err = new Error('Forbidden: You do not have access to this project');
      err.statusCode = 403;
      throw err;
    }
  }

  const [clientsCount, updatesCount, latestAnalysis, buildersList, clientsList] = await Promise.all([
    User.countDocuments({ projectId, role: { $in: ['CLIENT', 'client'] }, status: 'active', isDeleted: { $ne: true } }),
    Update.countDocuments({ projectId }),
    Analysis.findOne({ projectId }).sort({ createdAt: -1 }).lean(),
    User.find({ projectId, role: { $in: ['BUILDER', 'builder'] }, isDeleted: { $ne: true } }).select('name email phone').lean(),
    User.find({ projectId, role: { $in: ['CLIENT', 'client'] }, isDeleted: { $ne: true } }).select('name email phone').lean()
  ]);

  return {
    id: project.projectId,
    name: project.projectName,
    location: project.location,
    status: project.status,
    clientsCount,
    updatesCount,
    startDate: project.createdAt,
    expectedCompletion: project.completionDate,
    referenceImageUrl: project.referenceImageUrl,
    progress: latestAnalysis?.progress || 0,
    stage: latestAnalysis?.stage || 'Planning',
    builders: buildersList.map(b => ({ id: b._id, name: b.name || 'Unnamed Builder', email: b.email, phone: b.phone })),
    clients: clientsList.map(c => ({ id: c._id, name: c.name || 'Unnamed Client', email: c.email, phone: c.phone }))
  };
};

module.exports = {
  createProjectService,
  getProjectsService,
  getProjectByIdService
};
