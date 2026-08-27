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
    const users = await db.collection('users').find({
      $or: [
        { id: { $in: userIds } },
        { wallet: { $in: userIds } },
        { wallet: { $in: userIds.map(id => String(id).toLowerCase()) } }
      ]
    }).toArray();
    const userMap = new Map();
    users.forEach((u) => {
      if (u.id) userMap.set(u.id, u);
      if (u.wallet) userMap.set(u.wallet.toLowerCase(), u);
    });

    const leaderboard = topProfiles.map((p, idx) => {
      const u = userMap.get(p.userId) || (p.userId ? userMap.get(String(p.userId).toLowerCase()) : null);
      return {
        rank: idx + 1,
        userId: p.userId,
        username: u?.username || u?.displayName || 'Player',
        avatarUrl: u?.avatarUrl || p.avatarUrl || '/images/chess_3d.jpg',
        level: p.level || u?.level || 1,
        lifetimeXp: p.lifetimeXp || p.xp || u?.xp || 0,
        wins: p.wins || u?.wins || 0,
        losses: p.losses || u?.losses || 0,
      };
    });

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
    const users = await db.collection('users').find({
      $or: [
        { id: { $in: userIds } },
        { wallet: { $in: userIds } },
        { wallet: { $in: userIds.map(id => String(id).toLowerCase()) } }
      ]
    }).toArray();
    const userMap = new Map();
    users.forEach((u) => {
      if (u.id) userMap.set(u.id, u);
      if (u.wallet) userMap.set(u.wallet.toLowerCase(), u);
    });

    const leaderboard = topRatings.map((r, idx) => {
      const u = userMap.get(r.userId) || (r.userId ? userMap.get(String(r.userId).toLowerCase()) : null);
      return {
        rank: idx + 1,
        userId: r.userId,
        username: u?.username || u?.displayName || 'Player',
        avatarUrl: u?.avatarUrl || '/images/chess_3d.jpg',
        rating: r.rating,
        wins: r.wins,
        losses: r.losses,
        draws: r.draws,
      };
    });

    return res.json(successResponse({ gameType: gameType.toUpperCase(), leaderboard }));
  } catch (err) {
    next(err);
  }
});

module.exports = router;
