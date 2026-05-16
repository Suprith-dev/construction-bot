/**
 * Project Loader Middleware.
 *
 * Uses req.user.projectId to fetch the linked Project document
 * and attaches it to req.project.
 *
 * Must run AFTER identifySender middleware.
 */

const Project = require('../models/Project');
const logger = require('../utils/logger');

async function loadProject(req, _res, next) {
  try {
    if (!req.user || !req.user.projectId) {
      req.project = null;
      return next();
    }

    const project = await Project.findOne({ projectId: req.user.projectId });

    if (project) {
      req.project = project;
      logger.info(`🏗️ Project: ${project.projectName} (${project.projectId})`);
    } else {
      req.project = null;
      logger.warn(`Project not found for ID: ${req.user.projectId}`);
    }
  } catch (err) {
    logger.error('loadProject middleware error:', err.message);
    req.project = null;
  }

  next();
}

module.exports = { loadProject };
