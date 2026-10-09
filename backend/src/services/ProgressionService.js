const { v4: uuidv4 } = require('uuid');
const { getDatabase } = require('../config/database.config');

class ProgressionService {
  /**
   * Calculate Level from total lifetime XP
   * Level 1: 0 XP
   * Level 2: 100 XP
   * Level 3: 250 XP
   * Level 4: 500 XP
   * Level 5: 850 XP ...
   */
  calculateLevel(lifetimeXp) {
    if (lifetimeXp < 100) return 1;
    if (lifetimeXp < 250) return 2;
    if (lifetimeXp < 500) return 3;
    if (lifetimeXp < 850) return 4;
    if (lifetimeXp < 1300) return 5;
    if (lifetimeXp < 1850) return 6;
    if (lifetimeXp < 2500) return 7;
    if (lifetimeXp < 3300) return 8;
    if (lifetimeXp < 4250) return 9;
    if (lifetimeXp < 5350) return 10;
    return Math.min(100, Math.floor(Math.sqrt(lifetimeXp / 50)) + 1);
  }

  /**
   * Award XP and log in immutable audit trail
   */
  async awardXp(userId, amount, source, referenceType = 'SYSTEM', referenceId = null) {
    const db = getDatabase();
    if (!userId || !amount || amount <= 0) return null;

    const cleanUserId = String(userId || '').trim();
    const cleanWallet = cleanUserId.toLowerCase();

    // Look up user to resolve canonical ID and canonical wallet address
    const user = await db.collection('users').findOne({
      $or: [
        { id: cleanUserId },
        { wallet: cleanWallet },
        { wallet_address: cleanWallet },
        { address: cleanWallet }
      ]
    });

    const canonicalId = user?.id || cleanUserId;
    const canonicalWallet = user?.wallet || (cleanUserId.startsWith('0x') ? cleanWallet : null);

    // 1. Insert into immutable audit ledger
    await db.collection('xp_transactions').insertOne({
      id: uuidv4(),
      userId: canonicalId,
      walletAddress: canonicalWallet || cleanWallet,
      amount,
      source,
      referenceType,
      referenceId,
      createdAt: new Date(),
    });

    // 2. Atomic Increment on User Profile (matching canonicalId OR wallet)
    const profileMatch = {
      $or: [
        { userId: canonicalId },
        ...(canonicalWallet ? [{ userId: canonicalWallet }] : [])
      ]
    };

    const updateResult = await db.collection('profiles').findOneAndUpdate(
      profileMatch,
      {
        $inc: { lifetimeXp: amount, xp: amount },
        $set: { updatedAt: new Date() },
      },
      { upsert: true, returnDocument: 'after' }
    );

    const doc = updateResult?.value || updateResult || {};
    const currentXp = doc.lifetimeXp || doc.xp || amount;
    const newLevel = this.calculateLevel(currentXp);

    if (doc.level !== newLevel) {
      await db.collection('profiles').updateOne(
        profileMatch,
        { $set: { level: newLevel } }
      );
    }

    // 3. Atomic Increment on User Document (matching canonicalId OR wallet)
    const userMatch = {
      $or: [
        { id: canonicalId },
        ...(canonicalWallet ? [{ wallet: canonicalWallet }] : [])
      ]
    };

    await db.collection('users').updateOne(
      userMatch,
      {
        $inc: { xp: amount },
        $set: { level: newLevel, updatedAt: new Date() },
      }
    );

    return {
      lifetimeXp: currentXp,
      level: newLevel,
      xpGained: amount,
    };
  }

  /**
   * Update Elo Rating after a competitive match (Chess, Checkers, Ludo)
   * Formula: Elo K-Factor 32
   */
  async updateEloRatings(gameType, playerAId, playerBId, outcome) {
    // outcome: 1 (A won), 0.5 (Draw), 0 (B won)
    const db = getDatabase();
    const normalizedGameType = gameType.toUpperCase();

    const ratingA = await db.collection('game_ratings').findOne({ userId: playerAId, gameType: normalizedGameType });
    const ratingB = await db.collection('game_ratings').findOne({ userId: playerBId, gameType: normalizedGameType });

    const eloA = ratingA?.rating || 1200;
    const eloB = ratingB?.rating || 1200;

    const expectedA = 1 / (1 + Math.pow(10, (eloB - eloA) / 400));
    const expectedB = 1 - expectedA;

    const K = 32;
    const deltaA = Math.round(K * (outcome - expectedA));
    const deltaB = Math.round(K * ((1 - outcome) - expectedB));

    const newEloA = Math.max(100, eloA + deltaA);
    const newEloB = Math.max(100, eloB + deltaB);

    // Update Player A
    await db.collection('game_ratings').updateOne(
      { userId: playerAId, gameType: normalizedGameType },
      {
        $set: { rating: newEloA, updatedAt: new Date() },
        $inc: {
          wins: outcome === 1 ? 1 : 0,
          losses: outcome === 0 ? 1 : 0,
          draws: outcome === 0.5 ? 1 : 0,
        },
      },
      { upsert: true }
    );

    // Update Player B
    await db.collection('game_ratings').updateOne(
      { userId: playerBId, gameType: normalizedGameType },
      {
        $set: { rating: newEloB, updatedAt: new Date() },
        $inc: {
          wins: outcome === 0 ? 1 : 0,
          losses: outcome === 1 ? 1 : 0,
          draws: outcome === 0.5 ? 1 : 0,
        },
      },
      { upsert: true }
    );

    return {
      playerA: { oldElo: eloA, newElo: newEloA, delta: deltaA },
      playerB: { oldElo: eloB, newElo: newEloB, delta: deltaB },
    };
  }

  /**
   * Daily Login Check-in Streak Handler
   */
  async handleDailyCheckIn(userId, reward = null) {
    const db = getDatabase();
    let targetUserId = String(userId || '');
    let profile = await db.collection('profiles').findOne({ userId: targetUserId });

    if (!profile) {
      const user = await db.collection('users').findOne({
        $or: [
          { id: targetUserId },
          { wallet: targetUserId.toLowerCase() },
          { wallet_address: targetUserId.toLowerCase() },
        ]
      });
      if (user) {
        targetUserId = user.id || user._id.toString();
        profile = await db.collection('profiles').findOne({ userId: targetUserId });
      }
    }

    const now = new Date();
    const lastCheckIn = profile?.lastCheckIn ? new Date(profile.lastCheckIn) : null;

    let currentStreak = profile?.currentStreak || 0;
    let longestStreak = profile?.longestStreak || 0;

    if (lastCheckIn) {
      const diffHours = (now.getTime() - lastCheckIn.getTime()) / (1000 * 60 * 60);

      if (diffHours < 20) {
        return {
          success: false,
          message: 'Already checked in today!',
          currentStreak,
          nextCheckInHours: Math.ceil(20 - diffHours),
        };
      }

      if (diffHours <= 48) {
        currentStreak += 1;
      } else {
        currentStreak = 1; // Reset streak if missed more than 48 hours
      }
    } else {
      currentStreak = 1;
    }

    if (currentStreak > longestStreak) {
      longestStreak = currentStreak;
    }

    const xpAward = reward?.type === 'nex'
      ? (Number(reward.amount) || 50)
      : (reward?.type === 'skin' ? 50 : (reward?.type === 'none' ? 0 : 50));

    if (xpAward > 0) {
      await this.awardXp(
        targetUserId,
        xpAward,
        'DAILY_ROULETTE',
        'CHECK_IN',
        now.toISOString().slice(0, 10)
      );
    }

    await db.collection('profiles').updateOne(
      { userId: targetUserId },
      {
        $set: {
          currentStreak,
          longestStreak,
          lastCheckIn: now,
          updatedAt: now,
        },
      },
      { upsert: true }
    );

    return {
      success: true,
      currentStreak,
      longestStreak,
      xpAwarded: xpAward,
    };
  }

  /**
   * Comprehensive Match Settlement & Rating Engine
   * Updates FIDE Elo, Awards XP, increments win/loss counters and win streaks
   */
  async settleMatchResult({ userId, gameType = 'CHESS', mode = 'RANKED', outcome = 1, opponentId = null, opponentElo = 1200 }) {
    const db = getDatabase();
    const normalizedGame = (gameType || 'CHESS').toUpperCase();
    const strUserId = String(userId || '');
    const isPractice = (mode || '').toUpperCase() === 'PRACTICE';
    
    // 1. Fetch user's current user doc & profile with multi-field fallback
    const userQuery = [
      { id: strUserId },
      { userId: strUserId },
      { wallet: strUserId.toLowerCase() },
      { wallet_address: strUserId.toLowerCase() },
    ];
    if (strUserId.startsWith('0x')) {
      userQuery.push({ wallet: { $regex: new RegExp(`^${strUserId}$`, 'i') } });
    }

    const existingUserDoc = await db.collection('users').findOne({ $or: userQuery });
    const canonicalUserId = existingUserDoc?.id || strUserId;
    const userWallet = (existingUserDoc?.wallet || existingUserDoc?.wallet_address || (strUserId.startsWith('0x') ? strUserId : '')).toLowerCase();

    const profile = await db.collection('profiles').findOne({
      $or: [
        { userId: canonicalUserId },
        { userId: strUserId },
        ...(userWallet ? [{ walletAddress: userWallet }, { wallet: userWallet }] : [])
      ]
    }) || {};

    const gameRating = await db.collection('game_ratings').findOne({
      $or: [
        { userId: canonicalUserId, gameType: normalizedGame },
        { userId: strUserId, gameType: normalizedGame }
      ]
    });
    
    const currentElo = gameRating?.rating || profile?.elo || existingUserDoc?.elo || 1200;
    const currentStreak = profile?.currentStreak || existingUserDoc?.currentStreak || existingUserDoc?.streak || 0;
    const longestStreak = profile?.longestStreak || existingUserDoc?.longestStreak || currentStreak;

    // 2. FIDE Standard Elo Calculation
    let eloDelta = 0;
    if (isPractice) {
      if (outcome === 1) {
        eloDelta = currentElo < 1300 ? 8 : 2;
      } else if (outcome === 0) {
        eloDelta = -4;
      }
    } else {
      const K = 32;
      const expectedScore = 1 / (1 + Math.pow(10, ((opponentElo || 1200) - currentElo) / 400));
      eloDelta = Math.round(K * (outcome - expectedScore));
    }

    const newElo = Math.max(100, currentElo + eloDelta);

    // 3. XP Reward Matrix (Winner: 100 XP ranked, 30 XP practice)
    let xpAward = 0;
    if (isPractice) {
      xpAward = outcome === 1 ? 30 : outcome === 0.5 ? 15 : 10;
    } else {
      xpAward = outcome === 1 ? 100 : outcome === 0.5 ? 50 : 25;
    }

    // 4. Update Win/Loss/Streak
    let newStreak = currentStreak;
    if (outcome === 1) {
      newStreak = currentStreak + 1;
    } else if (outcome === 0) {
      newStreak = 0;
    }
    const newHighest = Math.max(longestStreak, newStreak);

    // 5. Award XP and calculate new Level
    const currentLifetimeXp = (profile?.lifetimeXp || profile?.xp || existingUserDoc?.xp || 0) + xpAward;
    const newLevel = this.calculateLevel(currentLifetimeXp);
    const oldLevel = profile?.level || existingUserDoc?.level || 1;
    const isLevelUp = newLevel > oldLevel;

    // 6. Persist to MongoDB across profiles and users
    const profileMatch = [
      { userId: canonicalUserId },
      { userId: strUserId },
    ];
    if (userWallet) {
      profileMatch.push({ walletAddress: userWallet }, { wallet: userWallet });
    }

    await db.collection('profiles').updateOne(
      { $or: profileMatch },
      {
        $set: {
          elo: newElo,
          level: newLevel,
          currentStreak: newStreak,
          longestStreak: newHighest,
          updatedAt: new Date(),
        },
        $inc: {
          lifetimeXp: xpAward,
          xp: xpAward,
          wins: outcome === 1 ? 1 : 0,
          losses: outcome === 0 ? 1 : 0,
          draws: outcome === 0.5 ? 1 : 0,
          totalGames: 1,
        },
      },
      { upsert: true }
    );

    const userMatch = [
      { id: canonicalUserId },
      { id: strUserId },
    ];
    if (userWallet) {
      userMatch.push({ wallet: userWallet }, { wallet_address: userWallet });
    }

    await db.collection('users').updateOne(
      { $or: userMatch },
      {
        $set: {
          elo: newElo,
          level: newLevel,
          currentStreak: newStreak,
          longestStreak: newHighest,
          updatedAt: new Date(),
        },
        $inc: {
          xp: xpAward,
          xp_balance: xpAward,
          "stats.games_played": 1,
          "stats.games_won": outcome === 1 ? 1 : 0,
          "stats.games_lost": outcome === 0 ? 1 : 0,
        }
      }
    );

    await db.collection('game_ratings').updateOne(
      { $or: [{ userId: canonicalUserId }, { userId: strUserId }], gameType: normalizedGame },
      {
        $set: {
          rating: newElo,
          updatedAt: new Date(),
        },
        $inc: {
          wins: outcome === 1 ? 1 : 0,
          losses: outcome === 0 ? 1 : 0,
          draws: outcome === 0.5 ? 1 : 0,
        },
      },
      { upsert: true }
    );

    // Record XP Transaction History
    await db.collection('xp_transactions').insertOne({
      id: uuidv4(),
      userId: canonicalUserId,
      walletAddress: userWallet || null,
      amount: xpAward,
      type: 'MATCH_SETTLEMENT',
      source: isPractice ? 'PRACTICE_MATCH' : 'LIVE_MATCH',
      description: `${normalizedGame} ${isPractice ? 'Practice' : 'Ranked'} Match (${outcome === 1 ? 'Victory' : outcome === 0.5 ? 'Draw' : 'Defeat'})`,
      createdAt: new Date(),
    });

    return {
      userId,
      gameType: normalizedGame,
      oldElo: currentElo,
      newElo,
      eloDelta,
      xpGained: xpAward,
      currentXp: currentLifetimeXp,
      currentLevel: newLevel,
      currentStreak: newStreak,
      longestStreak: newHighest,
      isLevelUp,
    };
  }
}

module.exports = new ProgressionService();
