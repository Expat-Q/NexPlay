const express = require('express');
const router = express.Router();
const NFTService = require('../../services/NFTService');
const TournamentService = require('../../services/TournamentService');
const { getDatabase } = require('../../config/database.config');
const { verifyToken, requireAdmin } = require('../../middleware/authMiddleware');
const { successResponse, errorResponse } = require('../../common/responseDto');

// Enforce Admin Authentication on all admin routes
router.use(verifyToken, requireAdmin);

/**
 * GET /api/v1/admin/analytics
 * Real-time platform analytics overview (Protected: Admin Only)
 */
router.get('/analytics', async (req, res, next) => {
  try {
    const db = getDatabase();

    const totalUsers = await db.collection('users').countDocuments({});
    const totalSessions = await db.collection('game_sessions').countDocuments({});
    const liveSessions = await db.collection('game_sessions').countDocuments({ status: 'LIVE' });
    const totalTournaments = await db.collection('tournaments').countDocuments({});
    const totalProjects = await db.collection('nft_projects').countDocuments({});

    const xpStats = await db.collection('xp_transactions').aggregate([
      { $group: { _id: null, totalXpDisbursed: { $sum: '$amount' }, count: { $sum: 1 } } }
    ]).toArray();

    return res.json(successResponse({
      analytics: {
        totalUsers,
        totalSessions,
        liveSessions,
        totalTournaments,
        totalProjects,
        totalXpDisbursed: xpStats[0]?.totalXpDisbursed || 0,
        totalXpTransactions: xpStats[0]?.count || 0,
        requestedBy: req.user.address,
        timestamp: new Date().toISOString(),
      },
    }));
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/v1/admin/realms/create
 * Provision a new GaaS Community Realm (Protected: Admin Only)
 */
router.post('/realms/create', async (req, res, next) => {
  try {
    const { name, description, logoUrl, bannerUrl, websiteUrl, xUrl, farcasterUrl } = req.body;
    if (!name) return res.status(400).json(errorResponse('INVALID_INPUT', 'Realm name is required', 400));

    const project = await NFTService.createProject({
      name,
      description,
      logoUrl,
      bannerUrl,
      websiteUrl,
      xUrl,
      farcasterUrl,
      createdBy: req.user.address,
    });

    return res.json(successResponse({ message: 'Community Realm provisioned successfully', project }));
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/v1/admin/tournaments/create
 * Provision a sponsored community tournament (Protected: Admin Only)
 */
router.post('/tournaments/create', async (req, res, next) => {
  try {
    const { name, description, gameType, maxPlayers, prizePool, entryType } = req.body;
    if (!name) return res.status(400).json(errorResponse('INVALID_INPUT', 'Tournament name is required', 400));

    const tournament = await TournamentService.createTournament({
      name,
      description,
      gameType,
      maxPlayers: parseInt(maxPlayers, 10) || 8,
      prizePool,
      entryType,
      createdBy: req.user.address,
    });

    return res.json(successResponse({ message: 'Tournament created successfully', tournament }));
  } catch (err) {
    next(err);
  }
});

module.exports = router;
