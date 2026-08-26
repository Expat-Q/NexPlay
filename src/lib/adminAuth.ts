import { NextApiRequest, NextApiResponse } from 'next';
import { timingSafeEqual } from 'crypto';

/**
 * Admin key for privileged API routes (seeding, resets, bracket overrides).
 *
 * There is deliberately NO fallback value. A hardcoded default would mean that a
 * deployment which forgets to set ADMIN_SECRET_KEY silently exposes destructive
 * operations (including a full database wipe) to anyone who can read this repo.
 * When the variable is missing we fail closed instead.
 */
const EXPECTED_ADMIN_KEY = process.env.ADMIN_SECRET_KEY || '';

if (!EXPECTED_ADMIN_KEY && process.env.NODE_ENV === 'production') {
  console.error(
    '[SECURITY CRITICAL] ADMIN_SECRET_KEY is not set. All admin API routes will reject every request.'
  );
}

/** Constant-time string comparison that tolerates differing lengths. */
function safeEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return timingSafeEqual(bufA, bufB);
}

/**
 * Validates whether the incoming API request has the correct admin authorization key.
 * Checks `x-admin-key` header or `authorization` (Bearer) header.
 *
 * The request body is intentionally NOT accepted as a key source: bodies are logged
 * far more often than headers, and a key in a body is easy to leak via a proxy log.
 */
export function verifyAdminAuth(req: NextApiRequest, res: NextApiResponse): boolean {
  if (!EXPECTED_ADMIN_KEY) {
    res.status(503).json({
      success: false,
      error: 'ADMIN_DISABLED',
      message: 'Administrative operations are unavailable: ADMIN_SECRET_KEY is not configured.',
    });
    return false;
  }

  const headerKey = req.headers['x-admin-key'];
  const authHeader = req.headers.authorization;

  const providedKey =
    (typeof headerKey === 'string' ? headerKey : Array.isArray(headerKey) ? headerKey[0] : '') ||
    (typeof authHeader === 'string' ? authHeader.replace(/^Bearer\s+/i, '') : '');

  if (!providedKey || !safeEqual(providedKey, EXPECTED_ADMIN_KEY)) {
    res.status(401).json({
      success: false,
      error: 'UNAUTHORIZED_ADMIN',
      message: 'Valid x-admin-key header is required for administrative operations.',
    });
    return false;
  }

  return true;
}
