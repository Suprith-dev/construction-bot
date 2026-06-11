const jwt = require('jsonwebtoken');
const User = require('../models/User');
const config = require('../../config/env');

const JWT_SECRET = config.jwt.secret;

const verifyToken = async (req, res, next) => {
  const token = req.cookies?.token 
    || (req.headers.authorization?.startsWith('Bearer ') 
        ? req.headers.authorization.split(' ')[1] 
        : null);

  if (!token) {
    return res.status(401).json({ success: false, error: 'Authentication required' });
  }

  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    const user = await User.findById(decoded.id);

    if (!user || user.status !== 'active') {
      return res.status(401).json({ success: false, error: 'Unauthorized: Invalid or inactive user' });
    }

    req.user = user;
    next();
  } catch (err) {
    return res.status(401).json({ success: false, error: 'Unauthorized: Invalid token' });
  }
};

const requireRole = (roles) => {
  const rolesArray = Array.isArray(roles) ? roles : [roles];
  return (req, res, next) => {
    const userRole = (req.user?.role || '').toUpperCase();
    const authorizedRoles = rolesArray.map(r => r.toUpperCase());
    if (!req.user || !authorizedRoles.includes(userRole)) {
      return res.status(403).json({ success: false, error: `Forbidden: Requires one of [${rolesArray.join(', ')}]` });
    }
    next();
  };
};

module.exports = { verifyToken, requireRole };
