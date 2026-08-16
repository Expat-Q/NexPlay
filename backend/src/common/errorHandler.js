const { errorResponse } = require('./responseDto');
const { logger } = require('../utils/monitoring');

let Sentry = null;
if (process.env.SENTRY_DSN) {
  try {
    Sentry = require('@sentry/node');
    Sentry.init({
      dsn: process.env.SENTRY_DSN,
      environment: process.env.NODE_ENV || 'production',
      tracesSampleRate: 1.0,
    });
    console.log('⚡ Sentry Error Tracking initialized on backend');
  } catch (e) {
    console.warn('⚠️ Sentry initialization skipped:', e.message);
  }
}

function errorHandler(err, req, res, next) {
  const statusCode = err.statusCode || err.status || 500;
  const errorCode = err.code || (statusCode === 404 ? 'NOT_FOUND' : statusCode === 400 ? 'BAD_REQUEST' : statusCode === 401 ? 'UNAUTHORIZED' : 'INTERNAL_SERVER_ERROR');

  // Log structured error
  logger.error('API_ERROR_HANDLED', {
    reqId: req.reqId,
    path: req.originalUrl || req.url,
    method: req.method,
    statusCode,
    errorCode,
    errorMessage: err.message,
    stack: process.env.NODE_ENV === 'development' ? err.stack : undefined,
  });

  // Capture exception in Sentry for critical 500 server errors
  if (Sentry && statusCode >= 500) {
    Sentry.captureException(err, {
      extra: {
        reqId: req.reqId,
        path: req.originalUrl,
        method: req.method,
      },
    });
  }

  res.status(statusCode).json(
    errorResponse(errorCode, err.message || 'An unexpected error occurred', statusCode)
  );
}

module.exports = {
  errorHandler,
};
