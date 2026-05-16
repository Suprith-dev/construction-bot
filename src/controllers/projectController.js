const logger = require('../utils/logger');
const {
  createProjectService,
  getProjectsService,
  getProjectByIdService
} = require('../services/projectService');

async function createProject(req, res) {
  try {
    const project = await createProjectService(req.body, req.file);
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
    const projects = await getProjectsService();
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
    
    const project = await getProjectByIdService(projectId);
    return res.status(200).json({ success: true, project });
  } catch (err) {
    logger.error('[API] getProjectById failed:', err.message);
    const status = err.statusCode || 500;
    return res.status(status).json({ success: false, error: err.message });
  }
}

module.exports = { createProject, getProjects, getProjectById };
