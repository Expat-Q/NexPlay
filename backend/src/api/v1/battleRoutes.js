const express = require('express');
const router = express.Router();
const { v4: uuidv4 } = require('uuid');
const { getDatabase } = require('../../config/database.config');
const { successResponse, errorResponse } = require('../../common/responseDto');

/**
 * GET /api/v1/battles
 * List active 1v1 challenges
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
    const battle = await db.collection('battles').findOne({ id });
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
 * Create a new 1v1 wager challenge
 */
router.post('/create', async (req, res, next) => {
  try {
    const { challengerId, challengerUsername, gameType = 'CHESS', wagerAmountUsdc = 10, challengedId = null } = req.body;
    if (!challengerId) {
      return res.status(400).json(errorResponse('INVALID_INPUT', 'challengerId is required', 400));
    }

    const db = getDatabase();
    const battleId = uuidv4();

    const battleDoc = {
      id: battleId,
      challengerId,
      challengerUsername: challengerUsername || 'Challenger',
      challengedId,
      gameType: gameType.toUpperCase(),
      wagerAmountUsdc: parseFloat(wagerAmountUsdc) || 0,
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
 * Accept a 1v1 challenge
 */
router.post('/:id/accept', async (req, res, next) => {
  try {
    const { id } = req.params;
    const { opponentId, opponentUsername } = req.body;
    const db = getDatabase();

    const battle = await db.collection('battles').findOne({ id });
    if (!battle) return res.status(404).json(errorResponse('NOT_FOUND', 'Battle not found', 404));

    if (battle.status !== 'PENDING') {
      return res.status(400).json(errorResponse('INVALID_STATUS', 'Battle is no longer open', 400));
    }

    await db.collection('battles').updateOne(
      { id },
      {
        $set: {
          status: 'ACCEPTED',
          opponentId,
          opponentUsername: opponentUsername || 'Opponent',
          acceptedAt: new Date(),
        },
      }
    );

    return res.json(successResponse({ message: 'Battle accepted successfully', battleId: id }));
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/v1/battles/:id/cancel
 * Cancel an open 1v1 challenge (Creator Only)
 */
router.post('/:id/cancel', async (req, res, next) => {
  try {
    const { id } = req.params;
    const { userAddress } = req.body;
    const db = getDatabase();

    const battle = await db.collection('battles').findOne({ id });
    if (!battle) return res.status(404).json(errorResponse('NOT_FOUND', 'Battle not found', 404));

    if (battle.status !== 'PENDING') {
      return res.status(400).json(errorResponse('INVALID_STATUS', 'Only pending battles can be cancelled', 400));
    }

    if (userAddress && battle.challengerId && userAddress.toLowerCase() !== battle.challengerId.toLowerCase()) {
      return res.status(403).json(errorResponse('FORBIDDEN', 'Only the challenger can cancel this battle', 403));
    }

    await db.collection('battles').updateOne(
      { id },
      { $set: { status: 'CANCELLED', cancelledAt: new Date() } }
    );

    return res.json(successResponse({ message: 'Battle cancelled successfully', battleId: id }));
  } catch (err) {
    next(err);
  }
});

module.exports = router;

