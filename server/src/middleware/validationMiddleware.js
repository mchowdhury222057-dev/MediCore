const { validationResult } = require('express-validator');
const ApiError = require('../utils/ApiError');

/**
 * Runs after express-validator check() rules and rejects with a 400
 * listing the first validation failure.
 */
function validate(req, res, next) {
  const errors = validationResult(req);
  if (errors.isEmpty()) return next();

  const first = errors.array()[0];
  next(ApiError.badRequest(first.msg));
}

module.exports = { validate };
