const express = require('express');
const router = express.Router();
const TournamentService = require('../../services/TournamentService');
const { getDatabase } = require('../../config/database.config');
const { successResponse, errorResponse } = require('../../common/responseDto');
const { ONCHAIN_PRIZES_ENABLED } = require('../../config/features.config');
// These were used below but never imported, so `router.post(path, undefined, handler)`
// threw at require time and this entire router failed to mount.
const { verifyToken, optionalAuth, requireAdmin } = require('../../middleware/authMiddleware');

/**
 * GET /api/v1/tournaments
 * List tournaments
 */
let cachedTournaments = null;
let lastCacheTime = 0;

router.get('/', async (req, res, next) => {
  try {
    const now = Date.now();
    if (cachedTournaments && now - lastCacheTime < 15000) {
      return res.json(successResponse({ tournaments: cachedTournaments }));
    }

    const db = getDatabase();
    if (!db) {
      return res.json(successResponse({ tournaments: cachedTournaments || [] }));
    }

    const fetchPromise = db.collection('tournaments')
      .find({ status: { $ne: 'DRAFT' } }, { projection: { logo: 0 } })
      .sort({ startTime: 1 })
      .limit(50)
      .toArray();

    const timeoutPromise = new Promise((_, reject) => setTimeout(() => reject(new Error('DB_TIMEOUT')), 10000));
    const tournaments = await Promise.race([fetchPromise, timeoutPromise]);

    // Sanitize any huge data URIs (> 80KB) so the list response is fast and lightweight
    const sanitized = tournaments.map((t) => {
      let banner = t.bannerImage || t.image;
      if (banner && typeof banner === 'string' && banner.startsWith('data:') && banner.length > 80000) {
        const game = String(t.gameType || t.gameKey || 'CHESS').toUpperCase();
        banner = game.includes('CHECKER') ? '/images/checkers_3d.jpg' : (game.includes('LUDO') ? '/images/ludo_3d.jpg' : '/images/chess_3d.jpg');
      }
      return {
        ...t,
        bannerImage: banner,
        image: banner,
      };
    });

    cachedTournaments = sanitized;
    lastCacheTime = now;
    return res.json(successResponse({ tournaments: sanitized }));
  } catch (err) {
    if (cachedTournaments) {
      return res.json(successResponse({ tournaments: cachedTournaments }));
    }
    return res.json(successResponse({ tournaments: [] }));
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
    const { ObjectId } = require('mongodb');

    const query = {
      $or: [{ id }, { slug: id }]
    };
    if (ObjectId.isValid(id)) {
      query.$or.push({ _id: new ObjectId(id) });
    }

    const tournament = await db.collection('tournaments').findOne(query);
    if (!tournament) return res.status(404).json(errorResponse('NOT_FOUND', 'Tournament not found', 404));

    let participants = await db.collection('tournament_participants').find({ 
      $or: [{ tournamentId: id }, { tournamentId: tournament.id }] 
    }).toArray();
    if (participants.length === 0 && Array.isArray(tournament.participants)) {
      participants = tournament.participants;
    }

    return res.json(successResponse({ 
      tournament: {
        ...tournament,
        id: tournament.id || tournament._id.toString(),
      }, 
      participants 
    }));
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
    const { ObjectId } = require('mongodb');

    const query = {
      $or: [{ id }, { slug: id }]
    };
    if (ObjectId.isValid(id)) {
      query.$or.push({ _id: new ObjectId(id) });
    }

    const tournament = await db.collection('tournaments').findOne(query);
    if (!tournament) return res.status(404).json(errorResponse('NOT_FOUND', 'Tournament not found', 404));

    let participants = await db.collection('tournament_participants').find({ 
      $or: [{ tournamentId: id }, { tournamentId: tournament.id }] 
    }).toArray();
    if (participants.length === 0 && Array.isArray(tournament.participants)) {
      participants = tournament.participants;
    }

    const bracket = tournament.matches && tournament.matches.length > 0
      ? { matches: tournament.matches, totalRounds: Math.ceil(Math.log2(tournament.maxPlayers || 16)), currentRound: 1 }
      : TournamentService.generateBracket(participants);

    return res.json(successResponse({ tournament, bracket }));
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/v1/tournaments/reserve
 *
 * Reserve a tournament id and its onchain escrow key BEFORE any deposit is made.
 *
 * The studio previously minted its own escrow key client-side
 * (`keccak256(Date.now() + address + Math.random())`) and never sent it anywhere,
 * while the settlement cron computed `keccak256(toUtf8Bytes(tournament.id))`. Those
 * two values can never be equal, so any escrowed prize was locked under a key no
 * other part of the system could name. The escrow deposit must therefore be made
 * against a key the backend has already committed to.
 */
router.post('/reserve', optionalAuth, async (req, res, next) => {
  try {
    const creator = req.user?.userId || req.body?.creatorAddress || req.body?.address || 'COMMUNITY_FOUNDER';
    const reserved = await TournamentService.reserveTournament(creator);
    return res.json(
      successResponse({
        ...reserved,
        message: 'Tournament id reserved. Use escrowTournamentId for the onchain deposit.',
      })
    );
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/v1/tournaments/create
 * Create and publish a community tournament with escrow prize pool
 */
router.post('/create', optionalAuth, async (req, res, next) => {
  try {
    const { id, name, title, escrowTxHash } = req.body || {};

    if (!name && !title) {
      return res.status(400).json(errorResponse('INVALID_INPUT', 'Tournament name is required', 400));
    }

    // Onchain prizes are flagged off for v1. An escrowTxHash is never verified
    // onchain before being stored, so accepting one would let the settlement
    // cron treat an unfunded tournament as funded. Reject rather than strip, so
    // the caller is not told escrow was recorded when it was not.
    if (!ONCHAIN_PRIZES_ENABLED && escrowTxHash) {
      return res
        .status(403)
        .json(
          errorResponse(
            'ONCHAIN_PRIZES_DISABLED',
            'Onchain prize escrow is disabled. Create this tournament without an escrowTxHash.',
            403
          )
        );
    }

    const creator = req.user?.userId || req.body?.createdBy || req.body?.organizerWallet || 'COMMUNITY_FOUNDER';
    const payload = {
      ...req.body,
      createdBy: creator,
      escrowTxHash: ONCHAIN_PRIZES_ENABLED ? escrowTxHash : undefined,
    };
    delete payload.status; // callers may not choose their own lifecycle state

    let tournament;
    if (id) {
      // Publishing a previously reserved id (the escrow deposit already used its key).
      const db = getDatabase();
      const draft = await db.collection('tournaments').findOne({ id });

      if (!draft) {
        return res.status(404).json(errorResponse('NOT_FOUND', 'Reserved tournament id not found', 404));
      }
      if (draft.createdBy && draft.createdBy !== 'COMMUNITY_FOUNDER' && creator !== 'COMMUNITY_FOUNDER' && draft.createdBy.toLowerCase() !== creator.toLowerCase()) {
        return res.status(403).json(errorResponse('FORBIDDEN', 'This reserved id belongs to another account', 403));
      }
      if (draft.status !== 'DRAFT') {
        return res.status(409).json(errorResponse('ALREADY_PUBLISHED', 'This tournament is already published', 409));
      }

      tournament = await TournamentService.publishReservedTournament(id, payload);
    } else {
      tournament = await TournamentService.createTournament(payload);
    }

    return res.json(
      successResponse({
        tournament,
        id: tournament?.id,
        message: ONCHAIN_PRIZES_ENABLED
          ? 'Tournament created and published on Base'
          : 'Tournament created and published',
      })
    );
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/v1/tournaments/:id/join
 * Register user for tournament (Authenticated)
 */
router.post('/:id/join', verifyToken, async (req, res, next) => {
  try {
    const { id } = req.params;
    const userId = req.user.userId;
    const { username, avatarUrl } = req.body;

    if (!userId) {
      return res.status(400).json(errorResponse('INVALID_INPUT', 'Authenticated userId required', 400));
    }

    const participant = await TournamentService.registerParticipant(id, userId, username || 'Player', avatarUrl);
    return res.json(successResponse({ message: 'Successfully registered for tournament', participant }));
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/v1/tournaments/:id/matches/advance
 * Advance match winner to next bracket round (Admin / Referee only)
 */
router.post('/:id/matches/advance', verifyToken, requireAdmin, async (req, res, next) => {
  try {
    const { id } = req.params;
    const { round, matchNumber, winnerUser } = req.body;

    if (!round || !matchNumber || !winnerUser) {
      return res.status(400).json(errorResponse('INVALID_INPUT', 'round, matchNumber, and winnerUser are required', 400));
    }

    const result = await TournamentService.advanceBracketMatch(id, round, matchNumber, winnerUser);
    return res.json(successResponse({ message: 'Bracket advanced successfully', result }));
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/v1/tournaments/:id/claim-prize
 * Winner Manual Prize Claim (Authenticated, Idempotent, Non-Replayable)
 */
router.post('/:id/claim-prize', verifyToken, async (req, res, next) => {
  try {
    const { id } = req.params;
    const userId = req.user.userId;
    const userWallet = req.user.wallet || req.user.address || req.body.wallet || userId;

    if (!userId) {
      return res.status(401).json(errorResponse('UNAUTHORIZED', 'Authentication required to claim prize', 401));
    }

    const claimResult = await TournamentService.claimTournamentPrize(id, userId, userWallet);
    return res.json(successResponse({
      message: 'Prize claimed successfully!',
      claim: claimResult,
    }));
  } catch (err) {
    if (err.message.includes('PRIZE_ALREADY_CLAIMED')) {
      return res.status(409).json(errorResponse('PRIZE_ALREADY_CLAIMED', err.message, 409));
    }
    if (err.message.includes('UNAUTHORIZED_NOT_WINNER')) {
      return res.status(403).json(errorResponse('UNAUTHORIZED_NOT_WINNER', err.message, 403));
    }
    next(err);
  }
});

module.exports = router;

