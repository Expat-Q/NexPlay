import type { NextApiRequest } from 'next';
import crypto from 'crypto';

/**
 * Server-side JWT session verification helper for Next.js API routes.
 * 
 * Verifies cryptographic signatures issued by /api/v1/auth/wallet/verify or /api/auth/social-session.
 */

const JWT_SECRET = process.env.JWT_SECRET || (process.env.NODE_ENV !== 'production' ? 'bsf_super_secret_jwt_key_2026_dev' : '');

if (!JWT_SECRET && process.env.NODE_ENV === 'production') {
  console.error('[SECURITY CRITICAL] JWT_SECRET environment variable is missing in production!');
}

export interface DecodedSession {
  userId?: string;
  address?: string;
  role?: string;
  isAdmin?: boolean;
  verified?: boolean;
  provider?: string;
  exp?: number;
  iat?: number;
}

/**
 * Decode and cryptographically verify an HS256 JWT string.
 */
export function verifyJwtToken(token: string): DecodedSession | null {
  if (!token || typeof token !== 'string') return null;

  const cleanToken = token.replace(/^Bearer\s+/i, '').trim();
  const parts = cleanToken.split('.');
  if (parts.length !== 3) return null;

  const [headerB64, payloadB64, signatureB64] = parts;

  try {
    const unsignedToken = `${headerB64}.${payloadB64}`;
    
    // In production, secret must be explicitly configured
    const secret = JWT_SECRET;
    if (!secret) return null;

    const expectedSignature = crypto
      .createHmac('sha256', secret)
      .update(unsignedToken)
      .digest('base64url');

    // Constant-time signature comparison to prevent timing attacks
    const sigBuf = Buffer.from(signatureB64);
    const expectedBuf = Buffer.from(expectedSignature);

    if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
      return null;
    }

    const payloadJson = Buffer.from(payloadB64, 'base64url').toString('utf8');
    const decoded: DecodedSession = JSON.parse(payloadJson);

    // Expiry check
    if (decoded.exp && Date.now() / 1000 > decoded.exp) {
      return null;
    }

    return decoded;
  } catch {
    return null;
  }
}

/**
 * Extract and verify authenticated session from a NextApiRequest.
 */
export function getAuthenticatedSession(req: NextApiRequest): DecodedSession | null {
  const authHeader = req.headers.authorization;
  const bodyToken = (req.body && typeof req.body === 'object') ? req.body.token : null;
  const rawToken = (typeof authHeader === 'string' ? authHeader : '') || (typeof bodyToken === 'string' ? bodyToken : '');

  if (rawToken) {
    const session = verifyJwtToken(rawToken);
    if (session) return session;
  }

  // Development / Testing Fallback for local sandbox testing
  if (process.env.NODE_ENV !== 'production') {
    const devWallet = req.body?.userWallet || req.body?.playerAddress || req.query?.wallet;
    if (devWallet && typeof devWallet === 'string' && devWallet.startsWith('0x')) {
      return {
        userId: devWallet.toLowerCase(),
        address: devWallet.toLowerCase(),
        verified: true,
        role: 'user',
      };
    }
  }

  return null;
}

/**
 * Validate that the caller is authorized to act on behalf of `targetWallet`.
 */
export function isAuthorizedWallet(req: NextApiRequest, targetWallet: string): boolean {
  if (!targetWallet) return false;
  const cleanTarget = String(targetWallet).toLowerCase();

  const session = getAuthenticatedSession(req);
  if (!session || !session.address) return false;

  return session.address.toLowerCase() === cleanTarget || Boolean(session.isAdmin);
}
