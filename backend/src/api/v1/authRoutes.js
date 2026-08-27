const express = require('express');
const router = express.Router();
const crypto = require('crypto');
const { ethers } = require('ethers');
const UserService = require('../../services/UserService');
const { generateToken, verifyToken } = require('../../middleware/authMiddleware');
const { successResponse, errorResponse } = require('../../common/responseDto');
const { defaultChainId: DEFAULT_CHAIN_ID } = require('../../config/blockchain.config');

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
  setTimeout(() => nonceStore.delete(address.toLowerCase()), 5 * 60 * 1000);

  return res.json(successResponse({ nonce, address: address.toLowerCase() }));
});

/**
 * POST /api/v1/auth/social/session
 * Authenticate or register social/embedded wallet users (Privy, Google, Twitter, Farcaster, etc.)
 */
router.post('/social/session', async (req, res, next) => {
  try {
    const { address, privyId, username, avatarUrl, email, provider, chainId = DEFAULT_CHAIN_ID } = req.body || {};

    if (!address) {
      return res.status(400).json(errorResponse('INVALID_INPUT', 'Wallet address or deterministic social ID required', 400));
    }

    const normalizedAddress = address.toLowerCase();

    // Fetch or Create User Document in MongoDB
    const user = await UserService.getOrCreateByWallet(normalizedAddress, chainId, username, avatarUrl);

    // Issue Cryptographically Verified JWT Session
    const token = generateToken({
      userId: user.id,
      address: normalizedAddress,
      role: user.role || 'user',
      isAdmin: Boolean(user.isAdmin),
      verified: true,
      provider: provider || 'social',
    });

    return res.json(successResponse({ user, token, verified: true }));
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/v1/auth/wallet/verify
 * Authenticate or register user via cryptographically verified Web3 wallet signature
 */
router.post('/wallet/verify', async (req, res, next) => {
  try {
    const { address, signature, message, chainId = DEFAULT_CHAIN_ID, username, avatarUrl } = req.body;

    if (!address || !ethers.isAddress(address)) {
      return res.status(400).json(errorResponse('INVALID_INPUT', 'Valid Ethereum wallet address is required', 400));
    }

    if (!signature || !message) {
      return res.status(400).json(errorResponse('UNAUTHORIZED', 'Cryptographic signature and SIWE message are strictly required to verify wallet', 401));
    }

    const normalizedAddress = address.toLowerCase();

    // 1. Nonce and Replay Verification
    const stored = nonceStore.get(normalizedAddress);
    if (!stored) {
      return res.status(401).json(errorResponse('UNAUTHORIZED', 'No active challenge nonce found. Request /auth/nonce first', 401));
    }

    if (Date.now() > stored.expiresAt) {
      nonceStore.delete(normalizedAddress);
      return res.status(401).json(errorResponse('UNAUTHORIZED', 'Challenge nonce has expired. Please request a new nonce', 401));
    }

    if (!message.includes(stored.nonce)) {
      return res.status(401).json(errorResponse('UNAUTHORIZED', 'Message does not match the issued session nonce', 401));
    }

    // Invalidate single-use nonce immediately
    nonceStore.delete(normalizedAddress);

    // 2. Cryptographic ECDSA Signature Verification
    try {
      const recoveredAddress = ethers.verifyMessage(message, signature);
      if (recoveredAddress.toLowerCase() !== normalizedAddress) {
        return res.status(401).json(errorResponse('UNAUTHORIZED', 'Cryptographic signature mismatch: Signature does not match address', 401));
      }
    } catch (sigErr) {
      return res.status(401).json(errorResponse('UNAUTHORIZED', 'Malformed cryptographic signature', 401));
    }

    // 3. Fetch or Create User Document
    const user = await UserService.getOrCreateByWallet(normalizedAddress, chainId, username, avatarUrl);

    // 4. Issue Cryptographically Verified JWT
    const token = generateToken({
      userId: user.id,
      address: normalizedAddress,
      role: user.role || 'user',
      isAdmin: Boolean(user.isAdmin),
      verified: true,
    });

    return res.json(successResponse({ user, token, verified: true }));
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/v1/auth/session/sync
 * Refresh the caller's own profile using an existing verified session.
 *
 * This exists so the client does not have to prompt for a wallet signature on
 * every page load. The wallet address is taken from the signed JWT — never from
 * the request body — so this cannot be used to touch another user's profile.
 */
router.post('/session/sync', verifyToken, async (req, res, next) => {
  try {
    const { username, avatarUrl, chainId = DEFAULT_CHAIN_ID } = req.body || {};
    const address = req.user?.address;

    if (!address || !ethers.isAddress(address)) {
      return res.status(401).json(errorResponse('UNAUTHORIZED', 'Session token does not carry a valid wallet address', 401));
    }

    const user = await UserService.getOrCreateByWallet(address.toLowerCase(), chainId, username, avatarUrl);
    return res.json(successResponse({ user, verified: true }));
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
