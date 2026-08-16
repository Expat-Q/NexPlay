/**
 * Standard API Response Formatter matching Section 65 of Specification
 */

function successResponse(data = {}, meta = {}) {
  return {
    success: true,
    data,
    meta: {
      timestamp: new Date().toISOString(),
      ...meta,
    },
  };
}

function errorResponse(code = 'INTERNAL_ERROR', message = 'An error occurred', statusCode = 500, details = null) {
  return {
    success: false,
    error: {
      code,
      message,
      statusCode,
      details,
      timestamp: new Date().toISOString(),
    },
  };
}

module.exports = {
  successResponse,
  errorResponse,
};
