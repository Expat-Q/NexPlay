const express = require('express');
const router = express.Router();
const UserService = require('../../services/UserService');
const ProgressionService = require('../../services/ProgressionService');
const { getDatabase } = require('../../config/database.config');
const { verifyToken } = require('../../middleware/authMiddleware');
const { successResponse, errorResponse } = require('../../common/responseDto');

/**
 * GET /api/v1/users/:id
 * Retrieve comprehensive user profile (Public)
 */
router.get('/:id', async (req, res, next) => {
  try {
    const { id } = req.params;
    const user = await UserService.findById(id);

    if (!user) {
      return res.status(404).json(errorResponse('NOT_FOUND', 'User profile not found', 404));
    }

    return res.json(successResponse({ user }));
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/v1/users/check-username/:username
 * Check if a custom username is available (case-insensitive)
 */
router.get('/check-username/:username', async (req, res, next) => {
  try {
    const { username } = req.params;
    const clean = (username || '').trim().replace(/[@\s]/g, '');

    if (!clean || clean.length < 3) {
      return res.json(successResponse({ available: false, reason: 'Username must be at least 3 characters' }));
    }

    const db = getDatabase();
    const existing = await db.collection('users').findOne({
      username: { $regex: new RegExp(`^${clean.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i') }
    });

    return res.json(successResponse({ 
      available: !existing, 
      username: clean,
      reason: existing ? 'Username already taken' : 'Username available'
    }));
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/v1/users/:id/check-in
 * Trigger daily login reward streak (Protected with JWT)
 */
router.post('/:id/check-in', verifyToken, async (req, res, next) => {
  try {
    const { id } = req.params;
    const authedUserId = req.user.userId;
    const authedAddress = req.user.address ? req.user.address.toLowerCase() : null;
    const isOwner = authedUserId === id || 
                    (authedAddress && authedAddress === id.toLowerCase()) || 
                    req.user.role === 'admin';

    if (!isOwner) {
      return res.status(403).json(errorResponse('FORBIDDEN', 'Cannot claim check-in for another user', 403));
    }

    const { reward } = req.body || {};
    const result = await ProgressionService.handleDailyCheckIn(authedUserId || id, reward);

    if (!result.success) {
      return res.status(400).json(errorResponse('ALREADY_CLAIMED', result.message, 400, result));
    }

    return res.json(successResponse(result));
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/v1/users/:id/xp-history
 * Retrieve audit trail of XP transactions
 */
router.get('/:id/xp-history', async (req, res, next) => {
  try {
    const { id } = req.params;
    const db = getDatabase();

    const history = await db.collection('xp_transactions')
      .find({ userId: id })
      .sort({ createdAt: -1 })
      .limit(50)
      .toArray();

    return res.json(successResponse({ history }));
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/v1/users/:id/update
 * Update user handle, displayName, avatar, and bio (Protected with JWT)
 */
router.post('/:id/update', verifyToken, async (req, res, next) => {
  try {
    const { id } = req.params;
    const authedUserId = req.user.userId;

    if (authedUserId !== id && req.user.role !== 'admin') {
      return res.status(403).json(errorResponse('FORBIDDEN', 'Cannot edit another user profile', 403));
    }

    const { username, displayName, bio, avatarUrl } = req.body;

    const updatedUser = await UserService.updateUser(id, { username, displayName, bio, avatarUrl });
    return res.json(successResponse({ user: updatedUser, message: 'Profile updated successfully' }));
  } catch (err) {
    return res.status(400).json(errorResponse('UPDATE_FAILED', err.message, 400));
  }
});

/**
 * POST /api/v1/users/:id/social
 * Link X, Discord, or Telegram account (Protected with JWT)
 */
router.post('/:id/social', verifyToken, async (req, res, next) => {
  try {
    const { id } = req.params;
    const authedUserId = req.user.userId;

    if (authedUserId !== id && req.user.role !== 'admin') {
      return res.status(403).json(errorResponse('FORBIDDEN', 'Cannot link social account for another user', 403));
    }

    const { provider, handle } = req.body;

    if (!provider || !handle) {
      return res.status(400).json(errorResponse('INVALID_INPUT', 'provider and handle are required', 400));
    }

    const updatedUser = await UserService.linkSocialAccount(id, provider.toLowerCase(), handle, handle);
    return res.json(successResponse({ user: updatedUser, message: `${provider} connected successfully` }));
  } catch (err) {
    return res.status(400).json(errorResponse('SOCIAL_LINK_FAILED', err.message, 400));
  }
});

module.exports = router;
