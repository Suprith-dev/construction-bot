const Analysis = require('../models/Analysis');
const Update = require('../models/Update');
const Project = require('../models/Project');
const User = require('../models/User');
const RetryQueue = require('../models/RetryQueue');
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

      // Find retry queue info
      const pendingRetries = await RetryQueue.find({ updateId: u._id, status: 'pending' }).sort({ nextRetryAt: 1 }).lean();

      let status = 'delivered';
      if (u.failedCount > 0 && u.sentCount > 0) status = 'partial';
      if (u.failedCount > 0 && u.sentCount === 0) status = 'failed';
      if (pendingRetries.length > 0) status = 'pending';

      return {
        id: u._id,
        date: u.createdAt,
        project: project ? project.projectName : u.projectId,
        projectId: u.projectId,
        stage,
        progress,
        summary: summary.substring(0, 150) + (summary.length > 150 ? '...' : ''),
        clientsSent: u.deliveredCount || u.sentCount || 0,
        failed: u.failedCount || 0,
        status,
        recipients: (u.deliveredCount || u.sentCount || 0) + (u.failedCount || 0),
        delivered: u.deliveredCount || u.sentCount || 0,
        deliveryRate: u.deliveryRate || 0,
        completedAt: u.completedAt || u.updatedAt,
        deliveryReports: u.deliveryReports || [],
        retryQueueCount: pendingRetries.length,
        nextRetryAt: pendingRetries[0]?.nextRetryAt || null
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
    const role = (req.user?.role || '').toUpperCase();

    if (role === 'SUPER_ADMIN') {
      const totalBuilders = await User.countDocuments({ role: 'BUILDER', isDeleted: { $ne: true } });
      const activeBuilders = await User.countDocuments({ role: 'BUILDER', status: 'active', isDeleted: { $ne: true } });
      
      const thirtyDaysAgo = new Date();
      thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
      const builderGrowth = await User.countDocuments({ role: 'BUILDER', createdAt: { $gte: thirtyDaysAgo }, isDeleted: { $ne: true } });

      const reportsCountByProject = await Analysis.aggregate([
        { $match: { status: 'completed' } },
        { $group: { _id: '$projectId', count: { $sum: 1 } } },
        { $sort: { count: -1 } },
        { $limit: 1 }
      ]);
      let mostActiveBuilder = 'N/A';
      if (reportsCountByProject.length > 0) {
        const activeProjectId = reportsCountByProject[0]._id;
        const project = await Project.findOne({ projectId: activeProjectId });
        if (project) {
          const builderUser = await User.findOne({ phone: project.ownerPhone || project.builderPhone });
          if (builderUser) {
            mostActiveBuilder = `${builderUser.name || builderUser.phone} (${reportsCountByProject[0].count} updates)`;
          }
        }
      }

      const totalProjects = await Project.countDocuments({ isDeleted: { $ne: true } });
      const activeProjects = await Project.countDocuments({
        $or: [
          { status: 'ACTIVE' },
          { status: { $exists: false } },
          { isArchived: false }
        ],
        isDeleted: { $ne: true }
      });
      
      const Transaction = require('../models/Transaction');
      const successfulTx = await Transaction.find({ status: 'successful' }).lean();
      const totalRevenue = successfulTx.reduce((sum, tx) => sum + (tx.amount || 0), 0);

      const planStarter = await User.countDocuments({ role: 'BUILDER', plan: 'Starter', isDeleted: { $ne: true } });
      const planProfessional = await User.countDocuments({ role: 'BUILDER', plan: 'Professional', isDeleted: { $ne: true } });
      const planEnterprise = await User.countDocuments({ role: 'BUILDER', plan: 'Enterprise', isDeleted: { $ne: true } });
      const planFree = await User.countDocuments({ role: 'BUILDER', plan: 'free', isDeleted: { $ne: true } });

      const activeSubscriptions = {
        Starter: planStarter,
        Professional: planProfessional,
        Enterprise: planEnterprise,
        Free: planFree
      };

      const recentBuilders = await User.find({ role: 'BUILDER', isDeleted: { $ne: true } })
        .sort({ createdAt: -1 })
        .limit(5)
        .lean();
      const recentTx = await Transaction.find()
        .populate('userId', 'name phone')
        .sort({ createdAt: -1 })
        .limit(5)
        .lean();

      const activity = [];
      for (const b of recentBuilders) {
        activity.push({
          id: `bld-${b._id}`,
          type: 'builder_signup',
          message: `Builder "${b.name || b.phone}" registered`,
          time: b.createdAt
        });
      }
      for (const tx of recentTx) {
        activity.push({
          id: `tx-${tx._id}`,
          type: 'payment',
          message: `Payment of ₹${tx.amount} by ${tx.userId?.name || tx.userId?.phone || 'unknown'} - Status: ${tx.status}`,
          time: tx.createdAt
        });
      }
      activity.sort((a, b) => new Date(b.time) - new Date(a.time));

      return res.status(200).json({
        success: true,
        role,
        stats: {
          totalBuilders,
          activeBuilders,
          builderGrowth,
          mostActiveBuilder,
          totalProjects,
          activeProjects,
          totalRevenue,
          activeSubscriptions
        },
        activity: activity.slice(0, 10)
      });

    } else if (role === 'BUILDER') {
      const builderProjects = await Project.find({
        $or: [
          { ownerPhone: req.user.phone },
          { builderPhone: req.user.phone }
        ],
        isDeleted: { $ne: true }
      }).lean();

      const builderProjectIds = builderProjects.map(p => p.projectId);

      const totalProjects = builderProjects.length;
      const activeProjects = await Project.countDocuments({
        $and: [
          {
            $or: [
              { ownerPhone: req.user.phone },
              { builderPhone: req.user.phone }
            ]
          },
          {
            $or: [
              { status: 'ACTIVE' },
              { status: { $exists: false } },
              { isArchived: false }
            ]
          }
        ],
        isDeleted: { $ne: true }
      });
      const totalClients = await User.countDocuments({
        role: 'CLIENT',
        projectId: { $in: builderProjectIds },
        isDeleted: { $ne: true }
      });

      const updatesSent = await Update.countDocuments({
        projectId: { $in: builderProjectIds }
      });

      const analyses = await Analysis.find({
        projectId: { $in: builderProjectIds }
      }).sort({ createdAt: -1 }).lean();

      const latestAnalysesMap = {};
      analyses.forEach(a => {
        if (!latestAnalysesMap[a.projectId]) {
          latestAnalysesMap[a.projectId] = a;
        }
      });
      const latestAnalyses = Object.values(latestAnalysesMap);
      const totalProgress = latestAnalyses.reduce((sum, a) => sum + (a.progressPercentage || a.progress || 0), 0);
      const averageProgress = latestAnalyses.length > 0 ? Math.round(totalProgress / latestAnalyses.length) : 0;

      const projectsDetails = builderProjects.map(p => {
        const projAnalysis = latestAnalysesMap[p.projectId];
        return {
          projectId: p.projectId,
          projectName: p.projectName,
          progress: projAnalysis ? (projAnalysis.progressPercentage || projAnalysis.progress || 0) : 0,
          stage: projAnalysis ? (projAnalysis.currentStage || projAnalysis.stage || 'Not Started') : 'Not Started',
          clientsCount: (p.clients || []).length
        };
      });

      const recentUpdates = await Update.find({ projectId: { $in: builderProjectIds } })
        .sort({ createdAt: -1 })
        .limit(5)
        .lean();
      const recentClients = await User.find({
        role: 'CLIENT',
        projectId: { $in: builderProjectIds },
        isDeleted: { $ne: true }
      })
        .sort({ createdAt: -1 })
        .limit(5)
        .lean();

      const activity = [];
      for (const u of recentUpdates) {
        const project = builderProjects.find(p => p.projectId === u.projectId);
        activity.push({
          id: `upd-${u._id}`,
          type: 'update',
          message: `Report broadcasted to clients for project "${project?.projectName || u.projectId}"`,
          time: u.createdAt
        });
      }
      for (const c of recentClients) {
        const project = builderProjects.find(p => p.projectId === c.projectId);
        activity.push({
          id: `cli-${c._id}`,
          type: 'join',
          message: `Client "${c.name || c.phone}" joined project "${project?.projectName || c.projectId}"`,
          time: c.createdAt
        });
      }
      activity.sort((a, b) => new Date(b.time) - new Date(a.time));

      return res.status(200).json({
        success: true,
        role,
        stats: {
          totalProjects,
          activeProjects,
          totalClients,
          updatesSent,
          averageProgress
        },
        projects: projectsDetails,
        activity: activity.slice(0, 10)
      });

    } else if (role === 'CLIENT') {
      const projectId = req.user.projectId;
      const project = await Project.findOne({ projectId, isDeleted: { $ne: true } }).lean();

      const latestAnalysis = await Analysis.findOne({ projectId }).sort({ createdAt: -1 }).lean();
      const timeline = await Update.find({ projectId }).sort({ createdAt: -1 }).limit(10).lean();

      const enrichedTimeline = await Promise.all(timeline.map(async (t) => {
        const matchingAnalysis = await Analysis.findOne({
          projectId,
          createdAt: { $lte: new Date(t.createdAt.getTime() + 5000) }
        }).sort({ createdAt: -1 }).lean();

        return {
          id: t._id,
          message: t.message,
          imageUrl: matchingAnalysis?.imageUrl || matchingAnalysis?.imagePath || null,
          progress: matchingAnalysis ? (matchingAnalysis.progressPercentage || matchingAnalysis.progress || 0) : null,
          stage: matchingAnalysis ? (matchingAnalysis.currentStage || matchingAnalysis.stage || null) : null,
          createdAt: t.createdAt
        };
      }));

      const recentPhotos = await Analysis.find({ projectId, imageUrl: { $ne: null } })
        .sort({ createdAt: -1 })
        .limit(6)
        .select('imageUrl currentStage progressPercentage createdAt')
        .lean();

      return res.status(200).json({
        success: true,
        role,
        project: project ? {
          projectId: project.projectId,
          projectName: project.projectName
        } : null,
        stats: {
          progress: latestAnalysis ? (latestAnalysis.progressPercentage || latestAnalysis.progress || 0) : 0,
          stage: latestAnalysis ? (latestAnalysis.currentStage || latestAnalysis.stage || 'Not Started') : 'Not Started',
          lastUpdate: latestAnalysis ? latestAnalysis.createdAt : null
        },
        latestReport: latestAnalysis ? {
          reportText: latestAnalysis.reportText || latestAnalysis.report || '',
          imageUrl: latestAnalysis.imageUrl || latestAnalysis.imagePath || null,
          createdAt: latestAnalysis.createdAt
        } : null,
        timeline: enrichedTimeline,
        photos: recentPhotos
      });
    }

    return res.status(403).json({ success: false, error: 'Access denied: Invalid role' });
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

    let deliveredCount = 0;
    let failedCount = 0;

    updatedReports.forEach(r => {
      if (['sent', 'delivered', 'read'].includes(r.status)) {
        deliveredCount++;
      } else if (['failed', 'undelivered'].includes(r.status)) {
        failedCount++;
      }
    });

    const total = updatedReports.length;
    const deliveryRate = total > 0 ? Math.round((deliveredCount / total) * 100) : 100;

    update.deliveryReports = updatedReports;
    update.deliveredCount = deliveredCount;
    update.sentCount = deliveredCount;
    update.failedCount = failedCount;
    update.deliveryRate = deliveryRate;
    await update.save();

    return res.status(200).json({ success: true, reports: updatedReports });
  } catch (err) {
    logger.error('[API] syncUpdateStatus failed:', err);
    return res.status(500).json({ success: false, error: err.message });
  }
}

module.exports = { getReports, getDashboardStats, syncUpdateStatus };
