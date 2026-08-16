const jwt = require('jsonwebtoken');
const { errorResponse } = require('../common/responseDto');

const JWT_SECRET = process.env.JWT_SECRET || 'baseminiappv2_super_secret_jwt_key_2026_sepolia';

// Whitelisted Admin Addresses (Lowercased)
const ADMIN_WALLETS = [
  '0x61846dcd0c6cc7e4d7c640ebfb1d0a2c159b632e', // Deployer / Platform Owner
  (process.env.ADMIN_WALLET || '').toLowerCase(),
].filter(Boolean);

/**
 * Generate signed JWT token
 */
function generateToken(payload) {
  return jwt.sign(payload, JWT_SECRET, { expiresIn: '24h' });
}

/**
 * Verify JWT Token Middleware
 */
function verifyToken(req, res, next) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json(errorResponse('UNAUTHORIZED', 'Authentication token required', 401));
  }

  const token = authHeader.split(' ')[1];
  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    req.user = decoded;
    next();
  } catch (err) {
    return res.status(401).json(errorResponse('UNAUTHORIZED', 'Invalid or expired authentication token', 401));
  }
}

/**
 * Optional Authentication Middleware (Guest or Authenticated)
 */
function optionalAuth(req, res, next) {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const token = authHeader.split(' ')[1];
    try {
      req.user = jwt.verify(token, JWT_SECRET);
    } catch (e) {
      // Ignore token errors for optional auth
    }
  }
  next();
}

/**
 * Require Admin Access Middleware
 */
function requireAdmin(req, res, next) {
  if (!req.user) {
    return res.status(401).json(errorResponse('UNAUTHORIZED', 'Authentication required for admin access', 401));
  }

  const userAddress = (req.user.address || '').toLowerCase();
  const isAdmin = req.user.role === 'admin' || req.user.isAdmin === true || ADMIN_WALLETS.includes(userAddress);

  if (!isAdmin) {
    return res.status(403).json(errorResponse('FORBIDDEN', 'Access denied: Admin role required', 403));
  }

  next();
}

module.exports = {
  generateToken,
  verifyToken,
  optionalAuth,
  requireAdmin,
  ADMIN_WALLETS,
};
