const rateLimit = require('express-rate-limit');
const { errorResponse } = require('../common/responseDto');

const isDev = process.env.NODE_ENV !== 'production';

/**
 * Standard Global API Rate Limiter
 * 300 requests per 1 minute window in prod, unlimited in dev
 */
const globalLimiter = rateLimit({
  windowMs: 1 * 60 * 1000,
  max: isDev ? 10000 : 300,
  skip: (req) => isDev || req.ip === '127.0.0.1' || req.ip === '::1' || req.hostname === 'localhost',
  standardHeaders: true,
  legacyHeaders: false,
  handler: (req, res) => {
    return res.status(429).json(
      errorResponse('RATE_LIMIT_EXCEEDED', 'Too many requests, please slow down', 429)
    );
  },
});

/**
 * Strict Authentication / Wallet Verification Rate Limiter
 * 60 requests per 1 minute window (prevents replay/brute-force)
 */
const authLimiter = rateLimit({
  windowMs: 1 * 60 * 1000,
  max: isDev ? 10000 : 60,
  skip: (req) => isDev || req.ip === '127.0.0.1' || req.ip === '::1' || req.hostname === 'localhost',
  standardHeaders: true,
  legacyHeaders: false,
  handler: (req, res) => {
    return res.status(429).json(
      errorResponse('AUTH_RATE_LIMIT_EXCEEDED', 'Too many authentication attempts, please try again in 1 minute', 429)
    );
  },
});

/**
 * OpenSea & External NFT Proxy Rate Limiter
 * 100 requests per 1 minute window
 */
const nftProxyLimiter = rateLimit({
  windowMs: 1 * 60 * 1000,
  max: isDev ? 10000 : 100,
  skip: (req) => isDev || req.ip === '127.0.0.1' || req.ip === '::1' || req.hostname === 'localhost',
  standardHeaders: true,
  legacyHeaders: false,
  handler: (req, res) => {
    return res.status(429).json(
      errorResponse('NFT_RATE_LIMIT_EXCEEDED', 'NFT metadata rate limit reached, please try again shortly', 429)
    );
  },
});

module.exports = {
  globalLimiter,
  authLimiter,
  nftProxyLimiter,
};
