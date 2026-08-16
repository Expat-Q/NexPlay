const express = require('express');
const router = express.Router();
const { getDatabase } = require('../../config/database.config');
const { successResponse } = require('../../common/responseDto');

/**
 * GET /api/v1/leaderboards/global
 * Returns top players sorted by lifetime XP and level
 */
router.get('/global', async (req, res, next) => {
  try {
    const db = getDatabase();

    const topProfiles = await db.collection('profiles')
      .find({})
      .sort({ lifetimeXp: -1 })
      .limit(50)
      .toArray();

    // Attach username & avatars
    const userIds = topProfiles.map((p) => p.userId);
    const users = await db.collection('users').find({ id: { $in: userIds } }).toArray();
    const userMap = new Map(users.map((u) => [u.id, u]));

    const leaderboard = topProfiles.map((p, idx) => ({
      rank: idx + 1,
      userId: p.userId,
      username: userMap.get(p.userId)?.username || 'Player',
      avatarUrl: userMap.get(p.userId)?.avatarUrl || '/images/chess_3d.jpg',
      level: p.level,
      lifetimeXp: p.lifetimeXp,
      wins: p.wins,
      losses: p.losses,
    }));

    return res.json(successResponse({ leaderboard }));
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/v1/leaderboards/:gameType
 * Returns top players sorted by game Elo rating
 */
router.get('/:gameType', async (req, res, next) => {
  try {
    const { gameType } = req.params;
    const db = getDatabase();

    const topRatings = await db.collection('game_ratings')
      .find({ gameType: gameType.toUpperCase() })
      .sort({ rating: -1 })
      .limit(50)
      .toArray();

    const userIds = topRatings.map((r) => r.userId);
    const users = await db.collection('users').find({ id: { $in: userIds } }).toArray();
    const userMap = new Map(users.map((u) => [u.id, u]));

    const leaderboard = topRatings.map((r, idx) => ({
      rank: idx + 1,
      userId: r.userId,
      username: userMap.get(r.userId)?.username || 'Player',
      avatarUrl: userMap.get(r.userId)?.avatarUrl || '/images/chess_3d.jpg',
      rating: r.rating,
      wins: r.wins,
      losses: r.losses,
      draws: r.draws,
    }));

    return res.json(successResponse({ gameType: gameType.toUpperCase(), leaderboard }));
  } catch (err) {
    next(err);
  }
});

module.exports = router;
