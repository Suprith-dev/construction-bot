const Project = require('../models/Project');
const User = require('../models/User');
const Update = require('../models/Update');
const ApiResponse = require('../utils/ApiResponse');

async function getDashboardSummary(req, res) {
  try {
    const [
      totalProjects,
      activeProjects,
      totalClients,
      activeClients,
      totalUpdates,
      todayUpdates,
      recentUpdates
    ] = await Promise.all([
      Project.countDocuments({ isDeleted: { $ne: true } }),
      Project.countDocuments({ status: 'active', isDeleted: { $ne: true } }),
      User.countDocuments({ role: 'client', isDeleted: { $ne: true } }),
      User.countDocuments({ role: 'client', status: 'active', isDeleted: { $ne: true } }),
      Update.countDocuments({}),
      Update.countDocuments({ createdAt: { $gte: new Date(new Date().setHours(0,0,0,0)) } }),
      Update.find({}).sort({ createdAt: -1 }).limit(5).lean()
    ]);

    const summary = {
      projects: { total: totalProjects, active: activeProjects },
      clients: { total: totalClients, active: activeClients, inactive: totalClients - activeClients },
      updates: { total: totalUpdates, today: todayUpdates },
      recentActivity: recentUpdates.map(u => ({
        id: u._id,
        projectId: u.projectId,
        message: u.message.slice(0, 100),
        sentCount: u.sentCount,
        createdAt: u.createdAt
      }))
    };

    return ApiResponse.success(res, summary, 'Dashboard summary retrieved successfully');
  } catch (err) {
    return ApiResponse.error(res, err.message, 500);
  }
}

async function getUpdates(req, res) {
  try {
    const page = parseInt(req.query.page, 10) || 1;
    const limit = parseInt(req.query.limit, 10) || 10;
    const skip = (page - 1) * limit;

    const query = {};

    if (req.query.projectId) {
      query.projectId = req.query.projectId;
    }

    if (req.query.search) {
      query.message = { $regex: req.query.search, $options: 'i' };
    }

    const [total, updates] = await Promise.all([
      Update.countDocuments(query),
      Update.find(query)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean()
    ]);

    return ApiResponse.paginated(res, updates, total, page, limit);
  } catch (err) {
    return ApiResponse.error(res, err.message, 500);
  }
}

module.exports = {
  getDashboardSummary,
  getUpdates
};
