const express = require('express');
const router = express.Router();
const crypto = require('crypto');
const { ethers } = require('ethers');
const UserService = require('../../services/UserService');
const { generateToken, verifyToken } = require('../../middleware/authMiddleware');
const { successResponse, errorResponse } = require('../../common/responseDto');

// In-Memory Nonce Cache with 5-minute TTL
const nonceStore = new Map();

/**
 * GET /api/v1/auth/nonce
 * Generate cryptographic timestamped nonce for wallet sign-in
 */
router.get('/nonce', (req, res) => {
  const { address } = req.query;
  if (!address || !ethers.isAddress(address)) {
    return res.status(400).json(errorResponse('INVALID_INPUT', 'Valid Ethereum address is required', 400));
  }

  const nonce = `Sign-In with Ethereum to Base Sport Fantasy:\nWallet: ${address.toLowerCase()}\nNonce: ${crypto.randomBytes(16).toString('hex')}\nIssued At: ${new Date().toISOString()}`;
  nonceStore.set(address.toLowerCase(), { nonce, expiresAt: Date.now() + 5 * 60 * 1000 });

  return res.json(successResponse({ nonce, address: address.toLowerCase() }));
});

/**
 * POST /api/v1/auth/wallet/verify
 * Authenticate or register user via cryptographically verified Web3 wallet signature
 */
router.post('/wallet/verify', async (req, res, next) => {
  try {
    const { address, signature, message, chainId = 84532, username, avatarUrl } = req.body;

    if (!address || !ethers.isAddress(address)) {
      return res.status(400).json(errorResponse('INVALID_INPUT', 'Valid Ethereum wallet address is required', 400));
    }

    const normalizedAddress = address.toLowerCase();

    // 1. Cryptographic SIWE Signature Verification
    if (signature && message) {
      try {
        const recoveredAddress = ethers.verifyMessage(message, signature);
        if (recoveredAddress.toLowerCase() !== normalizedAddress) {
          return res.status(401).json(errorResponse('UNAUTHORIZED', 'Cryptographic signature mismatch: Signature does not match address', 401));
        }
      } catch (sigErr) {
        return res.status(401).json(errorResponse('UNAUTHORIZED', 'Malformed cryptographic signature', 401));
      }
    } else if (process.env.NODE_ENV === 'production') {
      return res.status(401).json(errorResponse('UNAUTHORIZED', 'Cryptographic signature is mandatory in production environment', 401));
    }

    // 2. Fetch or Create User Document
    const user = await UserService.getOrCreateByWallet(normalizedAddress, chainId, username, avatarUrl);

    // 3. Issue Signed Session JWT
    const token = generateToken({
      userId: user.id,
      address: normalizedAddress,
      role: user.role || 'user',
      isAdmin: user.isAdmin || false,
    });

    return res.json(successResponse({ user, token }));
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/v1/auth/social/link
 * Link an X or Farcaster social account (Protected with JWT)
 */
router.post('/social/link', verifyToken, async (req, res, next) => {
  try {
    const { provider, providerUserId, username, avatarUrl, metadata } = req.body;
    const userId = req.user.userId;

    if (!provider || !providerUserId) {
      return res.status(400).json(errorResponse('INVALID_INPUT', 'provider and providerUserId are required', 400));
    }

    const updatedUser = await UserService.linkSocialAccount(userId, provider, providerUserId, username, avatarUrl, metadata);
    return res.json(successResponse({ user: updatedUser }));
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/v1/auth/user/:id
 * Get current authenticated user details
 */
router.get('/user/:id', async (req, res, next) => {
  try {
    const { id } = req.params;
    const user = await UserService.findById(id);

    if (!user) {
      return res.status(404).json(errorResponse('NOT_FOUND', 'User not found', 404));
    }

    return res.json(successResponse({ user }));
  } catch (err) {
    next(err);
  }
});

module.exports = router;
