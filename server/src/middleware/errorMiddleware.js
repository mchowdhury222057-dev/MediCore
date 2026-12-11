const ApiError = require('../utils/ApiError');

function notFoundHandler(req, res, next) {
  next(ApiError.notFound(`Route not found: ${req.method} ${req.originalUrl}`));
}

// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  let statusCode = err.statusCode || 500;
  let message = err.message || 'Internal server error';

  // Prisma known error codes (raised for relations Prisma manages itself)
  if (err.code === 'P2002') {
    statusCode = 409;
    const target = Array.isArray(err.meta?.target) ? err.meta.target.join(', ') : err.meta?.target;
    message = `A record with this ${target || 'value'} already exists`;
  } else if (err.code === 'P2025') {
    statusCode = 404;
    message = 'Requested record was not found';
  } else if (err.code === 'P2003') {
    statusCode = 400;
    message = 'Invalid reference to a related record';
  } else if (/foreign key constraint/i.test(err.message || '')) {
    // Raw Postgres RESTRICT violations surface as PrismaClientUnknownRequestError
    // (no .code) rather than P2003, so they need to be caught by message instead.
    statusCode = 409;
    message = 'This record cannot be deleted because other records still reference it';
  }

  if (statusCode === 500) {
    console.error(err);
    message = 'Internal server error';
  }

  res.status(statusCode).json({
    success: false,
    message,
  });
}

module.exports = { notFoundHandler, errorHandler };
