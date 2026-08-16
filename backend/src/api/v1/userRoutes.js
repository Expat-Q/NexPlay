const express = require('express');
const router = express.Router();
const UserService = require('../../services/UserService');
const ProgressionService = require('../../services/ProgressionService');
const { getDatabase } = require('../../config/database.config');
const { successResponse, errorResponse } = require('../../common/responseDto');

/**
 * GET /api/v1/users/:id
 * Retrieve comprehensive user profile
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
 * POST /api/v1/users/:id/check-in
 * Trigger daily login reward streak
 */
router.post('/:id/check-in', async (req, res, next) => {
  try {
    const { id } = req.params;
    const result = await ProgressionService.handleDailyCheckIn(id);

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

module.exports = router;
