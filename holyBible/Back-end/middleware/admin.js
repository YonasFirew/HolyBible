const { protect } = require('./auth');

// Admin authorization middleware
exports.adminProtect = [...protect, (req, res, next) => {
  if (req.user.role !== 'admin' && req.user.role !== 'moderator') {
    return res.status(403).json({
      success: false,
      message: 'Access denied. Admin privileges required.'
    });
  }
  next();
}];

// Strict admin-only middleware (no moderators)
exports.strictAdmin = [...protect, (req, res, next) => {
  if (req.user.role !== 'admin') {
    return res.status(403).json({
      success: false,
      message: 'Access denied. Strict admin privileges required.'
    });
  }
  next();
}];

// Moderator or admin middleware
exports.moderatorOrAdmin = [...protect, (req, res, next) => {
  if (req.user.role !== 'moderator' && req.user.role !== 'admin') {
    return res.status(403).json({
      success: false,
      message: 'Access denied. Moderator or admin privileges required.'
    });
  }
  next();
}];