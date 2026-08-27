const express = require('express');
const router = express.Router();
const { v4: uuidv4 } = require('uuid');
const { getDatabase } = require('../../config/database.config');
const { verifyToken } = require('../../middleware/authMiddleware');
const { successResponse, errorResponse } = require('../../common/responseDto');
const { WAGERS_ENABLED } = require('../../config/features.config');

/**
 * GET /api/v1/battles
 * List active 1v1 challenges (Public)
 */
router.get('/', async (req, res, next) => {
  try {
    const db = getDatabase();
    const battles = await db.collection('battles')
      .find({ status: { $in: ['PENDING', 'ACCEPTED', 'STARTED'] } })
      .sort({ createdAt: -1 })
      .limit(30)
      .toArray();

    return res.json(successResponse({ battles }));
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/v1/battles/:id
 * Get single battle by ID
 */
router.get('/:id', async (req, res, next) => {
  try {
    const { id } = req.params;
    const db = getDatabase();
    const battle = await db.collection('battles').findOne({
      $or: [{ id }, { battle_id: id }]
    });
    if (!battle) {
      return res.status(404).json(errorResponse('NOT_FOUND', 'Battle not found', 404));
    }
    return res.json(successResponse({ battle }));
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/v1/battles/create
 * Create a new 1v1 challenge (Authenticated)
 */
router.post('/create', verifyToken, async (req, res, next) => {
  try {
    const challengerId = req.user.userId;
    const { challengerUsername, gameType = 'CHESS', wagerAmountUsdc = 0, challengedId = null } = req.body;

    if (!challengerId) {
      return res.status(400).json(errorResponse('INVALID_INPUT', 'Authenticated user ID is required', 400));
    }

    const requestedWager = parseFloat(wagerAmountUsdc) || 0;
    if (!WAGERS_ENABLED && requestedWager > 0) {
      return res
        .status(403)
        .json(errorResponse('WAGERS_DISABLED', 'Wager battles are disabled. Create this battle with a wager of 0.', 403));
    }

    const db = getDatabase();
    const battleId = uuidv4();

    const battleDoc = {
      id: battleId,
      battle_id: battleId,
      challengerId,
      challengerAddress: req.user.address || null,
      challengerUsername: challengerUsername || 'Challenger',
      challengedId,
      gameType: gameType.toUpperCase(),
      sport: gameType.toLowerCase(),
      wagerAmountUsdc: WAGERS_ENABLED ? requestedWager : 0,
      status: 'PENDING',
      expiresAt: new Date(Date.now() + 3600000), // 1 hour expiry
      createdAt: new Date(),
    };

    await db.collection('battles').insertOne(battleDoc);
    return res.json(successResponse({ battle: battleDoc }));
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/v1/battles/:id/accept
 * Accept a 1v1 challenge (Authenticated)
 */
router.post('/:id/accept', verifyToken, async (req, res, next) => {
  try {
    const { id } = req.params;
    const opponentId = req.user.userId;
    const { opponentUsername } = req.body;
    const db = getDatabase();

    const battle = await db.collection('battles').findOne({
      $or: [{ id }, { battle_id: id }]
    });
    if (!battle) return res.status(404).json(errorResponse('NOT_FOUND', 'Battle not found', 404));

    if (battle.challengerId === opponentId) {
      return res.status(400).json(errorResponse('INVALID_ACTION', 'Cannot accept your own battle challenge', 400));
    }

    if (battle.challengedId && battle.challengedId !== req.user.userId) return res.status(403).json({ error: 'This challenge was not directed at you' });
    if (battle.expiresAt && new Date(battle.expiresAt) < new Date()) return res.status(410).json({ error: 'This battle has expired' });

    const result = await db.collection('battles').updateOne(
      { $or: [{ id }, { battle_id: id }], status: 'PENDING' },
      {
        $set: {
          status: 'ACCEPTED',
          opponentId,
          opponentAddress: req.user.address || null,
          opponentUsername: opponentUsername || 'Opponent',
          acceptedAt: new Date(),
        },
      }
    );

    if (result.matchedCount === 0) {
      return res.status(409).json(errorResponse('INVALID_STATUS', 'Battle has already been accepted or is no longer open', 409));
    }

    return res.json(successResponse({ message: 'Battle accepted successfully', battleId: id }));
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/v1/battles/:id/cancel
 * Cancel an open 1v1 challenge (Creator Only, Authenticated)
 */
router.post('/:id/cancel', verifyToken, async (req, res, next) => {
  try {
    const { id } = req.params;
    const authedUserId = req.user.userId;
    const db = getDatabase();

    const battle = await db.collection('battles').findOne({
      $or: [{ id }, { battle_id: id }]
    });
    if (!battle) return res.status(404).json(errorResponse('NOT_FOUND', 'Battle not found', 404));

    if (battle.challengerId !== authedUserId) {
      return res.status(403).json(errorResponse('FORBIDDEN', 'Only the creator can cancel this challenge', 403));
    }

    await db.collection('battles').updateOne(
      { $or: [{ id }, { battle_id: id }] },
      { $set: { status: 'CANCELLED', cancelledAt: new Date() } }
    );

    return res.json(successResponse({ message: 'Battle challenge cancelled', battleId: id }));
  } catch (err) {
    next(err);
  }
});

module.exports = router;
