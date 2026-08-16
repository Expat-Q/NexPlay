const express = require('express');
const router = express.Router();
const { getDatabase } = require('../../config/database.config');
const EventLogger = require('../../games/core/EventLogger');
const { successResponse, errorResponse } = require('../../common/responseDto');

/**
 * GET /api/v1/games/catalogue
 * Returns active games and player counts
 */
router.get('/catalogue', async (req, res, next) => {
  try {
    const db = getDatabase();

    const games = [
      {
        id: 'chess',
        title: 'Chess Master',
        type: 'CHESS',
        description: 'Single elimination speed chess arena',
        thumbnail: '/images/chess_3d.jpg',
        minPlayers: 2,
        maxPlayers: 2,
        active: true,
      },
      {
        id: 'checkers',
        title: 'Checkers Royale',
        type: 'CHECKERS',
        description: 'Fast-paced crowned draughts battle',
        thumbnail: '/images/checkers_3d.jpg',
        minPlayers: 2,
        maxPlayers: 2,
        active: true,
      },
      {
        id: 'ludo',
        title: 'Ludo Legends',
        type: 'LUDO',
        description: '4-Quadrant token race with 3D dice',
        thumbnail: '/images/ludo_3d.jpg',
        minPlayers: 2,
        maxPlayers: 4,
        active: true,
      },
    ];

    const activeSessionsCount = await db.collection('game_sessions').countDocuments({ status: 'LIVE' });

    return res.json(successResponse({ games, activeSessionsCount }));
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/v1/games/sessions/:id
 * Retrieve session details
 */
router.get('/sessions/:id', async (req, res, next) => {
  try {
    const { id } = req.params;
    const db = getDatabase();

    const session = await db.collection('game_sessions').findOne({ id });
    if (!session) {
      return res.status(404).json(errorResponse('NOT_FOUND', 'Game session not found', 404));
    }

    const players = await db.collection('game_players').find({ gameId: id }).toArray();
    const result = await db.collection('game_results').findOne({ gameId: id });

    return res.json(successResponse({ session, players, result }));
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/v1/games/matches/settle
 * Settle match results, compute Elo deltas, award XP and increment win streaks
 */
router.post('/matches/settle', async (req, res, next) => {
  try {
    const { userId, gameType = 'CHESS', mode = 'RANKED', outcome = 1, opponentId = null, opponentElo = 1200 } = req.body;

    if (!userId) {
      return res.status(400).json(errorResponse('INVALID_INPUT', 'userId is required', 400));
    }

    const ProgressionService = require('../../services/ProgressionService');
    const settlement = await ProgressionService.settleMatchResult({
      userId,
      gameType,
      mode,
      outcome,
      opponentId,
      opponentElo,
    });

    return res.json(successResponse(settlement));
  } catch (err) {
    next(err);
  }
});

module.exports = router;
