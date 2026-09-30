const { v4: uuidv4 } = require('uuid');
const { getDatabase } = require('../config/database.config');
const { defaultChainId: DEFAULT_CHAIN_ID } = require('../config/blockchain.config');

function escapeRegex(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

class UserService {
  /**
   * Find user by internal UUID ID
   */
  async findById(userId) {
    if (!userId) return null;
    const db = getDatabase();
    
    let user = await db.collection('users').findOne({ id: userId });
    if (!user && (userId.startsWith('0x') || userId.length === 42)) {
      const walletRecord = await db.collection('wallets').findOne({ address: userId.toLowerCase() });
      if (walletRecord) {
        user = await db.collection('users').findOne({ id: walletRecord.userId });
      }
      if (!user) {
        user = await db.collection('users').findOne({ wallet: { $regex: new RegExp(`^${escapeRegex(userId)}$`, 'i') } });
      }
    }
    if (!user) return null;

    const actualUserId = user.id || userId;
    const profile = await db.collection('profiles').findOne({ userId: actualUserId });
    const wallets = await db.collection('wallets').find({ userId: actualUserId }).toArray();
    const socialAccounts = await db.collection('social_accounts').find({ userId: actualUserId }).toArray();
    const ratings = await db.collection('game_ratings').find({ userId: actualUserId }).toArray();

    const normalizedProfile = {
      level: profile?.level || user.level || 1,
      xp: profile?.xp || profile?.lifetimeXp || user.xp || 0,
      lifetimeXp: profile?.lifetimeXp || profile?.xp || user.xp || 0,
      currentStreak: profile?.currentStreak || user.currentStreak || 0,
      longestStreak: profile?.longestStreak || user.longestStreak || 0,
      lastCheckIn: profile?.lastCheckIn || null,
      wins: profile?.wins || user.wins || 0,
      losses: profile?.losses || user.losses || 0,
      elo: profile?.elo || 1200,
      rank: profile?.rank || 1,
      ...(profile || {}),
    };

    return {
      ...user,
      id: actualUserId,
      xp: normalizedProfile.xp,
      level: normalizedProfile.level,
      profile: normalizedProfile,
      wallets: wallets || [],
      socialAccounts: socialAccounts || [],
      ratings: ratings || [],
    };
  }

  /**
   * Find user by wallet address
   */
  async findByWallet(address, chainId = DEFAULT_CHAIN_ID) {
    if (!address) return null;
    const db = getDatabase();
    const normalizedAddress = address.toLowerCase();

    // 1. Check primary wallets collection
    const walletRecord = await db.collection('wallets').findOne({
      address: normalizedAddress,
    });

    if (walletRecord) {
      return this.findById(walletRecord.userId);
    }

    // 2. Fallback check in users collection
    const legacyUser = await db.collection('users').findOne({
      $or: [
        { wallet: normalizedAddress },
        { wallet: address },
        { wallet: { $regex: new RegExp(`^${escapeRegex(normalizedAddress)}$`, 'i') } }
      ]
    });

    if (legacyUser) {
      const userId = legacyUser.id || legacyUser._id.toString();
      if (!legacyUser.id) {
        await db.collection('users').updateOne(
          { _id: legacyUser._id },
          { $set: { id: userId, wallet: normalizedAddress, updatedAt: new Date() } }
        );
      }
      // Ensure wallet entry exists for future lookups
      await db.collection('wallets').updateOne(
        { address: normalizedAddress },
        {
          $setOnInsert: {
            id: uuidv4(),
            userId,
            address: normalizedAddress,
            chainId,
            isPrimary: true,
            createdAt: new Date(),
          },
        },
        { upsert: true }
      );
      return this.findById(userId);
    }

    return null;
  }

  /**
   * Authenticate or create user via connected wallet
   */
  async getOrCreateByWallet(address, chainId = DEFAULT_CHAIN_ID, username = null, avatarUrl = null) {
    const db = getDatabase();
    const normalizedAddress = address.toLowerCase();

    let existingUser = await this.findByWallet(normalizedAddress, chainId);
    if (existingUser) {
      const updateFields = { updatedAt: new Date() };
      let changed = false;

      const isGenericIncomingName = !username || username.startsWith('player_') || username.startsWith('user_') || username === 'Guest' || username === 'Challenger';
      const hasEstablishedName = existingUser.username && !existingUser.username.startsWith('player_') && !existingUser.username.startsWith('user_');

      // Only update username if incoming name is a meaningful custom name and differs
      if (username && !isGenericIncomingName && existingUser.username !== username) {
        const cleanName = username.trim();
        const existingWithUsername = await db.collection('users').findOne({
          username: { $regex: new RegExp(`^${escapeRegex(cleanName)}$`, 'i') },
          id: { $ne: existingUser.id },
          wallet: { $ne: normalizedAddress }
        });
        if (!existingWithUsername) {
          updateFields.username = cleanName;
          updateFields.displayName = cleanName;
          existingUser.username = cleanName;
          existingUser.displayName = cleanName;
          changed = true;
        }
      }

      // Preserve custom avatar if incoming is null/generic
      const isGenericIncomingAvatar = !avatarUrl || avatarUrl === '/images/chess_3d.jpg' || avatarUrl === '/images/checkers_3d.jpg';
      if (avatarUrl && (!isGenericIncomingAvatar || !existingUser.avatarUrl) && existingUser.avatarUrl !== avatarUrl) {
        updateFields.avatarUrl = avatarUrl;
        existingUser.avatarUrl = avatarUrl;
        changed = true;
      }

      if (changed) {
        await db.collection('users').updateOne(
          { id: existingUser.id },
          { $set: updateFields }
        );
        await db.collection('profiles').updateOne(
          { userId: existingUser.id },
          { $set: { avatarUrl: existingUser.avatarUrl, username: existingUser.username, updatedAt: new Date() } }
        );
      }

      return { ...existingUser, isNewUser: false };
    }

    // Create new universal user
    const userId = uuidv4();
    let generatedUsername = username ? username.trim() : null;
    if (generatedUsername) {
      const existingWithUsername = await db.collection('users').findOne({
        username: { $regex: new RegExp(`^${escapeRegex(generatedUsername)}$`, 'i') }
      });
      if (existingWithUsername) {
        generatedUsername = `player_${normalizedAddress.slice(2, 8)}`;
      }
    } else {
      generatedUsername = `player_${normalizedAddress.slice(2, 8)}`;
    }

    const avatar = avatarUrl || `/images/chess_3d.jpg`;

    const newUserDoc = {
      id: userId,
      username: generatedUsername,
      displayName: generatedUsername,
      avatarUrl: avatar,
      wallet: normalizedAddress,
      status: 'ACTIVE',
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    try {
      await db.collection('users').insertOne(newUserDoc);
    } catch (insertErr) {
      // If concurrent request or existing document threw duplicate key, recover cleanly
      if (insertErr.code === 11000 || insertErr.message.includes('E11000')) {
        const recovered = await this.findByWallet(normalizedAddress, chainId);
        if (recovered) return { ...recovered, isNewUser: false };
      }
      throw insertErr;
    }

    // Create primary wallet
    await db.collection('wallets').insertOne({
      id: uuidv4(),
      userId,
      address: normalizedAddress,
      chainId,
      walletType: 'web3',
      isPrimary: true,
      verifiedAt: new Date(),
      createdAt: new Date(),
    });

    // Create profile
    await db.collection('profiles').insertOne({
      id: uuidv4(),
      userId,
      bio: 'NexPlay Player',
      avatarUrl: avatar,
      level: 1,
      lifetimeXp: 0,
      totalGames: 0,
      wins: 0,
      losses: 0,
      draws: 0,
      currentStreak: 1,
      longestStreak: 1,
      lastCheckIn: new Date(),
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    // Initialize default game ratings
    const games = ['CHESS', 'CHECKERS', 'LUDO'];
    for (const gameType of games) {
      await db.collection('game_ratings').insertOne({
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

    return this.findById(userId);
  }

  /**
   * Find user by social account provider and providerUserId
   */
  async findBySocialAccount(provider, providerUserId) {
    if (!provider || !providerUserId) return null;
    const db = getDatabase();
    const socialRecord = await db.collection('social_accounts').findOne({
      provider,
      providerUserId: String(providerUserId),
    });
    if (!socialRecord) return null;
    return this.findById(socialRecord.userId);
  }

  /**
   * Link a social account (X, Discord, or Farcaster)
   */
  async linkSocialAccount(userId, provider, providerUserId, username, avatarUrl = null, metadata = {}) {
    const db = getDatabase();
    const existing = await db.collection('social_accounts').findOne({
      provider,
      providerUserId,
    });

    if (existing && existing.userId !== userId) {
      throw new Error(`This ${provider} account is already linked to another user.`);
    }

    await db.collection('social_accounts').updateOne(
      { userId, provider },
      {
        $set: {
          providerUserId: String(providerUserId),
          username,
          avatarUrl,
          metadata,
          connectedAt: new Date(),
        },
      },
      { upsert: true }
    );

    return this.findById(userId);
  }

  /**
   * Update user details (username, displayName, avatarUrl, bio)
   */
  async updateUser(userId, data) {
    const db = getDatabase();
    const user = await this.findById(userId);
    if (!user) throw new Error('User not found');

    const actualId = user.id;
    const updateFields = { updatedAt: new Date() };

    if (data.username) {
      const cleanUsername = data.username.trim();
      const existingUser = await db.collection('users').findOne({ 
        username: { $regex: new RegExp(`^${escapeRegex(cleanUsername)}$`, 'i') }, 
        id: { $ne: actualId },
        wallet: { $ne: user.wallet }
      });
      if (existingUser) throw new Error('Username is already taken');
      updateFields.username = cleanUsername;
      updateFields.displayName = cleanUsername;
    }

    if (data.displayName) updateFields.displayName = data.displayName.trim();
    if (data.avatarUrl) updateFields.avatarUrl = data.avatarUrl;

    await db.collection('users').updateOne(
      { id: actualId },
      { $set: updateFields }
    );

    const profileUpdates = { updatedAt: new Date() };
    if (data.username) profileUpdates.username = data.username.trim();
    if (data.avatarUrl) {
      profileUpdates.avatarUrl = data.avatarUrl;
      profileUpdates.avatar = data.avatarUrl;
    }
    if (data.bio !== undefined) profileUpdates.bio = data.bio;
    if (data.profile && typeof data.profile === 'object') {
      if (data.profile.avatar) profileUpdates.avatar = data.profile.avatar;
      if (data.profile.equippedNft) profileUpdates.equippedNft = data.profile.equippedNft;
    }

    await db.collection('profiles').updateOne(
      { userId: actualId },
      { $set: profileUpdates },
      { upsert: true }
    );

    return this.findById(actualId);
  }
}

module.exports = new UserService();
