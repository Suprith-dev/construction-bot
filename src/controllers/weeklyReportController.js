const path = require('path');
const fs = require('fs');
const WeeklyReport = require('../models/WeeklyReport');
const Project = require('../models/Project');
const logger = require('../utils/logger');

/**
 * Get the list of weekly reports according to RBAC.
 * - SUPER_ADMIN can view all.
 * - BUILDER can only view reports for their projects.
 * - CLIENT gets 403 Forbidden.
 */
async function getWeeklyReports(req, res) {
  try {
    const role = (req.user?.role || '').toUpperCase();
    
    if (role === 'CLIENT') {
      return res.status(403).json({ success: false, error: 'Access denied: Client cannot view weekly reports' });
    }

    let query = {};

    if (role === 'BUILDER') {
      const builderProjects = await Project.find({
        $or: [
          { ownerPhone: req.user.phone },
          { builderPhone: req.user.phone }
        ],
        isDeleted: { $ne: true }
      }).select('_id').lean();

      const projectIds = builderProjects.map(p => p._id);
      query = { projectId: { $in: projectIds } };
    } else if (role !== 'SUPER_ADMIN') {
      return res.status(403).json({ success: false, error: 'Access denied: Invalid role' });
    }

    const reports = await WeeklyReport.find(query).sort({ weekStart: -1, generatedAt: -1 }).lean();
    return res.status(200).json({ success: true, reports });
  } catch (err) {
    logger.error('[WeeklyReport API] getWeeklyReports failed:', err);
    return res.status(500).json({ success: false, error: err.message });
  }
}

/**
 * Downloads a weekly report Excel file.
 * Verifies RBAC before serving the file.
 */
async function downloadWeeklyReport(req, res) {
  try {
    const { id } = req.params;
    const report = await WeeklyReport.findById(id);

    if (!report) {
      return res.status(404).json({ success: false, error: 'Weekly report not found' });
    }

    const role = (req.user?.role || '').toUpperCase();

    if (role === 'CLIENT') {
      return res.status(403).json({ success: false, error: 'Access denied: Client cannot download weekly reports' });
    }

    if (role === 'BUILDER') {
      const project = await Project.findById(report.projectId);
      if (!project || (project.ownerPhone !== req.user.phone && project.builderPhone !== req.user.phone)) {
        return res.status(403).json({ success: false, error: 'Forbidden: You do not have access to this project\'s report' });
      }
    } else if (role !== 'SUPER_ADMIN') {
      return res.status(403).json({ success: false, error: 'Access denied: Invalid role' });
    }

    const absolutePath = path.join(process.cwd(), report.excelPath);

    if (!fs.existsSync(absolutePath)) {
      logger.error(`[WeeklyReport API] File not found on disk: ${absolutePath}`);
      return res.status(404).json({ success: false, error: 'Excel report file was not found on the server' });
    }

    return res.download(absolutePath, path.basename(absolutePath));
  } catch (err) {
    logger.error('[WeeklyReport API] downloadWeeklyReport failed:', err);
    return res.status(500).json({ success: false, error: err.message });
  }
}

module.exports = {
  getWeeklyReports,
  downloadWeeklyReport
};
