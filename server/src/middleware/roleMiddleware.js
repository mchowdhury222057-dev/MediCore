const ApiError = require('../utils/ApiError');

/**
 * Restricts a route to the given roles. SUPER_ADMIN always passes.
 * Usage: authorize('ADMIN', 'RECEPTIONIST')
 */
const authorize = (...allowedRoles) => (req, res, next) => {
  if (!req.user) {
    return next(ApiError.unauthorized());
  }
  if (req.user.role === 'SUPER_ADMIN' || allowedRoles.includes(req.user.role)) {
    return next();
  }
  return next(ApiError.forbidden('You do not have permission to perform this action'));
};

module.exports = { authorize };
