const express = require('express');
const router = express.Router();
const { getDatabase } = require('../../config/database.config');

const ProgressionService = require('../../services/ProgressionService');
const { verifyToken } = require('../../middleware/authMiddleware');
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
 * POST /api/v1/games/matches/practice-settle
 * Settle a PRACTICE (vs-AI) match for the authenticated caller only.
 *
 * Ranked matches are NEVER settled here. They are settled server-side by
 * SessionManager.concludeMatch() when the authoritative rules engine declares
 * the game over, because only the server can see the real board.
 *
 * Practice games run entirely in the browser, so the server cannot verify them.
 * The blast radius is deliberately bounded by ProgressionService's practice branch
 * (at most +8 Elo, and only while the rating is under 1300). `mode` is forced to
 * PRACTICE here so a caller cannot request ranked treatment, and `userId` comes
 * from the signed session token rather than the request body.
 */
router.post('/matches/practice-settle', verifyToken, async (req, res, next) => {
  try {
    const userId = req.user?.userId;
    if (!userId) {
      return res.status(401).json(errorResponse('UNAUTHORIZED', 'Verified session required', 401));
    }

    const { gameType = 'CHESS', outcome = 1 } = req.body || {};

    const numericOutcome = Number(outcome);
    if (![0, 0.5, 1].includes(numericOutcome)) {
      return res.status(400).json(errorResponse('INVALID_INPUT', 'outcome must be 0, 0.5 or 1', 400));
    }

    const allowedGames = ['CHESS', 'CHECKERS', 'LUDO'];
    const normalizedGame = String(gameType).toUpperCase();
    if (!allowedGames.includes(normalizedGame)) {
      return res.status(400).json(errorResponse('INVALID_INPUT', 'Unsupported gameType', 400));
    }

    const settlement = await ProgressionService.settleMatchResult({
      userId,
      gameType: normalizedGame,
      mode: 'PRACTICE',
      outcome: numericOutcome,
      opponentId: 'AI',
      opponentElo: 1200,
    });

    return res.json(successResponse(settlement));
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/v1/games/matches/settle
 * Permanently disabled. Kept only so older clients get a clear error instead of a
 * confusing 404. Ranked settlement is server-authoritative; see concludeMatch().
 */
router.post('/matches/settle', (req, res) => {
  return res
    .status(410)
    .json(
      errorResponse(
        'GONE',
        'Client-side match settlement has been removed. Ranked results settle automatically through the authoritative game socket; practice games use /matches/practice-settle.',
        410
      )
    );
});

module.exports = router;
