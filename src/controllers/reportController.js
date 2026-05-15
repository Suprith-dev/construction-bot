const Analysis = require('../models/Analysis');
const Update = require('../models/Update');
const Project = require('../models/Project');
const User = require('../models/User');
const logger = require('../utils/logger');

async function getReports(req, res) {
  try {
    // We get reports primarily from the Updates collection as they represent actual broadcasts
    const updates = await Update.find().sort({ createdAt: -1 }).lean();
    
    const reports = await Promise.all(updates.map(async (u) => {
      const project = await Project.findOne({ projectId: u.projectId });
      
      // Attempt to find the matching Analysis to get stage and progress
      // Since they are created together, matching by projectId and roughly same time is good enough,
      // or we can just fetch the most recent analysis before this update.
      // Increase buffer to 5 seconds to ensure we catch the analysis created just before the update
      const analysis = await Analysis.findOne({ 
        projectId: u.projectId, 
        createdAt: { $lte: new Date(u.createdAt.getTime() + 5000) } 
      }).sort({ createdAt: -1 });

      let stage = 'Unknown';
      let progress = 0;
      let summary = u.message;

      if (analysis) {
        stage = analysis.stage || stage;
        progress = analysis.progress || progress;
      }

      // Extract a short summary from the full report string
      const lines = u.message.split('\n');
      const visibleWorkLineIndex = lines.findIndex(l => l.includes('Visible Work:'));
      if (visibleWorkLineIndex !== -1 && lines.length > visibleWorkLineIndex + 1) {
         summary = lines.slice(visibleWorkLineIndex + 1, visibleWorkLineIndex + 3).join(' ');
      }

      let status = 'delivered';
      if (u.failedCount > 0 && u.sentCount > 0) status = 'partial';
      if (u.failedCount > 0 && u.sentCount === 0) status = 'failed';

      return {
        id: u._id,
        date: u.createdAt,
        project: project ? project.projectName : u.projectId,
        projectId: u.projectId,
        stage,
        progress,
        summary: summary.substring(0, 150) + (summary.length > 150 ? '...' : ''),
        clientsSent: u.sentCount,
        failed: u.failedCount,
        status,
      };
    }));

    return res.status(200).json({ success: true, reports });
  } catch (err) {
    logger.error('[API] getReports failed:', err);
    return res.status(500).json({ success: false, error: err.message });
  }
}

async function getDashboardStats(req, res) {
  try {
    const totalProjects = await Project.countDocuments();
    const activeProjects = await Project.countDocuments({ status: 'active' });
    const totalClients = await User.countDocuments({ role: 'client' });
    
    // Updates this month
    const startOfMonth = new Date();
    startOfMonth.setDate(1);
    startOfMonth.setHours(0, 0, 0, 0);
    const updatesSentThisMonth = await Update.countDocuments({ createdAt: { $gte: startOfMonth } });

    // Recent activity combining joins and updates
    const recentUpdates = await Update.find().sort({ createdAt: -1 }).limit(3).lean();
    const recentUsers = await User.find({ role: 'client' }).sort({ createdAt: -1 }).limit(3).lean();
    
    let activity = [];
    
    for (let u of recentUpdates) {
      const project = await Project.findOne({ projectId: u.projectId });
      activity.push({
        id: `upd-${u._id}`,
        type: u.failedCount > 0 ? 'alert' : 'update',
        message: u.failedCount > 0 
          ? `${u.failedCount} delivery failed for ${project?.projectName || u.projectId}`
          : `Update sent to ${u.sentCount} clients for ${project?.projectName || u.projectId}`,
        time: u.createdAt,
        project: u.projectId,
      });
    }

    for (let u of recentUsers) {
      const project = await Project.findOne({ projectId: u.projectId });
      activity.push({
        id: `usr-${u._id}`,
        type: 'join',
        message: `${u.name || 'A client'} joined ${project?.projectName || u.projectId}`,
        time: u.createdAt,
        project: u.projectId,
      });
    }

    // Sort combined activity descending
    activity.sort((a, b) => new Date(b.time) - new Date(a.time));
    activity = activity.slice(0, 6);

    return res.status(200).json({
      success: true,
      stats: { totalProjects, totalClients, updatesSentThisMonth, activeProjects },
      activity
    });
  } catch (err) {
    logger.error('[API] getDashboardStats failed:', err);
    return res.status(500).json({ success: false, error: err.message });
  }
}

async function syncUpdateStatus(req, res) {
  try {
    const { id } = req.params;
    const { getClient } = require('../utils/twilioHelper');
    const update = await Update.findById(id);
    
    if (!update || !update.deliveryReports) {
      return res.status(404).json({ success: false, error: 'Update or reports not found' });
    }

    const twilioClient = getClient();
    const updatedReports = await Promise.all(update.deliveryReports.map(async (report) => {
      try {
        if (report.sid) {
          const msg = await twilioClient.messages(report.sid).fetch();
          return { ...report, status: msg.status };
        }
        return report;
      } catch (e) {
        return report;
      }
    }));

    update.deliveryReports = updatedReports;
    await update.save();

    return res.status(200).json({ success: true, reports: updatedReports });
  } catch (err) {
    logger.error('[API] syncUpdateStatus failed:', err);
    return res.status(500).json({ success: false, error: err.message });
  }
}

module.exports = { getReports, getDashboardStats, syncUpdateStatus };
