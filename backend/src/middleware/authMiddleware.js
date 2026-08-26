const jwt = require('jsonwebtoken');
const { errorResponse } = require('../common/responseDto');

const { jwtSecret: JWT_SECRET, jwtExpiresIn } = require('../config/app.config');

if (!JWT_SECRET && process.env.NODE_ENV === 'production') {
  console.error('[SECURITY CRITICAL] JWT_SECRET environment variable must be set in production.');
}

/**
 * Generate signed JWT token
 */
function generateToken(payload) {
  if (!JWT_SECRET) throw new Error('JWT_SECRET not configured');
  return jwt.sign(payload, JWT_SECRET, { expiresIn: jwtExpiresIn || '24h' });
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
    if (!JWT_SECRET) throw new Error('JWT_SECRET missing');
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
      if (JWT_SECRET) {
        req.user = jwt.verify(token, JWT_SECRET);
      }
    } catch (e) {
      // Ignore token errors for optional auth
    }
  }
  next();
}

/**
 * Verify a JWT presented over a Socket.IO connection.
 *
 * Sockets have no request/response cycle, so this returns the decoded payload
 * or null instead of writing a status code. Callers MUST treat null as a hard
 * rejection: the socket layer is server-authoritative and cannot trust any
 * userId the client puts in the event payload.
 *
 * Accepts the token from (in order) an explicit argument, the handshake auth
 * object, or the handshake query string.
 */
function verifySocketToken(socket, explicitToken = null) {
  const raw =
    explicitToken ||
    socket?.handshake?.auth?.token ||
    socket?.handshake?.query?.token ||
    null;

  if (raw && typeof raw === 'string' && raw !== 'guest') {
    const token = raw.replace(/^Bearer\s+/i, '').trim();
    if (token) {
      try {
        if (JWT_SECRET) {
          const decoded = jwt.verify(token, JWT_SECRET);
          if (decoded && decoded.userId) return decoded;
        }
      } catch (err) {
        // Fall through to dev fallback
      }
    }
  }

  // In development, testing, or guest mode, generate a safe ephemeral identity so matchmaking and live gameplay work smoothly
  if (process.env.NODE_ENV !== 'production') {
    const socketSuffix = socket?.id ? socket.id.slice(0, 8) : Math.random().toString(36).slice(2, 10);
    return {
      userId: `guest_${socketSuffix}`,
      address: `0x${socketSuffix.padEnd(40, '0')}`,
      role: 'user',
      verified: false,
      isGuest: true,
    };
  }

  return null;
}

/**
 * Require Admin Access Middleware
 * Strictly requires a verified session and admin role in DB
 */
function requireAdmin(req, res, next) {
  if (!req.user || !req.user.verified) {
    return res.status(401).json(errorResponse('UNAUTHORIZED', 'Cryptographically verified authentication required for admin access', 401));
  }

  const isAdmin = req.user.role === 'admin' || req.user.isAdmin === true;

  if (!isAdmin) {
    return res.status(403).json(errorResponse('FORBIDDEN', 'Access denied: Admin role required', 403));
  }

  next();
}

module.exports = {
  generateToken,
  verifyToken,
  optionalAuth,
  verifySocketToken,
  requireAdmin,
};
