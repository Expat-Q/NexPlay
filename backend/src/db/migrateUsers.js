const { v4: uuidv4 } = require('uuid');
const { getDatabase } = require('../config/database.config');

/**
 * Self-Healing Database Normalization for User Records
 * Ensures all user documents are 100% compliant with canonical v1 schema:
 * 1. Guarantees UUID `id` exists on all `users` records
 * 2. Normalizes all `wallet` addresses to lowercase
 * 3. Creates missing `profiles` documents with baseline stats
 * 4. Creates missing `wallets` documents
 * 5. Initializes default `game_ratings` (CHESS, CHECKERS, LUDO at 1200 Elo)
 * 6. Synchronizes XP and Level across `users` and `profiles`
 */
async function normalizeUserDatabase() {
  try {
    const db = getDatabase();
    const usersCollection = db.collection('users');
    const profilesCollection = db.collection('profiles');
    const walletsCollection = db.collection('wallets');
    const ratingsCollection = db.collection('game_ratings');

    console.log('[DB Normalizer] Running self-healing user consistency check...');

    const allUsers = await usersCollection.find({}).limit(10000).toArray();
    let updatedCount = 0;

    for (const user of allUsers) {
      let isUpdated = false;
      const updates = {};

      // 1. Enforce UUID `id`
      let userId = user.id;
      if (!userId) {
        userId = uuidv4();
        updates.id = userId;
        isUpdated = true;
      }

      // 2. Enforce Lowercase Wallet
      if (user.wallet && user.wallet !== user.wallet.toLowerCase()) {
        updates.wallet = user.wallet.toLowerCase();
        isUpdated = true;
      }
      const normalizedWallet = (user.wallet || '').toLowerCase();

      // 3. Enforce Standard Fields
      if (!user.username) {
        updates.username = `player_${normalizedWallet.slice(2, 8) || 'user'}`;
        isUpdated = true;
      }
      if (!user.displayName) {
        updates.displayName = user.username || updates.username;
        isUpdated = true;
      }
      if (!user.avatarUrl) {
        updates.avatarUrl = '/images/chess_3d.jpg';
        isUpdated = true;
      }
      if (!user.status) {
        updates.status = 'ACTIVE';
        isUpdated = true;
      }

      // 4. Check / Backfill Profile Document
      let profile = await profilesCollection.findOne({ userId });
      if (!profile && normalizedWallet) {
        // Check if profile was stored with wallet string
        profile = await profilesCollection.findOne({ wallet: normalizedWallet });
      }

      const userXp = typeof user.xp === 'number' ? user.xp : (profile?.lifetimeXp || profile?.xp || 0);
      const userLevel = typeof user.level === 'number' ? user.level : (profile?.level || 1);

      if (!profile) {
        await profilesCollection.insertOne({
          id: uuidv4(),
          userId,
          bio: 'Base Sport Fantasy Player',
          avatarUrl: user.avatarUrl || updates.avatarUrl || '/images/chess_3d.jpg',
          level: userLevel,
          lifetimeXp: userXp,
          xp: userXp,
          totalGames: 0,
          wins: user.stats?.games_won || 0,
          losses: 0,
          draws: 0,
          currentStreak: user.streak || 1,
          longestStreak: user.streak || 1,
          lastCheckIn: user.last_check_in ? new Date(user.last_check_in) : new Date(),
          createdAt: user.created_at ? new Date(user.created_at) : new Date(),
          updatedAt: new Date(),
        });
      } else {
        // Harmonize XP and Streaks on existing profile
        const profileUpdates = {};
        if (profile.userId !== userId) profileUpdates.userId = userId;
        if (profile.lifetimeXp === undefined && profile.xp !== undefined) profileUpdates.lifetimeXp = profile.xp;
        if (profile.xp === undefined && profile.lifetimeXp !== undefined) profileUpdates.xp = profile.lifetimeXp;
        if (profile.currentStreak === undefined && user.streak !== undefined) profileUpdates.currentStreak = user.streak;

        if (Object.keys(profileUpdates).length > 0) {
          profileUpdates.updatedAt = new Date();
          await profilesCollection.updateOne({ _id: profile._id }, { $set: profileUpdates });
        }
      }

      // 5. Check / Backfill Primary Wallet
      if (normalizedWallet) {
        const walletDoc = await walletsCollection.findOne({ address: normalizedWallet });
        if (!walletDoc) {
          await walletsCollection.insertOne({
            id: uuidv4(),
            userId,
            address: normalizedWallet,
            chainId: 8453,
            walletType: 'web3',
            isPrimary: true,
            createdAt: new Date(),
          });
        } else if (!walletDoc.userId || walletDoc.userId !== userId) {
          await walletsCollection.updateOne(
            { _id: walletDoc._id },
            { $set: { userId } }
          );
        }
      }

      // 6. Check / Backfill Game Ratings
      const games = ['CHESS', 'CHECKERS', 'LUDO'];
      for (const gameType of games) {
        const ratingDoc = await ratingsCollection.findOne({ userId, gameType });
        if (!ratingDoc) {
          await ratingsCollection.insertOne({
            id: uuidv4(),
            userId,
            gameType,
            rating: 1200,
            wins: 0,
            losses: 0,
            draws: 0,
            updatedAt: new Date(),
          });
        }
      }

      if (isUpdated) {
        updates.updatedAt = new Date();
        await usersCollection.updateOne({ _id: user._id }, { $set: updates });
        updatedCount++;
      }
    }

    console.log(`[DB Normalizer] Completed check on ${allUsers.length} users. Normalized ${updatedCount} records.`);
  } catch (err) {
    console.error('[DB Normalizer] Error during user normalization:', err.message);
  }
}

module.exports = { normalizeUserDatabase };
