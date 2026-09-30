const { getDatabase } = require('../config/database.config');
const { v4: uuidv4 } = require('uuid');

const DEFAULT_ELO = 1200;
const K_FACTOR = 32;

/**
 * Get server config from discord_server_config
 */
async function getServerConfig(guildId) {
  if (!guildId) return null;
  const db = getDatabase();
  if (!db) return null;

  return await db.collection('discord_server_config').findOne({ guildId: String(guildId) });
}

/**
 * Save or update server configuration
 */
async function saveServerConfig(guildId, {
  guildName = 'Discord Server',
  gameChannelId = null,
  announcementChannelId = null,
  hostRoleId = null,
  gladiatorRoleId = null,
  centurionRoleId = null,
  accentColor = 0x00E5FF,
  configuredBy = null,
} = {}) {
  if (!guildId) return null;
  const db = getDatabase();
  if (!db) return null;

  const now = new Date();
  const updateDoc = {
    $set: {
      guildId: String(guildId),
      guildName,
      setupComplete: true,
      gameChannelId: gameChannelId ? String(gameChannelId) : null,
      announcementChannelId: announcementChannelId ? String(announcementChannelId) : null,
      hostRoleId: hostRoleId ? String(hostRoleId) : null,
      gladiatorRoleId: gladiatorRoleId ? String(gladiatorRoleId) : null,
      centurionRoleId: centurionRoleId ? String(centurionRoleId) : null,
      accentColor: Number(accentColor) || 0x00E5FF,
      updatedAt: now,
    },
    $setOnInsert: {
      createdAt: now,
      configuredBy: configuredBy ? String(configuredBy) : null,
    },
  };

  await db.collection('discord_server_config').updateOne(
    { guildId: String(guildId) },
    updateDoc,
    { upsert: true }
  );

  return await db.collection('discord_server_config').findOne({ guildId: String(guildId) });
}

/**
 * Get top gladiators for a specific server (Server-Isolated Leaderboard)
 */
async function getServerLeaderboard(guildId, gameType = 'ALL', limit = 10) {
  if (!guildId) return [];
  const db = getDatabase();
  if (!db) return [];

  const query = { guildId: String(guildId) };
  if (gameType && gameType !== 'ALL') {
    query.gameType = gameType.toUpperCase();
  }

  return await db.collection('discord_server_ratings')
    .find(query)
    .sort({ serverElo: -1 })
    .limit(limit)
    .toArray();
}

/**
 * Get all server ratings for a user in a specific Discord guild
 */
async function getUserServerRatings(guildId, userId) {
  if (!guildId || !userId) return [];
  const db = getDatabase();
  if (!db) return [];

  return await db.collection('discord_server_ratings')
    .find({ guildId: String(guildId), userId: String(userId) })
    .toArray();
}

/**
 * Fetch real website global leaderboard matching MongoDB users, profiles, and game ratings
 */
async function getGlobalWebsiteLeaderboard(gameType = 'ALL', limit = 50) {
  const db = getDatabase();
  if (!db) return [];

  try {
    const usersCollection = db.collection('users');
    const profilesCollection = db.collection('profiles');
    const ratingsCollection = db.collection('game_ratings');

    const allUsers = await usersCollection.find({}).limit(200).toArray();
    const userIds = allUsers.map((u) => u.id || u._id?.toString()).filter(Boolean);
    const allProfiles = await profilesCollection.find({ userId: { $in: userIds } }).toArray();
    const allRatings = await ratingsCollection.find({ userId: { $in: userIds } }).toArray();

    const profileMap = new Map();
    allProfiles.forEach((p) => {
      if (p.userId) profileMap.set(String(p.userId).toLowerCase().trim(), p);
    });

    const ratingMap = new Map();
    allRatings.forEach((r) => {
      const key = `${String(r.userId || '').toLowerCase().trim()}_${String(r.gameType || '').toUpperCase()}`;
      ratingMap.set(key, r);
    });

    const userMap = new Map();

    allUsers.forEach((u) => {
      const rawWallet = (u.wallet || u.wallet_address || u.address || '').toString().toLowerCase().trim();
      const rawId = (u.id || u._id?.toString() || '').toString().toLowerCase().trim();
      const dedupeKey = rawWallet || rawId;
      if (!dedupeKey) return;

      const linkedProfile = profileMap.get(rawId) || profileMap.get(rawWallet) || {};
      const gameRating = gameType !== 'ALL' ? (ratingMap.get(`${rawId}_${gameType.toUpperCase()}`) || ratingMap.get(`${rawWallet}_${gameType.toUpperCase()}`)) : null;

      const baseRating = Number(gameRating?.rating || linkedProfile?.elo || u.profile?.elo || u.elo || 1200);
      const wins = Number(gameRating?.wins || linkedProfile?.wins || u.profile?.wins || u.stats?.wins || u.wins || 0);
      const losses = Number(gameRating?.losses || linkedProfile?.losses || u.profile?.losses || u.stats?.losses || u.losses || 0);
      const totalGames = wins + losses;
      const winRate = totalGames > 0 ? `${Math.round((wins / totalGames) * 100)}%` : '0%';
      const xp = Number(linkedProfile?.lifetimeXp || linkedProfile?.xp || u.profile?.xp || u.xp || 0);
      const level = Number(linkedProfile?.level || u.profile?.level || u.level || 1);

      const username = u.username || u.displayName || linkedProfile?.username || u.profile?.username ||
        (rawWallet.startsWith('0x') ? `0x${rawWallet.slice(2, 6)}...${rawWallet.slice(-4)}` : 'Gladiator');

      const playerItem = {
        userId: rawId,
        username,
        elo: baseRating,
        wins,
        losses,
        totalGames,
        winRate,
        xp,
        level,
      };

      if (userMap.has(dedupeKey)) {
        const existing = userMap.get(dedupeKey);
        if (playerItem.elo > existing.elo || playerItem.totalGames > existing.totalGames) {
          userMap.set(dedupeKey, { ...existing, ...playerItem });
        }
      } else {
        userMap.set(dedupeKey, playerItem);
      }
    });

    const sorted = Array.from(userMap.values())
      .sort((a, b) => (b.elo !== a.elo ? b.elo - a.elo : b.wins !== a.wins ? b.wins - a.wins : b.xp - a.xp));

    return limit ? sorted.slice(0, limit) : sorted;
  } catch (err) {
    console.warn('[getGlobalWebsiteLeaderboard Warning]:', err.message);
    return [];
  }
}

/**
 * Calculate standard FIDE Elo delta
 */
function calculateEloDelta(ratingA, ratingB, outcome, kFactor = K_FACTOR) {
  const expectedA = 1 / (1 + Math.pow(10, (ratingB - ratingA) / 400));
  let actualA = 0.5;
  if (outcome === 'WIN') actualA = 1;
  else if (outcome === 'LOSS') actualA = 0;

  return Math.round(kFactor * (actualA - expectedA));
}

const axios = require('axios');
const DISCORD_BOT_TOKEN = process.env.DISCORD_BOT_TOKEN || '';

/**
 * Assign a Discord role to a guild member via Discord REST API
 */
async function grantDiscordRole(guildId, discordUserId, roleId, reason = 'NexPlay Milestone') {
  if (!DISCORD_BOT_TOKEN || !guildId || !discordUserId || !roleId) return false;
  try {
    await axios.put(
      `https://discord.com/api/v10/guilds/${guildId}/members/${discordUserId}/roles/${roleId}`,
      {},
      {
        headers: {
          Authorization: `Bot ${DISCORD_BOT_TOKEN}`,
          'X-Audit-Log-Reason': reason,
        },
        timeout: 5000,
      }
    );
    console.log(`[MilestoneRoles] Successfully assigned role ${roleId} to user ${discordUserId} in guild ${guildId}`);
    return true;
  } catch (err) {
    console.warn(`[MilestoneRoles] Failed to assign role ${roleId} to user ${discordUserId}:`, err.message);
    return false;
  }
}

/**
 * Check and grant server milestone roles based on match history
 */
async function checkAndGrantServerMilestoneRoles(guildId, discordUserId, winsCount) {
  if (!guildId || !discordUserId) return;
  const serverConfig = await getServerConfig(guildId);
  if (!serverConfig) return;

  // 1. Gladiator Role (Awarded on First Win in this server)
  if (serverConfig.gladiatorRoleId && winsCount >= 1) {
    await grantDiscordRole(
      guildId,
      discordUserId,
      serverConfig.gladiatorRoleId,
      'NexPlay Gladiator: Won first match in server'
    );
  }

  // 2. Centurion Role (Awarded on 10 Wins in this server)
  if (serverConfig.centurionRoleId && winsCount >= 10) {
    await grantDiscordRole(
      guildId,
      discordUserId,
      serverConfig.centurionRoleId,
      'NexPlay Centurion: Won 10 matches in server'
    );
  }
}

/**
 * Record match outcome in server-isolated ratings
 */
async function recordServerMatchOutcome(guildId, {
  gameType = 'CHESS',
  playerAUserId,
  playerBUserId,
  outcome = 'WIN', // From player A perspective: WIN | LOSS | DRAW
  playerADiscordId = null,
  playerBDiscordId = null,
  playerAUsername = 'Player 1',
  playerBUsername = 'Player 2',
}) {
  if (!guildId || !playerAUserId || !playerBUserId) return null;
  const db = getDatabase();
  if (!db) return null;

  const normalizedGame = gameType.toUpperCase();

  // 1. Fetch or create rating for Player A
  let ratingDocA = await db.collection('discord_server_ratings').findOne({
    guildId: String(guildId),
    userId: String(playerAUserId),
    gameType: normalizedGame,
  });

  if (!ratingDocA) {
    ratingDocA = {
      id: uuidv4(),
      guildId: String(guildId),
      userId: String(playerAUserId),
      discordId: playerADiscordId ? String(playerADiscordId) : null,
      username: playerAUsername,
      gameType: normalizedGame,
      serverElo: DEFAULT_ELO,
      wins: 0,
      losses: 0,
      draws: 0,
      tournamentsWon: 0,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    await db.collection('discord_server_ratings').insertOne(ratingDocA);
  }

  // 2. Fetch or create rating for Player B
  let ratingDocB = await db.collection('discord_server_ratings').findOne({
    guildId: String(guildId),
    userId: String(playerBUserId),
    gameType: normalizedGame,
  });

  if (!ratingDocB) {
    ratingDocB = {
      id: uuidv4(),
      guildId: String(guildId),
      userId: String(playerBUserId),
      discordId: playerBDiscordId ? String(playerBDiscordId) : null,
      username: playerBUsername,
      gameType: normalizedGame,
      serverElo: DEFAULT_ELO,
      wins: 0,
      losses: 0,
      draws: 0,
      tournamentsWon: 0,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    await db.collection('discord_server_ratings').insertOne(ratingDocB);
  }

  // 3. Compute Elo adjustments
  const oldEloA = ratingDocA.serverElo || DEFAULT_ELO;
  const oldEloB = ratingDocB.serverElo || DEFAULT_ELO;

  const deltaA = calculateEloDelta(oldEloA, oldEloB, outcome);
  const deltaB = -deltaA;

  const newEloA = Math.max(100, oldEloA + deltaA);
  const newEloB = Math.max(100, oldEloB + deltaB);

  // 4. Update Player A
  const updatedWinsA = (ratingDocA.wins || 0) + (outcome === 'WIN' ? 1 : 0);
  await db.collection('discord_server_ratings').updateOne(
    { _id: ratingDocA._id },
    {
      $set: {
        serverElo: newEloA,
        username: playerAUsername,
        updatedAt: new Date(),
      },
      $inc: {
        wins: outcome === 'WIN' ? 1 : 0,
        losses: outcome === 'LOSS' ? 1 : 0,
        draws: outcome === 'DRAW' ? 1 : 0,
      },
    }
  );

  // 5. Update Player B
  const updatedWinsB = (ratingDocB.wins || 0) + (outcome === 'LOSS' ? 1 : 0);
  await db.collection('discord_server_ratings').updateOne(
    { _id: ratingDocB._id },
    {
      $set: {
        serverElo: newEloB,
        username: playerBUsername,
        updatedAt: new Date(),
      },
      $inc: {
        wins: outcome === 'LOSS' ? 1 : 0,
        losses: outcome === 'WIN' ? 1 : 0,
        draws: outcome === 'DRAW' ? 1 : 0,
      },
    }
  );

  // 6. Check and award milestone roles asynchronously
  if (outcome === 'WIN' && (playerADiscordId || ratingDocA.discordId)) {
    checkAndGrantServerMilestoneRoles(guildId, playerADiscordId || ratingDocA.discordId, updatedWinsA).catch(() => {});
  } else if (outcome === 'LOSS' && (playerBDiscordId || ratingDocB.discordId)) {
    checkAndGrantServerMilestoneRoles(guildId, playerBDiscordId || ratingDocB.discordId, updatedWinsB).catch(() => {});
  }

  return {
    playerA: { oldElo: oldEloA, newElo: newEloA, delta: deltaA },
    playerB: { oldElo: oldEloB, newElo: newEloB, delta: deltaB },
  };
}

module.exports = {
  getServerConfig,
  saveServerConfig,
  getServerLeaderboard,
  getUserServerRatings,
  getGlobalWebsiteLeaderboard,
  recordServerMatchOutcome,
  grantDiscordRole,
  checkAndGrantServerMilestoneRoles,
  DEFAULT_ELO,
};
