const jwt = require('jsonwebtoken');
const User = require('../models/User');

// verifyToken: confirms the request carries a valid JWT and attaches the
// authenticated user (minus password) to req.user for downstream handlers.
const verifyToken = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization || '';
    const [scheme, token] = authHeader.split(' ');

    if (scheme !== 'Bearer' || !token) {
      return res.status(401).json({ success: false, message: 'No token provided. Please log in.' });
    }

    let decoded;
    try {
      decoded = jwt.verify(token, process.env.JWT_SECRET);
    } catch (err) {
      const message = err.name === 'TokenExpiredError'
        ? 'Session expired. Please log in again.'
        : 'Invalid token. Please log in again.';
      return res.status(401).json({ success: false, message });
    }

    const user = await User.findById(decoded.id);
    if (!user || !user.isActive) {
      return res.status(401).json({ success: false, message: 'Account not found or deactivated.' });
    }

    req.user = user; // full mongoose doc, password excluded via schema `select: false`
    next();
  } catch (err) {
    console.error('verifyToken error:', err.message);
    return res.status(500).json({ success: false, message: 'Authentication error.' });
  }
};

// authorizeRoles: factory that returns middleware restricting access to the
// given roles. Use AFTER verifyToken. e.g. authorizeRoles('admin')
const authorizeRoles = (...allowedRoles) => {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ success: false, message: 'Not authenticated.' });
    }
    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: `Access denied. Requires role: ${allowedRoles.join(' or ')}.`,
      });
    }
    next();
  };
};

module.exports = { verifyToken, authorizeRoles };
