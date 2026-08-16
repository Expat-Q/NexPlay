const express = require('express');
const router = express.Router();
const TournamentService = require('../../services/TournamentService');
const { getDatabase } = require('../../config/database.config');
const { successResponse, errorResponse } = require('../../common/responseDto');

/**
 * GET /api/v1/tournaments
 * List tournaments
 */
router.get('/', async (req, res, next) => {
  try {
    const db = getDatabase();
    const tournaments = await db.collection('tournaments')
      .find({})
      .sort({ startTime: 1 })
      .toArray();

    return res.json(successResponse({ tournaments }));
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/v1/tournaments/:id
 * Retrieve tournament details and participants
 */
router.get('/:id', async (req, res, next) => {
  try {
    const { id } = req.params;
    const db = getDatabase();

    const tournament = await db.collection('tournaments').findOne({ id });
    if (!tournament) return res.status(404).json(errorResponse('NOT_FOUND', 'Tournament not found', 404));

    const participants = await db.collection('tournament_participants').find({ tournamentId: id }).toArray();

    return res.json(successResponse({ tournament, participants }));
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/v1/tournaments/:id/bracket
 * Generate and retrieve tournament bracket tree
 */
router.get('/:id/bracket', async (req, res, next) => {
  try {
    const { id } = req.params;
    const db = getDatabase();

    const tournament = await db.collection('tournaments').findOne({ id });
    if (!tournament) return res.status(404).json(errorResponse('NOT_FOUND', 'Tournament not found', 404));

    const participants = await db.collection('tournament_participants').find({ tournamentId: id }).toArray();
    const bracket = TournamentService.generateBracket(participants);

    return res.json(successResponse({ tournament, bracket }));
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/v1/tournaments/create
 * Create and publish a community tournament with escrow prize pool
 */
router.post('/create', async (req, res, next) => {
  try {
    const {
      name,
      description,
      gameType = 'CHESS',
      maxPlayers = 16,
      prizePool = '250 USDC',
      entryType = 'FREE',
      createdBy,
      startTime,
      escrowTxHash,
    } = req.body;

    if (!name) {
      return res.status(400).json(errorResponse('INVALID_INPUT', 'Tournament name is required', 400));
    }

    const tournament = await TournamentService.createTournament({
      name,
      description,
      gameType,
      maxPlayers: Number(maxPlayers) || 16,
      prizePool: typeof prizePool === 'number' ? `${prizePool} USDC` : prizePool,
      entryType,
      createdBy: createdBy || 'COMMUNITY_FOUNDER',
      startTime,
      escrowTxHash,
    });

    return res.json(successResponse({ tournament, message: 'Tournament created and published on Base' }));
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/v1/tournaments/:id/join
 * Register user for tournament
 */
router.post('/:id/join', async (req, res, next) => {
  try {
    const { id } = req.params;
    const { userId, username, avatarUrl } = req.body;

    if (!userId || !username) {
      return res.status(400).json(errorResponse('INVALID_INPUT', 'userId and username are required', 400));
    }

    const participant = await TournamentService.registerParticipant(id, userId, username, avatarUrl);
    return res.json(successResponse({ message: 'Successfully registered for tournament', participant }));
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/v1/tournaments/:id/matches/advance
 * Advance match winner to next bracket round or champion podium
 */
router.post('/:id/matches/advance', async (req, res, next) => {
  try {
    const { id } = req.params;
    const { round, matchNumber, winnerUser } = req.body;

    if (!round || !matchNumber || !winnerUser) {
      return res.status(400).json(errorResponse('INVALID_INPUT', 'round, matchNumber, and winnerUser are required', 400));
    }

    const result = await TournamentService.advanceBracketMatch(id, round, matchNumber, winnerUser);
    return res.json(successResponse({ message: 'Bracket updated successfully', result }));
  } catch (err) {
    next(err);
  }
});

module.exports = router;

