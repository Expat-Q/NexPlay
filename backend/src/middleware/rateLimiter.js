const rateLimit = require('express-rate-limit');
const { errorResponse } = require('../common/responseDto');

/**
 * Standard Global API Rate Limiter
 * 120 requests per 1 minute window
 */
const globalLimiter = rateLimit({
  windowMs: 1 * 60 * 1000,
  max: 120,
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
 * 20 requests per 1 minute window (prevents replay/brute-force)
 */
const authLimiter = rateLimit({
  windowMs: 1 * 60 * 1000,
  max: 20,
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
 * 30 requests per 1 minute window (protects upstream API quotas)
 */
const nftProxyLimiter = rateLimit({
  windowMs: 1 * 60 * 1000,
  max: 30,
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
