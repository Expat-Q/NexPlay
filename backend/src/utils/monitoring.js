const winston = require('winston');
const crypto = require('crypto');
require('dotenv').config();

// Create Structured Production Logger
const logger = winston.createLogger({
  level: process.env.LOG_LEVEL || 'info',
  format: winston.format.combine(
    winston.format.timestamp(),
    winston.format.errors({ stack: true }),
    winston.format.json()
  ),
  defaultMeta: { 
    service: 'base-sportfantasy-backend',
    env: process.env.NODE_ENV || 'production',
  },
  transports: [
    new winston.transports.Console({
      format: process.env.NODE_ENV === 'production' 
        ? winston.format.json() 
        : winston.format.combine(
            winston.format.colorize(),
            winston.format.printf(({ timestamp, level, message, reqId, method, url, statusCode, duration }) => {
              return `[${timestamp}] ${level}: ${reqId ? `[${reqId}] ` : ''}${method ? `${method} ${url} ${statusCode} (${duration})` : message}`;
            })
          ),
    }),
  ],
});

/**
 * Structured API Request Logger Middleware with Correlation IDs
 */
function logApiRequest(req, res, next) {
  const startTime = Date.now();
  const reqId = req.headers['x-request-id'] || crypto.randomUUID();
  req.reqId = reqId;
  res.setHeader('X-Request-ID', reqId);

  res.on('finish', () => {
    const duration = `${Date.now() - startTime}ms`;
    const level = res.statusCode >= 500 ? 'error' : res.statusCode >= 400 ? 'warn' : 'info';

    logger.log(level, 'HTTP_REQUEST', {
      reqId,
      method: req.method,
      url: req.originalUrl || req.url,
      statusCode: res.statusCode,
      duration,
      ip: req.ip || req.headers['x-forwarded-for'] || req.socket?.remoteAddress,
      userAgent: req.headers['user-agent'],
    });
  });

  next();
}

/**
 * Log Oracle / Escrow Alert
 */
function logEscrowAlert(level, message, details = {}) {
  logger.log(level, `[ESCROW_ALERT] ${message}`, {
    ...details,
    alertTimestamp: new Date().toISOString(),
  });
}

module.exports = {
  logger,
  logApiRequest,
  logEscrowAlert,
};