const logger = require('../utils/logger');
const {
  createProjectService,
  getProjectsService,
  getProjectByIdService
} = require('../services/projectService');
const Project = require('../models/Project');
const User = require('../models/User');
const Update = require('../models/Update');
const Analysis = require('../models/Analysis');

async function createProject(req, res) {
  try {
    const project = await createProjectService(req.body, req.file, req.user?.phone);
    logger.info(`[API] Created new project: ${project.projectId}`);
    return res.status(201).json({ success: true, project });
  } catch (err) {
    logger.error('[API] createProject failed:', err.message);
    const status = err.statusCode || 500;
    return res.status(status).json({ success: false, error: err.message });
  }
}

async function getProjects(req, res) {
  try {
    const { status } = req.query;
    const projectStatus = (status || 'ACTIVE').toUpperCase();
    const projects = await getProjectsService(req.user, projectStatus);
    return res.status(200).json({ success: true, projects });
  } catch (err) {
    logger.error('[API] getProjects failed:', err.message);
    const status = err.statusCode || 500;
    return res.status(status).json({ success: false, error: err.message });
  }
}

async function getProjectById(req, res) {
  try {
    const { projectId } = req.params;
    logger.info(`[API] Fetching details for project: ${projectId}`);
    
    const project = await getProjectByIdService(projectId, req.user);
    return res.status(200).json({ success: true, project });
  } catch (err) {
    logger.error('[API] getProjectById failed:', err.message);
    const status = err.statusCode || 500;
    return res.status(status).json({ success: false, error: err.message });
  }
}

async function getProjectStats(req, res) {
  try {
    const { projectId } = req.params;
    const [project, totalClients, activeClients, totalUpdates, latestAnalysis] = await Promise.all([
      Project.findOne({ projectId }),
      User.countDocuments({ projectId, role: 'client', status: 'active', isDeleted: { $ne: true } }),
      User.countDocuments({ projectId, role: 'client', status: 'active', isDeleted: { $ne: true } }),
      Update.countDocuments({ projectId }),
      Analysis.findOne({ projectId }).sort({ createdAt: -1 }).lean()
    ]);

    if (!project) return res.status(404).json({ success: false, error: 'Project not found' });

    return res.status(200).json({
      success: true,
      stats: {
        projectId,
        projectName: project.projectName,
        totalClients,
        activeClients,
        inactiveClients: totalClients - activeClients,
        totalUpdates,
        latestStage: latestAnalysis?.stage || 'No updates yet',
        latestProgress: latestAnalysis?.progress || 0,
        lastUpdated: latestAnalysis?.createdAt || null,
        projectStatus: project.status
      }
    });
  } catch (err) {
    logger.error('[API] getProjectStats failed:', err.message);
    return res.status(500).json({ success: false, error: err.message });
  }
}

async function archiveProject(req, res) {
  try {
    const { projectId } = req.params;
    const project = await Project.findOne({ projectId, isDeleted: { $ne: true } });
    if (!project) {
      return res.status(404).json({ success: false, error: 'Project not found' });
    }

    project.status = 'ARCHIVED';
    project.archivedAt = new Date();
    project.archivedBy = req.user.phone;
    await project.save();

    logger.info(`Project ${project.projectId} archived by ${req.user.phone}`);

    return res.status(200).json({ success: true, message: 'Project archived successfully', project });
  } catch (err) {
    logger.error('[API] archiveProject failed:', err.message);
    return res.status(500).json({ success: false, error: err.message });
  }
}

async function restoreProject(req, res) {
  try {
    const { projectId } = req.params;
    const project = await Project.findOne({ projectId, isDeleted: { $ne: true } });
    if (!project) {
      return res.status(404).json({ success: false, error: 'Project not found' });
    }

    project.status = 'ACTIVE';
    await project.save();

    logger.info(`Project ${project.projectId} restored by ${req.user.phone}`);

    return res.status(200).json({ success: true, message: 'Project restored successfully', project });
  } catch (err) {
    logger.error('[API] restoreProject failed:', err.message);
    return res.status(500).json({ success: false, error: err.message });
  }
}

async function deleteProject(req, res) {
  try {
    const role = (req.user?.role || '').toLowerCase();
    if (role !== 'super_admin') {
      return res.status(403).json({
        success: false,
        message: 'Only Super Admins can permanently delete projects.'
      });
    }

    const { projectId } = req.params;
    const project = await Project.findOne({ projectId, isDeleted: { $ne: true } });
    if (!project) {
      return res.status(404).json({ success: false, error: 'Project not found' });
    }

    project.isDeleted = true;
    await project.save();

    logger.info(`Project ${project.projectId} permanently deleted by Super Admin ${req.user.phone}`);

    return res.status(200).json({ success: true, message: 'Project permanently deleted successfully' });
  } catch (err) {
    logger.error('[API] deleteProject failed:', err.message);
    return res.status(500).json({ success: false, error: err.message });
  }
}

module.exports = {
  createProject,
  getProjects,
  getProjectById,
  getProjectStats,
  archiveProject,
  restoreProject,
  deleteProject
};
