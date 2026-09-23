const {
  createBalanceEmbed,
  createRegisterEmbed,
  createPlayEmbed,
  createLiveEmbed,
  createLeaderboardsEmbed,
  createStatsEmbed,
  createTournamentsListEmbed,
  createHelpEmbed,
  createAboutEmbed,
  createDailyCheckInEmbed,
  createChallengeEmbed,
  createChallengeAcceptedEmbed,
  createChallengeDeclinedEmbed,
  createChallengeExpiredEmbed,
  createMatchResultEmbed,
  createSetupEmbed,
  createTournamentDetailEmbed,
  createBracketEmbed,
} = require('./embedTemplates');
const { validateDiscordRole, validateNftHolder, getLinkedNexPlayUser } = require('./gatingEngine');
const {
  getServerConfig,
  saveServerConfig,
  getServerLeaderboard,
  getUserServerRatings,
  getGlobalWebsiteLeaderboard,
  recordServerMatchOutcome,
} = require('./serverIsolationService');
const { getDatabase } = require('../config/database.config');
const ProgressionService = require('../services/ProgressionService');
const TournamentService = require('../services/TournamentService');
const { ethers } = require('ethers');
const { v4: uuidv4 } = require('uuid');

const DISCORD_BOT_TOKEN = process.env.DISCORD_BOT_TOKEN || '';
const FRONTEND_URL = process.env.FRONTEND_URL || 'https://www.nexplaygame.xyz';
const BASE_RPC_URL = process.env.BASE_RPC_URL || 'https://mainnet.base.org';

// Global Discord Client Reference for Gateway & DM Dispatch
let discordClient = null;

/**
 * Helper to deliver a Direct Message (DM) to a Discord User
 */
async function sendDiscordUserDm(discordUserId, payload) {
  if (!discordUserId) return false;

  // 1. Try discordClient if connected
  if (discordClient && discordClient.isReady()) {
    try {
      const user = await discordClient.users.fetch(discordUserId);
      if (user) {
        await user.send(payload);
        return true;
      }
    } catch (e) {
      console.warn(`[sendDiscordUserDm client notice]:`, e.message);
    }
  }

  // 2. Fallback to Discord REST API v10
  if (!DISCORD_BOT_TOKEN) return false;

  try {
    const axios = require('axios');
    const channelRes = await axios.post(
      'https://discord.com/api/v10/users/@me/channels',
      { recipient_id: discordUserId },
      {
        headers: {
          Authorization: `Bot ${DISCORD_BOT_TOKEN}`,
          'Content-Type': 'application/json',
        },
        timeout: 5000,
      }
    );

    const dmChannelId = channelRes.data?.id;
    if (!dmChannelId) return false;

    await axios.post(
      `https://discord.com/api/v10/channels/${dmChannelId}/messages`,
      payload,
      {
        headers: {
          Authorization: `Bot ${DISCORD_BOT_TOKEN}`,
          'Content-Type': 'application/json',
        },
        timeout: 5000,
      }
    );
    return true;
  } catch (err) {
    console.warn(`[sendDiscordUserDm REST notice]:`, err.message);
    return false;
  }
}

// Active Discord Live Matchmaking Queue: gameKey -> Array<{ userId, username, channelId, guildId, joinedAt, rating }>
const discordMatchmakingQueue = new Map();

/**
 * Process Discord Live Matchmaking Queue
 */
async function processDiscordMatchmakingQueue(game, userEntry) {
  const cleanGame = (game || 'chess').toLowerCase();
  const db = getDatabase();
  const now = Date.now();

  if (!discordMatchmakingQueue.has(cleanGame)) {
    discordMatchmakingQueue.set(cleanGame, []);
  }

  const queue = discordMatchmakingQueue.get(cleanGame);

  // 1. Purge stale entries (> 120s old) or duplicate entries from same user
  const activeQueue = queue.filter((entry) => now - entry.joinedAt < 120000 && entry.userId !== userEntry.userId);
  discordMatchmakingQueue.set(cleanGame, activeQueue);

  // 2. Check if another gladiator is currently waiting
  if (activeQueue.length > 0) {
    const opponentEntry = activeQueue.shift(); // Pair with the longest-waiting opponent
    discordMatchmakingQueue.set(cleanGame, activeQueue);

    const battleId = uuidv4();
    const roomId = `${cleanGame}-${battleId.slice(0, 8)}`;

    const user1 = userEntry;
    const user2 = opponentEntry;

    if (db) {
      try {
        await db.collection('battles').insertOne({
          id: battleId,
          battle_id: battleId,
          roomId,
          platform: 'discord',
          guildId: user1.guildId || user2.guildId || null,
          channelId: user1.channelId || user2.channelId || null,
          challengerId: user1.userId,
          challengerDiscordId: user1.userId,
          challengerUsername: user1.username,
          opponentDiscordId: user2.userId,
          opponentUsername: user2.username,
          gameType: cleanGame.toUpperCase(),
          timeControl: 'RAPID (10m)',
          timeLimitSecs: 600,
          status: 'ACCEPTED',
          createdAt: new Date(),
          acceptedAt: new Date(),
        });

        await db.collection('game_sessions').updateOne(
          { id: roomId },
          {
            $set: {
              id: roomId,
              gameType: cleanGame.toUpperCase(),
              mode: 'RANKED',
              battleId,
              status: 'WAITING',
              timeLimitSecs: 600,
              createdBy: user1.userId,
              createdAt: new Date(),
              updatedAt: new Date(),
            },
          },
          { upsert: true }
        );
      } catch (dbErr) {
        console.warn('[Live Matchmaking DB Error]:', dbErr.message);
      }
    }

    const p1Url = `${FRONTEND_URL}/game/${cleanGame}/play?mode=live&matchId=${roomId}&side=WHITE&opponent=${encodeURIComponent(user2.username)}&platform=discord`;
    const p2Url = `${FRONTEND_URL}/game/${cleanGame}/play?mode=live&matchId=${roomId}&side=BLACK&opponent=${encodeURIComponent(user1.username)}&platform=discord`;

    // Send DM to User 1 (White)
    sendDiscordUserDm(user1.userId, {
      embeds: [
        {
          title: '⚔️ Match Found! You Play White',
          description: `You have been paired against **@${user2.username}** in **${cleanGame.toUpperCase()}**!\n\n` +
            `🎮 **Room:** \`#${roomId}\`\n` +
            `⏱️ **Time Control:** RAPID (10m)\n\n` +
            `Click below to enter the live arena immediately:`,
          color: 0x00FF88,
          footer: { text: 'NexPlay Ranked Live • Base Mainnet', icon_url: 'https://www.nexplaygame.xyz/icons/icon-192x192.png' },
        },
      ],
      components: [
        {
          type: 1,
          components: [
            { type: 2, style: 5, label: '🚀 Enter Live Match', url: p1Url },
          ],
        },
      ],
    }).catch(() => {});

    // Send DM to User 2 (Black)
    sendDiscordUserDm(user2.userId, {
      embeds: [
        {
          title: '⚔️ Match Found! You Play Black',
          description: `You have been paired against **@${user1.username}** in **${cleanGame.toUpperCase()}**!\n\n` +
            `🎮 **Room:** \`#${roomId}\`\n` +
            `⏱️ **Time Control:** RAPID (10m)\n\n` +
            `Click below to enter the live arena immediately:`,
          color: 0x00FF88,
          footer: { text: 'NexPlay Ranked Live • Base Mainnet', icon_url: 'https://www.nexplaygame.xyz/icons/icon-192x192.png' },
        },
      ],
      components: [
        {
          type: 1,
          components: [
            { type: 2, style: 5, label: '🚀 Enter Live Match', url: p2Url },
          ],
        },
      ],
    }).catch(() => {});

    // Broadcast in channel if available
    const broadcastChannel = user1.channelId || user2.channelId;
    if (broadcastChannel && DISCORD_BOT_TOKEN) {
      const axios = require('axios');
      axios.post(
        `https://discord.com/api/v10/channels/${broadcastChannel}/messages`,
        {
          embeds: [
            {
              title: `⚡ **Live Match Ready • [${cleanGame.toUpperCase()}]**`,
              description: `**@${user1.username}** (White) vs **@${user2.username}** (Black)\n\n🎮 **Room:** \`#${roomId}\`\nBoth players have been dispatched their arena links via DM!`,
              color: 0x00E5FF,
              footer: { text: 'NexPlay Live Matchmaking • Base Network', icon_url: 'https://www.nexplaygame.xyz/icons/icon-192x192.png' },
            },
          ],
          components: [
            {
              type: 1,
              components: [
                { type: 2, style: 5, label: `🚀 Enter Match #${roomId.slice(-6)}`, url: p1Url },
              ],
            },
          ],
        },
        {
          headers: { Authorization: `Bot ${DISCORD_BOT_TOKEN}`, 'Content-Type': 'application/json' },
          timeout: 5000,
        }
      ).catch(() => {});
    }

    return {
      matched: true,
      opponent: user2,
      roomId,
      url: p1Url,
    };
  }

  // 3. No opponent yet: add caller to the queue
  activeQueue.push(userEntry);
  discordMatchmakingQueue.set(cleanGame, activeQueue);

  return {
    matched: false,
    queueSize: activeQueue.length,
  };
}

// 1. Definition of NexPlay Slash Commands
const SLASH_COMMANDS = [
  {
    name: 'play',
    description: 'Launch NexPlay Arcade Hub (Practice & AI matches) in this channel',
    options: [
      {
        name: 'game',
        type: 3, // STRING
        description: 'Specific game to launch',
        required: false,
        choices: [
          { name: '♟️ Chess', value: 'chess' },
          { name: '🔴 Checkers', value: 'checkers' },
          { name: '🎲 Ludo', value: 'ludo' },
        ],
      },
    ],
  },
  {
    name: 'live',
    description: 'Find a real-time live multiplayer match with on-chain ELO ratings on Base',
    options: [
      {
        name: 'game',
        type: 3, // STRING
        description: 'Game to queue for live multiplayer matchmaking',
        required: false,
        choices: [
          { name: '♟️ Chess Masters (Ranked Live)', value: 'chess' },
          { name: '🔴 Checkers Royale (Ranked Live)', value: 'checkers' },
          { name: '🎲 Ludo Superstars (Live Multiplayer)', value: 'ludo' },
        ],
      },
    ],
  },
  {
    name: 'daily',
    description: 'Claim your daily login streak & XP rewards (synced with web roulette)',
  },
  {
    name: 'challenge',
    description: 'Directly challenge a server member to an instant 1v1 match',
    options: [
      {
        name: 'opponent',
        type: 6, // USER
        description: 'The server member to challenge',
        required: true,
      },
      {
        name: 'game',
        type: 3,
        description: 'Game choice',
        required: true,
        choices: [
          { name: '♟️ Chess', value: 'chess' },
          { name: '🔴 Checkers', value: 'checkers' },
          { name: '🎲 Ludo', value: 'ludo' },
        ],
      },
      {
        name: 'time_control',
        type: 3,
        description: 'Time control for the match',
        required: false,
        choices: [
          { name: '⚡ Blitz (3m+2s)', value: 'BLITZ' },
          { name: '⏱️ Rapid (10m)', value: 'RAPID' },
          { name: '⏳ Classical (30m)', value: 'CLASSICAL' },
        ],
      },
    ],
  },
  {
    name: 'tournaments',
    description: 'View active community tournaments or host a prize bracket with step-by-step wizard',
  },
  {
    name: 'leaderboards',
    description: 'View server power rankings or global Base ELO leaderboards',
    options: [
      {
        name: 'game',
        type: 3,
        description: 'Filter by specific game',
        required: false,
        choices: [
          { name: 'All Games', value: 'ALL' },
          { name: '♟️ Chess', value: 'CHESS' },
          { name: '🔴 Checkers', value: 'CHECKERS' },
          { name: '🎲 Ludo', value: 'LUDO' },
        ],
      },
    ],
  },
  {
    name: 'stats',
    description: 'View your local server record and global NexPlay profile stats',
    options: [
      {
        name: 'user',
        type: 6,
        description: 'Check another player’s stats',
        required: false,
      },
    ],
  },
  {
    name: 'setup',
    description: 'Configure NexPlay channels, roles, and settings for this server (Admin only)',
    options: [
      {
        name: 'game_channel',
        type: 7, // CHANNEL
        description: 'Designated channel for game embeds and challenges',
        required: false,
      },
      {
        name: 'announcement_channel',
        type: 7, // CHANNEL
        description: 'Designated channel for match results and tournament updates',
        required: false,
      },
      {
        name: 'host_role',
        type: 8, // ROLE
        description: 'Role allowed to host community tournaments',
        required: false,
      },
      {
        name: 'gladiator_role',
        type: 8, // ROLE
        description: 'Role automatically granted upon first server win',
        required: false,
      },
      {
        name: 'centurion_role',
        type: 8, // ROLE
        description: 'Role automatically granted upon 10 server wins',
        required: false,
      },
    ],
  },
  {
    name: 'balance',
    description: 'View your Base assets and gaming XP balance',
  },
  {
    name: 'deposit',
    description: 'Get your personal Base deposit address to fund your account',
  },
  {
    name: 'withdraw',
    description: 'Withdraw your winnings to your connected Base wallet',
  },
  {
    name: 'register',
    description: 'Link your Web3 wallet and profile with NexPlay',
  },
  {
    name: 'help',
    description: 'Help with NexPlay Bot commands and features',
  },
  {
    name: 'about',
    description: 'Learn about NexPlay on Base',
  },
];

/**
 * Helper to fetch on-chain ETH balance safely
 */
async function getSafeEthBalance(walletAddress) {
  if (!walletAddress || !ethers.isAddress(walletAddress)) return '0.000';
  try {
    const provider = new ethers.JsonRpcProvider(BASE_RPC_URL);
    const balanceWei = await Promise.race([
      provider.getBalance(walletAddress),
      new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), 2500)),
    ]);
    const eth = parseFloat(ethers.formatEther(balanceWei));
    return eth.toFixed(4);
  } catch (_) {
    return '0.000';
  }
}

/**
 * Helper to safely verify Administrator / Manage Guild permissions
 */
function isServerAdmin(interaction) {
  if (!interaction?.guild_id) return true;
  const perms = interaction.member?.permissions;
  if (!perms) return false;
  if (typeof perms.has === 'function') {
    return perms.has('Administrator') || perms.has('ManageGuild');
  }
  try {
    const bitmask = BigInt(perms);
    const ADMIN_BIT = BigInt(0x8);
    const MANAGE_GUILD_BIT = BigInt(0x20);
    return Boolean((bitmask & ADMIN_BIT) || (bitmask & MANAGE_GUILD_BIT));
  } catch (_) {
    return false;
  }
}

/**
 * Handle incoming Discord Interaction payload (Webhook / Interaction Gateway)
 */
async function handleDiscordInteraction(interaction) {
  const { type, data, guild_id, member, user } = interaction;
  const caller = member?.user || user;
  const username = caller?.username || 'gladiator';
  const userId = caller?.id;
  const globalName = caller?.global_name || null;

  const getAuthedUser = (targetId = userId, targetUsername = username, targetGlobal = globalName) =>
    getLinkedNexPlayUser(targetId, targetUsername, targetGlobal);

  const db = getDatabase();

  // Handle Button Component Clicks (Type 3)
  if (type === 3) {
    const customId = data?.custom_id;

    // 1. Daily Check-In Button
    if (customId === 'btn_daily_checkin') {
      const linkedUser = await getAuthedUser();
      if (!linkedUser) {
        return {
          type: 4,
          data: {
            ...createRegisterEmbed({ username, isLinked: false, appUrl: FRONTEND_URL }),
            flags: 64,
          },
        };
      }

      try {
        const checkInResult = await ProgressionService.handleDailyCheckIn(linkedUser.id);
        return {
          type: 4,
          data: {
            ...createDailyCheckInEmbed({
              username,
              success: checkInResult.success,
              message: checkInResult.message,
              rewardXp: 50,
              currentStreak: checkInResult.currentStreak || 1,
              longestStreak: checkInResult.longestStreak || 1,
              nextCheckInHours: checkInResult.nextCheckInHours || 20,
              appUrl: FRONTEND_URL,
            }),
            flags: 64,
          },
        };
      } catch (err) {
        console.error('[Daily Check-In Error]:', err);
        return {
          type: 4,
          data: {
            content: '⚠️ Failed to claim daily check-in. Please try again.',
            flags: 64,
          },
        };
      }
    }

    // 2. Deposit Button
    if (customId === 'btn_deposit') {
      const linkedUser = await getAuthedUser();
      if (!linkedUser || !linkedUser.wallet) {
        return {
          type: 4,
          data: {
            ...createRegisterEmbed({ username, isLinked: false, appUrl: FRONTEND_URL }),
            flags: 64,
          },
        };
      }
      const address = linkedUser.wallet;
      return {
        type: 4,
        data: {
          embeds: [
            {
              title: '💳 Deposit Assets to NexPlay [Base]',
              description: `To deposit USDC or ETH to your NexPlay gaming balance on Base, transfer to your connected account:\n\n\`${address}\`\n\n*(Deposits are automatically credited to your balance upon 1 block confirmation on Base)*`,
              color: 0x00E5FF,
            },
          ],
          flags: 64, // Ephemeral
        },
      };
    }

    // 3. Withdraw Button
    if (customId === 'btn_withdraw') {
      const linkedUser = await getAuthedUser();
      if (!linkedUser) {
        return {
          type: 4,
          data: {
            ...createRegisterEmbed({ username, isLinked: false, appUrl: FRONTEND_URL }),
            flags: 64,
          },
        };
      }
      return {
        type: 4,
        data: {
          embeds: [
            {
              title: '📦 Withdraw Assets [Base]',
              description: `To withdraw your USDC or ETH balance, visit your profile on the web:\n\n👉 [nexplaygame.xyz/profile](${FRONTEND_URL}/profile)`,
              color: 0xFACC15,
            },
          ],
          flags: 64,
        },
      };
    }

    // 4. Stats Button
    if (customId === 'btn_arcade_stats') {
      const linkedUser = await getAuthedUser();
      if (linkedUser) {
        return {
          type: 4,
          data: {
            ...createStatsEmbed({ user: linkedUser, appUrl: FRONTEND_URL }),
            flags: 64,
          },
        };
      }
      return {
        type: 4,
        data: {
          ...createRegisterEmbed({ username, isLinked: false, appUrl: FRONTEND_URL }),
          flags: 64,
        },
      };
    }

    // 4b. Select Menu: Game Launcher Dropdown
    if (customId === 'select_play_game') {
      const selectedGame = data?.values?.[0] || 'chess';
      const gameTitles = {
        chess: '♟️ Chess Masters Arena',
        checkers: '🔴 Checkers Royale Arena',
        ludo: '🎲 Ludo Superstars Arena',
      };
      const gameDescs = {
        chess: 'Enter real-time 1v1 ranked duels or play against tactical AI with on-chain ELO tracking on Base.',
        checkers: 'Classic 8x8 jumping, mandatory capture chains, and dynamic king crowning.',
        ludo: '2 to 4 player roll-and-race token board battle. Roll 6 to spawn, capture tokens, and race home.',
      };

      return {
        type: 4,
        data: {
          embeds: [
            {
              title: gameTitles[selectedGame] || '🎮 NexPlay Arena',
              description: `${gameDescs[selectedGame] || 'Launch your match below:'}\n\nClick **Launch Arena** to enter matchmaking or challenge server rivals:`,
              color: 0x00E5FF,
              thumbnail: { url: 'https://www.nexplaygame.xyz/icons/icon-192x192.png' },
              footer: {
                text: 'NexPlay on Base • Instant Matchmaking',
                icon_url: 'https://www.nexplaygame.xyz/icons/icon-192x192.png',
              },
            },
          ],
          components: [
            {
              type: 1,
              components: [
                {
                  type: 2,
                  style: 5,
                  label: `🚀 Launch ${selectedGame.toUpperCase()} Arena`,
                  url: `${FRONTEND_URL}/game/${selectedGame}/matchmaking?mode=ranked&platform=discord`,
                },
                {
                  type: 2,
                  style: 2,
                  label: '🔙 Back to Hub',
                  custom_id: 'btn_back_to_arcade',
                },
              ],
            },
          ],
        },
      };
    }

    // 4c. Back to Arcade Hub Button
    if (customId === 'btn_back_to_arcade') {
      return {
        type: 4,
        data: createPlayEmbed(FRONTEND_URL),
      };
    }

    // 4d. Select Menu: Live Ranked Multiplayer Matchmaking Dropdown
    if (customId === 'select_live_game') {
      const selectedGameVal = data?.values?.[0] || 'live_chess';
      const cleanGame = selectedGameVal.replace('live_', '') || 'chess';
      const gameTitles = {
        chess: '♟️ Chess Masters (Ranked Live)',
        checkers: '🔴 Checkers Royale (Ranked Live)',
        ludo: '🎲 Ludo Superstars (Live Multiplayer)',
      };

      const matchResult = await processDiscordMatchmakingQueue(cleanGame, {
        userId,
        username,
        channelId: interaction.channel_id,
        guildId: guild_id,
        joinedAt: Date.now(),
      });

      if (matchResult.matched) {
        return {
          type: 4,
          data: {
            embeds: [
              {
                title: `⚡ **Live Match Found! • [${cleanGame.toUpperCase()}]**`,
                description: `⚔️ **@${username}** has been paired against **@${matchResult.opponent.username}**!\n\n` +
                  `🎮 **Match Room:** \`#${matchResult.roomId}\`\n` +
                  `⏱️ **Time Control:** RAPID (10m)\n\n` +
                  `Both players have also received a direct arena invitation via DM. Click below to enter immediately:`,
                color: 0x00FF88,
                thumbnail: { url: 'https://www.nexplaygame.xyz/icons/icon-192x192.png' },
                footer: {
                  text: 'NexPlay on Base • Instant Matchmaking',
                  icon_url: 'https://www.nexplaygame.xyz/icons/icon-192x192.png',
                },
              },
            ],
            components: [
              {
                type: 1,
                components: [
                  {
                    type: 2,
                    style: 5,
                    label: `🚀 Enter Live Match #${matchResult.roomId.slice(-6)}`,
                    url: matchResult.url,
                  },
                ],
              },
            ],
          },
        };
      }

      return {
        type: 4,
        data: {
          embeds: [
            {
              title: `🔍 **Searching for ${cleanGame.toUpperCase()} Opponent...**`,
              description: `**Gladiator:** @${username}\n` +
                `**Arena:** ${gameTitles[cleanGame] || cleanGame.toUpperCase()}\n` +
                `**Status:** ⚡ In queue (Searching Discord & Web gladiators)\n\n` +
                `*When an opponent is found, the bot will notify you instantly with your private game room link!*`,
              color: 0x00E5FF,
              thumbnail: { url: 'https://www.nexplaygame.xyz/icons/icon-192x192.png' },
              footer: {
                text: 'NexPlay on Base • Live Matchmaking Pool',
                icon_url: 'https://www.nexplaygame.xyz/icons/icon-192x192.png',
              },
            },
          ],
          components: [
            {
              type: 1,
              components: [
                {
                  type: 2,
                  style: 5,
                  label: `🌐 Launch Web Queue ↗`,
                  url: `${FRONTEND_URL}/game/${cleanGame}/matchmaking?mode=ranked&platform=discord`,
                },
                {
                  type: 2,
                  style: 4,
                  label: '❌ Cancel Queue',
                  custom_id: `btn_cancel_live_queue:${cleanGame}`,
                },
                {
                  type: 2,
                  style: 2,
                  label: '🔙 Live Hub',
                  custom_id: 'btn_back_to_live',
                },
              ],
            },
          ],
        },
      };
    }

    // 4d2. Cancel Live Matchmaking Queue Button
    if (customId && customId.startsWith('btn_cancel_live_queue')) {
      const cleanGame = customId.split(':')[1] || 'chess';
      if (discordMatchmakingQueue.has(cleanGame)) {
        const queue = discordMatchmakingQueue.get(cleanGame).filter((e) => e.userId !== userId);
        discordMatchmakingQueue.set(cleanGame, queue);
      }
      return {
        type: 4,
        data: {
          content: `❌ You left the **${cleanGame.toUpperCase()}** matchmaking queue. Type \`/live\` to search again anytime!`,
          flags: 64,
        },
      };
    }

    // 4e. Back to Live Hub Button
    if (customId === 'btn_back_to_live') {
      return {
        type: 4,
        data: createLiveEmbed(FRONTEND_URL),
      };
    }

    // 5. Tournaments Button & Dropdown Wizard
    if (customId === 'btn_arcade_tournaments' || customId === 'select_tournament_action') {
      const selectedAction = data?.values?.[0] || 'list_active';

      if (selectedAction.startsWith('quick_create_')) {
        const linkedUser = await getAuthedUser();
        if (!linkedUser) {
          return {
            type: 4,
            data: {
              content: '🛡️ You must link your NexPlay account before hosting a tournament!',
              ...createRegisterEmbed({ username, isLinked: false, appUrl: FRONTEND_URL }),
              flags: 64,
            },
          };
        }

        const gameMap = {
          quick_create_chess: { game: 'CHESS', players: 8, title: '8-Player Chess Community Cup' },
          quick_create_checkers: { game: 'CHECKERS', players: 8, title: '8-Player Checkers Community Cup' },
          quick_create_ludo: { game: 'LUDO', players: 8, title: '8-Player Ludo Community Cup' },
          quick_create_grand_16: { game: 'CHESS', players: 16, title: '16-Player Grand Championship Open' },
        };
        const config = gameMap[selectedAction] || { game: 'CHESS', players: 8, title: '8-Player Community Cup' };
        const serverConfig = await getServerConfig(guild_id);

        let isHost = false;
        if (serverConfig?.hostRoleId) {
          isHost = interaction.member?.roles?.includes(serverConfig.hostRoleId) || isServerAdmin(interaction);
        } else {
          isHost = isServerAdmin(interaction);
        }

        if (!isHost) {
          return {
            type: 4,
            data: {
              content: `🛡️ Tournament creation is restricted to administrators${serverConfig?.hostRoleId ? ` or holders of the <@&${serverConfig.hostRoleId}> role` : ''} in this server.`,
              flags: 64,
            },
          };
        }

        try {
          const newTournament = await TournamentService.createTournament({
            title: config.title,
            name: config.title,
            gameType: config.game,
            maxPlayers: config.players,
            entryType: 'FREE',
            prizePool: 'Free (XP & Role Rewards)',
            discordServerId: guild_id,
            discordChannelId: interaction.channel_id,
            createdBy: username,
            isDiscordGated: !!guild_id,
          });

          return {
            type: 4,
            data: {
              content: `🏆 **Tournament Created!** @${username} has launched **${config.title}**! Click below to enter:`,
              ...createTournamentDetailEmbed({
                tournament: newTournament,
                participants: [],
                appUrl: FRONTEND_URL,
              }),
            },
          };
        } catch (tErr) {
          return {
            type: 4,
            data: { content: `⚠️ Failed to create quick tournament: ${tErr.message}`, flags: 64 },
          };
        }
      }

      let tournaments = [];
      if (db) {
        try {
          tournaments = await db
            .collection('tournaments')
            .find({
              $or: [
                { discordServerId: guild_id },
                { discordServerId: { $in: ['', null] } },
                { isDiscordGated: false },
              ],
            })
            .sort({ createdAt: -1 })
            .limit(5)
            .toArray();

          if (tournaments.length === 0) {
            tournaments = await db.collection('tournaments').find({}).sort({ createdAt: -1 }).limit(5).toArray();
          }
        } catch (e) {
          console.warn('[DB Tournaments Fetch Warning]:', e.message);
        }
      }
      return {
        type: 4,
        data: {
          ...createTournamentsListEmbed({ tournaments, appUrl: FRONTEND_URL }),
        },
      };
    }

    // 6. Leaderboards Button & Dropdown Filter (Dual-Mode: Global vs Server)
    if (customId === 'btn_arcade_leaderboards' || customId === 'select_leaderboard_view' || customId === 'select_leaderboard_game') {
      const selectedVal = data?.values?.[0] || 'VIEW_SERVER_ALL';
      let viewMode = 'SERVER';
      let selectedGame = 'ALL';

      if (selectedVal === 'VIEW_GLOBAL') {
        viewMode = 'GLOBAL';
      } else if (selectedVal === 'VIEW_SERVER_CHESS' || selectedVal === 'CHESS') {
        selectedGame = 'CHESS';
      } else if (selectedVal === 'VIEW_SERVER_CHECKERS' || selectedVal === 'CHECKERS') {
        selectedGame = 'CHECKERS';
      } else if (selectedVal === 'VIEW_SERVER_LUDO' || selectedVal === 'LUDO') {
        selectedGame = 'LUDO';
      } else {
        selectedGame = 'ALL';
      }

      let topGladiators = [];
      if (viewMode === 'GLOBAL') {
        topGladiators = await getGlobalWebsiteLeaderboard(selectedGame, 10);
      } else {
        const serverRatings = await getServerLeaderboard(guild_id, selectedGame, 10);
        if (serverRatings.length > 0) {
          topGladiators = serverRatings.map((r) => ({
            username: r.username || 'Gladiator',
            elo: r.serverElo || 1200,
            wins: r.wins || 0,
            losses: r.losses || 0,
            level: Math.min(100, Math.floor(Math.sqrt(((r.wins || 0) * 100) / 50)) + 1),
          }));
        } else {
          // If no local matches on this server yet, fall back to global rankings
          topGladiators = await getGlobalWebsiteLeaderboard(selectedGame, 10);
          viewMode = 'GLOBAL';
        }
      }

      return {
        type: 4,
        data: {
          ...createLeaderboardsEmbed({
            guildName: 'Server',
            viewMode,
            game: selectedGame,
            topGladiators,
            appUrl: FRONTEND_URL,
          }),
        },
      };
    }

    // 7. Create Tournament Button
    if (customId === 'btn_create_tournament') {
      return {
        type: 4,
        data: {
          embeds: [
            {
              title: '🏆 Host a Community Tournament',
              description: `To create and escrow a tournament prize pool, open the Tournament Creator on the web or select a quick cup above:\n\n👉 [Create Tournament at nexplaygame.xyz](${FRONTEND_URL}/tournaments/create?platform=discord)`,
              color: 0xFACC15,
            },
          ],
          flags: 64,
        },
      };
    }

    // 8. Accept 1v1 Challenge Button
    if (customId && customId.startsWith('btn_accept_challenge:')) {
      const battleId = customId.split(':')[1];
      if (!db) {
        return {
          type: 4,
          data: { content: '⚠️ Database currently offline.', flags: 64 },
        };
      }

      const battle = await db.collection('battles').findOne({
        $or: [{ id: battleId }, { battle_id: battleId }],
      });

      if (!battle) {
        return {
          type: 4,
          data: { content: '❌ This battle challenge no longer exists.', flags: 64 },
        };
      }

      if (battle.status === 'CANCELLED') {
        return {
          type: 4,
          data: { content: '❌ This battle challenge was cancelled.', flags: 64 },
        };
      }

      if (battle.status === 'ACCEPTED' || battle.status === 'STARTED') {
        const roomId = battle.roomId || `${battle.gameType.toLowerCase()}-${battle.id.slice(0, 8)}`;
        return {
          type: 4,
          data: {
            ...createChallengeAcceptedEmbed({
              challengerUsername: battle.challengerUsername,
              opponentUsername: battle.opponentUsername || username,
              game: battle.gameType,
              roomId,
              timeControl: battle.timeControl,
              appUrl: FRONTEND_URL,
            }),
          },
        };
      }

      if (battle.status === 'EXPIRED' || (battle.expiresAt && new Date(battle.expiresAt) < new Date())) {
        await db.collection('battles').updateOne(
          { _id: battle._id },
          { $set: { status: 'EXPIRED' } }
        );
        return {
          type: 4,
          data: {
            ...createChallengeExpiredEmbed({
              challengerUsername: battle.challengerUsername,
              opponentDiscordId: battle.opponentDiscordId,
              game: battle.gameType,
            }),
          },
        };
      }

      // Ensure only the challenged user can accept
      if (battle.opponentDiscordId && battle.opponentDiscordId !== userId) {
        return {
          type: 4,
          data: {
            content: `🛡️ This challenge was directed at <@${battle.opponentDiscordId}>. Type \`/challenge\` to issue your own duel!`,
            flags: 64,
          },
        };
      }

      // Mandatory linking enforcement
      const opponentUser = await getAuthedUser();
      if (!opponentUser) {
        return {
          type: 4,
          data: {
            content: `🛡️ <@${userId}>, you must link your NexPlay account before accepting challenges!`,
            ...createRegisterEmbed({ username, isLinked: false, appUrl: FRONTEND_URL }),
            flags: 64,
          },
        };
      }

      const roomId = `${battle.gameType.toLowerCase()}-${battle.id.slice(0, 8)}`;

      // Atomic lock update: only update if status is still 'PENDING'
      const updateResult = await db.collection('battles').findOneAndUpdate(
        { _id: battle._id, status: 'PENDING' },
        {
          $set: {
            status: 'ACCEPTED',
            roomId,
            opponentId: opponentUser?.id || null,
            opponentAddress: opponentUser?.wallet || null,
            opponentUsername: username,
            opponentDiscordId: userId,
            acceptedAt: new Date(),
          },
        },
        { returnDocument: 'after' }
      );

      const activeBattle = updateResult?.value || updateResult || battle;

      // Create live game_sessions document
      await db.collection('game_sessions').updateOne(
        { id: roomId },
        {
          $set: {
            id: roomId,
            gameType: activeBattle.gameType,
            mode: 'BATTLE',
            battleId: activeBattle.id,
            guildId: activeBattle.guildId || guild_id,
            channelId: activeBattle.channelId || interaction.channel_id,
            status: 'WAITING',
            timeLimitSecs: activeBattle.timeLimitSecs || 600,
            createdBy: activeBattle.challengerId,
            createdAt: new Date(),
            updatedAt: new Date(),
          },
        },
        { upsert: true }
      );

      // Send DM notification to challenger
      if (activeBattle.challengerDiscordId) {
        sendDiscordUserDm(activeBattle.challengerDiscordId, {
          embeds: [
            {
              title: '🔥 Challenge Accepted!',
              description: `**${username}** has accepted your **${activeBattle.gameType}** challenge!\n\n` +
                `🎮 **Match Room:** \`${roomId}\`\n` +
                `⏱️ **Time Control:** ${activeBattle.timeControl || 'RAPID'}\n` +
                `🏳️ **Your Color:** WHITE\n\n` +
                `Click below to enter the match arena immediately!`,
              color: 0x00ff88,
              footer: {
                text: 'NexPlay Arena • Ready to Duel',
                icon_url: 'https://www.nexplaygame.xyz/icons/icon-192x192.png',
              },
            },
          ],
          components: [
            {
              type: 1,
              components: [
                {
                  type: 2,
                  style: 5,
                  label: '🚀 Launch Game (White)',
                  url: `${FRONTEND_URL}/game/${activeBattle.gameType.toLowerCase()}/play?mode=live&matchId=${roomId}&side=WHITE&opponent=${encodeURIComponent(username)}&platform=discord`,
                },
              ],
            },
          ],
        }).catch(() => {});
      }

      // Broadcast accepted status to the server channel if challenge was created in a channel
      const targetChannelId = activeBattle.channelId || interaction.channel_id;
      if (targetChannelId && DISCORD_BOT_TOKEN) {
        const axios = require('axios');
        axios.post(
          `https://discord.com/api/v10/channels/${targetChannelId}/messages`,
          {
            content: `⚔️ **Duel Commencing!** @${username} (Black) has accepted @${activeBattle.challengerUsername}'s (White) **${activeBattle.gameType}** challenge!`,
            ...createChallengeAcceptedEmbed({
              challengerUsername: activeBattle.challengerUsername,
              opponentUsername: username,
              game: activeBattle.gameType,
              roomId,
              timeControl: activeBattle.timeControl,
              appUrl: FRONTEND_URL,
            }),
          },
          {
            headers: {
              Authorization: `Bot ${DISCORD_BOT_TOKEN}`,
              'Content-Type': 'application/json',
            },
            timeout: 5000,
          }
        ).catch(() => {});
      }

      return {
        type: 4,
        data: {
          ...createChallengeAcceptedEmbed({
            challengerUsername: activeBattle.challengerUsername,
            opponentUsername: username,
            game: activeBattle.gameType,
            roomId,
            timeControl: activeBattle.timeControl,
            appUrl: FRONTEND_URL,
          }),
        },
      };
    }

    // 9. Decline 1v1 Challenge Button
    if (customId && customId.startsWith('btn_decline_challenge:')) {
      const battleId = customId.split(':')[1];
      if (!db) {
        return {
          type: 4,
          data: { content: '⚠️ Database currently offline.', flags: 64 },
        };
      }

      const battle = await db.collection('battles').findOne({
        $or: [{ id: battleId }, { battle_id: battleId }],
      });

      if (!battle || battle.status !== 'PENDING') {
        return {
          type: 4,
          data: { content: '❌ Challenge is no longer active.', flags: 64 },
        };
      }

      // Challenger can cancel or challenged opponent can decline
      if (userId !== battle.opponentDiscordId && userId !== battle.challengerDiscordId) {
        return {
          type: 4,
          data: { content: '🛡️ You are not a participant in this duel.', flags: 64 },
        };
      }

      await db.collection('battles').updateOne(
        { id: battle.id },
        {
          $set: {
            status: 'CANCELLED',
            cancelledBy: userId,
            cancelledAt: new Date(),
          },
        }
      );

      // Broadcast decline to the server channel if challenge was created in a channel
      const targetChannelId = battle.channelId || interaction.channel_id;
      if (targetChannelId && DISCORD_BOT_TOKEN) {
        const axios = require('axios');
        axios.post(
          `https://discord.com/api/v10/channels/${targetChannelId}/messages`,
          createChallengeDeclinedEmbed({
            challengerUsername: battle.challengerUsername,
            opponentUsername: username,
            game: battle.gameType,
          }),
          {
            headers: {
              Authorization: `Bot ${DISCORD_BOT_TOKEN}`,
              'Content-Type': 'application/json',
            },
            timeout: 5000,
          }
        ).catch(() => {});
      }

      return {
        type: 4,
        data: {
          ...createChallengeDeclinedEmbed({
            challengerUsername: battle.challengerUsername,
            opponentUsername: username,
            game: battle.gameType,
          }),
        },
      };
    }

    // 10. Join Tournament Button
    if (customId && customId.startsWith('btn_join_tournament:')) {
      const tournamentId = customId.split(':')[1];
      const linkedUser = await getAuthedUser();
      if (!linkedUser) {
        return {
          type: 4,
          data: {
            ...createRegisterEmbed({ username, isLinked: false, appUrl: FRONTEND_URL }),
            flags: 64,
          },
        };
      }

      try {
        await TournamentService.registerParticipant(tournamentId, linkedUser.id, username, linkedUser.avatarUrl);
        const tournamentDoc = await db.collection('tournaments').findOne({ id: tournamentId });
        const participants = await db.collection('tournament_participants').find({ tournamentId }).toArray();

        // Check if bracket reached max capacity to auto-start
        // registerParticipant atomically sets status to 'FULL' on the final slot,
        // so we must check for both statuses here.
        if (participants.length >= (tournamentDoc.maxPlayers || 16) && (tournamentDoc.status === 'REGISTRATION_OPEN' || tournamentDoc.status === 'FULL')) {
          const bracket = TournamentService.generateBracket(participants);
          await db.collection('tournaments').updateOne(
            { id: tournamentId },
            { $set: { status: 'IN_PROGRESS', matches: bracket.matches, currentRound: 1, startedAt: new Date() } }
          );
          if (bracket.matches?.length > 0) {
            await db.collection('tournament_matches').insertMany(
              bracket.matches.map((m) => ({ tournamentId, ...m }))
            );
          }
        }

        // Send DM confirmation to participant
        if (userId) {
          sendDiscordUserDm(userId, {
            embeds: [
              {
                title: `🏆 Registered for ${tournamentDoc?.name || tournamentDoc?.title || 'Tournament'}!`,
                description: `You have successfully secured your spot in **${tournamentDoc?.name || tournamentDoc?.title || 'Community Tournament'}**!\n\n` +
                  `🎮 **Game:** ${(tournamentDoc?.gameType || tournamentDoc?.game || 'CHESS').toUpperCase()}\n` +
                  `💰 **Prize Pool:** ${tournamentDoc?.prizePool || 'XP & Role Rewards'}\n` +
                  `👥 **Slots Filled:** ${participants.length}/${tournamentDoc?.maxPlayers || 16}\n\n` +
                  `You will be notified when bracket pairings go live!`,
                color: 0x5865f2,
                footer: {
                  text: 'NexPlay Tournaments • Base Mainnet',
                  icon_url: 'https://www.nexplaygame.xyz/icons/icon-192x192.png',
                },
              },
            ],
            components: [
              {
                type: 1,
                components: [
                  {
                    type: 2,
                    style: 5,
                    label: '🏆 Tournament Hub',
                    url: `${FRONTEND_URL}/tournaments/${tournamentId}?platform=discord`,
                  },
                ],
              },
            ],
          }).catch(() => {});
        }

        return {
          type: 4,
          data: {
            ...createTournamentDetailEmbed({
              tournament: tournamentDoc,
              participants,
              appUrl: FRONTEND_URL,
            }),
          },
        };
      } catch (regErr) {
        return {
          type: 4,
          data: { content: `⚠️ ${regErr.message}`, flags: 64 },
        };
      }
    }

    // 11. View Tournament Bracket Button
    if (customId && customId.startsWith('btn_view_bracket:')) {
      const tournamentId = customId.split(':')[1];
      const tournamentDoc = await db.collection('tournaments').findOne({ id: tournamentId });
      const matches = await db.collection('tournament_matches').find({ tournamentId }).toArray();

      return {
        type: 4,
        data: {
          ...createBracketEmbed({
            tournament: tournamentDoc || { name: 'Tournament' },
            matches,
          }),
          flags: 64, // Ephemeral
        },
      };
    }
  }

  // Type 2 = APPLICATION_COMMAND (Slash Command)
  if (type === 2) {
    const commandName = data?.name;

    // 1. /daily (Daily Login Streak & XP)
    if (commandName === 'daily') {
      const linkedUser = await getAuthedUser();
      if (!linkedUser) {
        return {
          type: 4,
          data: {
            ...createRegisterEmbed({ username, isLinked: false, appUrl: FRONTEND_URL }),
            flags: 64,
          },
        };
      }

      try {
        const checkInResult = await ProgressionService.handleDailyCheckIn(linkedUser.id);
        return {
          type: 4,
          data: {
            ...createDailyCheckInEmbed({
              username,
              success: checkInResult.success,
              message: checkInResult.message,
              rewardXp: 50,
              currentStreak: checkInResult.currentStreak || 1,
              longestStreak: checkInResult.longestStreak || 1,
              nextCheckInHours: checkInResult.nextCheckInHours || 20,
              appUrl: FRONTEND_URL,
            }),
            flags: 64,
          },
        };
      } catch (err) {
        console.error('[Daily Check-In Error]:', err);
        return {
          type: 4,
          data: {
            content: '⚠️ Failed to claim daily check-in. Please try again.',
            flags: 64,
          },
        };
      }
    }

    // 2. /balance
    if (commandName === 'balance' || commandName === 'wallet') {
      const linkedUser = await getAuthedUser();
      const isLinked = Boolean(linkedUser);
      const walletAddress = linkedUser?.wallet || linkedUser?.wallets?.[0]?.address || null;
      const points = linkedUser?.profile?.lifetimeXp || linkedUser?.profile?.xp || 0;
      const ethBalance = isLinked && walletAddress ? await getSafeEthBalance(walletAddress) : '0.000';

      const embedPayload = createBalanceEmbed({
        username,
        walletAddress,
        isLinked,
        usdcBalance: isLinked ? '0.00' : '0.00',
        ethBalance,
        pointsBalance: String(points),
        appUrl: FRONTEND_URL,
      });

      return {
        type: 4,
        data: {
          ...embedPayload,
          flags: 64, // Ephemeral (Only you can see this)
        },
      };
    }

    // 3. /register
    if (commandName === 'register') {
      const linkedUser = await getAuthedUser();
      const isLinked = Boolean(linkedUser);
      const walletAddress = linkedUser?.wallet || linkedUser?.wallets?.[0]?.address || null;

      const embedPayload = createRegisterEmbed({
        username,
        walletAddress,
        isLinked,
        appUrl: FRONTEND_URL,
      });

      return {
        type: 4,
        data: {
          ...embedPayload,
          flags: 64,
        },
      };
    }

    // 4. /play (Arcade Practice Hub)
    if (commandName === 'play') {
      const selectedGame = data?.options?.find((o) => o.name === 'game')?.value;
      if (selectedGame) {
        return {
          type: 4,
          data: {
            embeds: [
              {
                title: `🎮 **Launching ${selectedGame.toUpperCase()} Practice**`,
                description: `Click below to launch solo practice / AI match in **${selectedGame.toUpperCase()}**:`,
                color: 0x00E5FF,
              },
            ],
            components: [
              {
                type: 1,
                components: [
                  {
                    type: 2,
                    style: 5,
                    label: `🚀 Play ${selectedGame.toUpperCase()} (Practice)`,
                    url: `${FRONTEND_URL}/game/${selectedGame}/play?mode=practice&platform=discord`,
                  },
                ],
              },
            ],
          },
        };
      }

      return {
        type: 4,
        data: createPlayEmbed(FRONTEND_URL),
      };
    }

    // 4b. /live (Live Ranked Multiplayer Matchmaking)
    if (commandName === 'live') {
      const selectedGame = data?.options?.find((o) => o.name === 'game')?.value;
      if (selectedGame) {
        const cleanGame = selectedGame.toLowerCase();
        const matchResult = await processDiscordMatchmakingQueue(cleanGame, {
          userId,
          username,
          channelId: interaction.channel_id,
          guildId: guild_id,
          joinedAt: Date.now(),
        });

        if (matchResult.matched) {
          return {
            type: 4,
            data: {
              embeds: [
                {
                  title: `⚡ **Live Match Found! • [${cleanGame.toUpperCase()}]**`,
                  description: `⚔️ **@${username}** has been paired against **@${matchResult.opponent.username}**!\n\n` +
                    `🎮 **Match Room:** \`#${matchResult.roomId}\`\n` +
                    `⏱️ **Time Control:** RAPID (10m)\n\n` +
                    `Both players have also received their direct link via DM. Click below to enter immediately:`,
                  color: 0x00FF88,
                  thumbnail: { url: 'https://www.nexplaygame.xyz/icons/icon-192x192.png' },
                  footer: {
                    text: 'NexPlay on Base • Instant Matchmaking',
                    icon_url: 'https://www.nexplaygame.xyz/icons/icon-192x192.png',
                  },
                },
              ],
              components: [
                {
                  type: 1,
                  components: [
                    {
                      type: 2,
                      style: 5,
                      label: `🚀 Enter Live Match #${matchResult.roomId.slice(-6)}`,
                      url: matchResult.url,
                    },
                  ],
                },
              ],
            },
          };
        }

        return {
          type: 4,
          data: {
            embeds: [
              {
                title: `🔍 **Searching for ${cleanGame.toUpperCase()} Opponent...**`,
                description: `**Gladiator:** @${username}\n` +
                  `**Arena:** ${cleanGame.toUpperCase()} (Ranked Live)\n` +
                  `**Status:** ⚡ In queue (Searching active Discord & Web players)\n\n` +
                  `*When an opponent is found, the bot will notify you instantly with your private game room link!*`,
                color: 0x00E5FF,
                thumbnail: { url: 'https://www.nexplaygame.xyz/icons/icon-192x192.png' },
                footer: {
                  text: 'NexPlay on Base • Live Matchmaking Pool',
                  icon_url: 'https://www.nexplaygame.xyz/icons/icon-192x192.png',
                },
              },
            ],
            components: [
              {
                type: 1,
                components: [
                  {
                    type: 2,
                    style: 5,
                    label: `🌐 Launch Web Queue ↗`,
                    url: `${FRONTEND_URL}/game/${cleanGame}/matchmaking?mode=ranked&platform=discord`,
                  },
                  {
                    type: 2,
                    style: 4,
                    label: '❌ Cancel Queue',
                    custom_id: `btn_cancel_live_queue:${cleanGame}`,
                  },
                ],
              },
            ],
          },
        };
      }

      return {
        type: 4,
        data: createLiveEmbed(FRONTEND_URL),
      };
    }

    // 5. /challenge
    if (commandName === 'challenge') {
      const targetUserId = data?.options?.find((o) => o.name === 'opponent')?.value;
      const game = data?.options?.find((o) => o.name === 'game')?.value || 'chess';
      const timeControlOption = data?.options?.find((o) => o.name === 'time_control')?.value || 'RAPID';

      if (!targetUserId) {
        return {
          type: 4,
          data: { content: '⚠️ Please mention a valid server member to challenge.', flags: 64 },
        };
      }

      if (targetUserId === userId) {
        return {
          type: 4,
          data: { content: '⚠️ You cannot challenge yourself to a duel!', flags: 64 },
        };
      }

      // Prevent challenging bots
      let isBotTarget = false;
      if (interaction.data?.resolved?.users?.[targetUserId]?.bot) {
        isBotTarget = true;
      } else if (discordClient) {
        try {
          const cachedOrFetched = discordClient.users?.cache?.get(targetUserId) || (await discordClient.users?.fetch(targetUserId).catch(() => null));
          if (cachedOrFetched?.bot) {
            isBotTarget = true;
          }
        } catch (_) {}
      }

      if (isBotTarget) {
        return {
          type: 4,
          data: { content: '🤖 You cannot challenge a bot to a duel!', flags: 64 },
        };
      }

      // Prevent duplicate pending challenges
      if (db) {
        const existingPending = await db.collection('battles').findOne({
          challengerDiscordId: userId,
          opponentDiscordId: targetUserId,
          status: 'PENDING',
          expiresAt: { $gt: new Date() },
        });
        if (existingPending) {
          return {
            type: 4,
            data: { content: '⚠️ You already have an active pending challenge against this player. Wait for them to respond or let it expire.', flags: 64 },
          };
        }
      }

      const challenger = await getAuthedUser();
      if (!challenger) {
        return {
          type: 4,
          data: {
            ...createRegisterEmbed({ username, isLinked: false, appUrl: FRONTEND_URL }),
            flags: 64,
          },
        };
      }

      const battleId = uuidv4();
      const timeControlLabel = timeControlOption === 'BLITZ' ? 'BLITZ (3m+2s)' : (timeControlOption === 'CLASSICAL' ? 'CLASSICAL (30m)' : 'RAPID (10m)');
      const timeLimitSecs = timeControlOption === 'BLITZ' ? 180 : (timeControlOption === 'CLASSICAL' ? 1800 : 600);

      if (db) {
        try {
          await db.collection('battles').insertOne({
            id: battleId,
            battle_id: battleId,
            platform: 'discord',
            guildId: guild_id,
            channelId: interaction.channel_id,
            challengerId: challenger.id,
            challengerDiscordId: userId,
            challengerUsername: username,
            challengerAddress: challenger.wallet || null,
            opponentDiscordId: targetUserId,
            gameType: game.toUpperCase(),
            timeControl: timeControlLabel,
            timeLimitSecs,
            status: 'PENDING',
            expiresAt: new Date(Date.now() + 300000), // 5 minutes
            createdAt: new Date(),
          });
        } catch (dbErr) {
          console.error('[DB Create Battle Error]:', dbErr);
        }
      }
      // Send DM notification to challenged opponent
      if (targetUserId) {
        sendDiscordUserDm(targetUserId, {
          embeds: [
            {
              title: '⚔️ You Have Been Challenged on NexPlay!',
              description: `**${username}** has challenged you to a **${game.toUpperCase()}** duel!\n\n` +
                `⏱️ **Time Control:** ${timeControlLabel}\n` +
                `🎮 **Game:** ${game.toUpperCase()}\n\n` +
                `Accept${interaction.channel_id ? ` in <#${interaction.channel_id}>` : ''} or click below:`,
              color: 0xff4500,
              footer: {
                text: 'NexPlay MiniApp • Base Mainnet',
                icon_url: 'https://www.nexplaygame.xyz/icons/icon-192x192.png',
              },
            },
          ],
          components: [
            {
              type: 1,
              components: [
                {
                  type: 2,
                  style: 3,
                  label: '⚔️ Accept Challenge',
                  custom_id: `btn_accept_challenge:${battleId}`,
                },
                {
                  type: 2,
                  style: 4,
                  label: '🏳️ Decline',
                  custom_id: `btn_decline_challenge:${battleId}`,
                },
              ],
            },
          ],
        }).catch(() => {});
      }

      return {
        type: 4,
        data: createChallengeEmbed({
          challengerUsername: username,
          opponentDiscordId: targetUserId,
          game: game.toUpperCase(),
          timeControl: timeControlLabel,
          battleId,
        }),
      };
    }

    // 6. /tournaments (Interactive Native Dropdown Wizard)
    if (commandName === 'tournaments' || commandName === 'tournament') {
      let tournaments = [];
      if (db) {
        try {
          tournaments = await db
            .collection('tournaments')
            .find({
              $or: [
                { discordServerId: guild_id },
                { discordServerId: { $in: ['', null] } },
                { isDiscordGated: false },
              ],
            })
            .sort({ createdAt: -1 })
            .limit(5)
            .toArray();

          if (tournaments.length === 0) {
            tournaments = await db.collection('tournaments').find({}).sort({ createdAt: -1 }).limit(5).toArray();
          }
        } catch (e) {
          console.warn('[DB Tournaments Fetch Warning]:', e.message);
        }
      }

      const embedPayload = createTournamentsListEmbed({ tournaments, appUrl: FRONTEND_URL });
      return {
        type: 4,
        data: embedPayload,
      };
    }

    // 7. /leaderboards (Dual-Mode Leaderboards: Server vs Global)
    if (commandName === 'leaderboards' || commandName === 'leaderboard') {
      const gameFilter = data?.options?.find((o) => o.name === 'game')?.value || 'ALL';
      let viewMode = 'SERVER';
      let topGladiators = [];

      const serverRatings = await getServerLeaderboard(guild_id, gameFilter, 10);
      if (serverRatings.length > 0) {
        topGladiators = serverRatings.map((r) => ({
          username: r.username || 'Gladiator',
          elo: r.serverElo || 1200,
          wins: r.wins || 0,
          losses: r.losses || 0,
          level: Math.min(100, Math.floor(Math.sqrt(((r.wins || 0) * 100) / 50)) + 1),
        }));
      } else {
        topGladiators = await getGlobalWebsiteLeaderboard(gameFilter, 10);
        viewMode = 'GLOBAL';
      }

      const embedPayload = createLeaderboardsEmbed({
        guildName: 'Server',
        viewMode,
        game: gameFilter,
        topGladiators,
        appUrl: FRONTEND_URL,
      });

      return {
        type: 4,
        data: embedPayload,
      };
    }

    // 8. /stats
    if (commandName === 'stats') {
      const targetUserId = data?.options?.find((o) => o.name === 'user')?.value || userId;
      const targetMember = targetUserId !== userId ? (interaction.data?.resolved?.users?.[targetUserId] || interaction.data?.resolved?.members?.[targetUserId]) : null;
      const linkedUser = await getAuthedUser(targetUserId, targetMember?.username, targetMember?.global_name);

      if (!linkedUser) {
        return {
          type: 4,
          data: {
            ...createRegisterEmbed({ username, isLinked: false, appUrl: FRONTEND_URL }),
            flags: 64,
          },
        };
      }

      const serverRatings = await getUserServerRatings(guild_id, linkedUser.id);

      return {
        type: 4,
        data: {
          ...createStatsEmbed({
            user: linkedUser,
            serverRatings,
            guildName: 'Server',
            appUrl: FRONTEND_URL,
          }),
          flags: targetUserId === userId ? 64 : 0,
        },
      };
    }

    // 8b. /setup
    if (commandName === 'setup') {
      if (!isServerAdmin(interaction)) {
        return {
          type: 4,
          data: {
            content: '🛡️ **Permission Denied:** Only server Administrators or Managers can configure NexPlay channels and roles.',
            flags: 64,
          },
        };
      }

      const gameChannel = data?.options?.find((o) => o.name === 'game_channel')?.value;
      const announcementChannel = data?.options?.find((o) => o.name === 'announcement_channel')?.value;
      const hostRole = data?.options?.find((o) => o.name === 'host_role')?.value;
      const gladiatorRole = data?.options?.find((o) => o.name === 'gladiator_role')?.value;
      const centurionRole = data?.options?.find((o) => o.name === 'centurion_role')?.value;

      const updatedConfig = await saveServerConfig(guild_id, {
        guildName: 'This Server',
        gameChannelId: gameChannel,
        announcementChannelId: announcementChannel,
        hostRoleId: hostRole,
        gladiatorRoleId: gladiatorRole,
        centurionRoleId: centurionRole,
        configuredBy: userId,
      });

      return {
        type: 4,
        data: {
          ...createSetupEmbed({
            guildName: updatedConfig?.guildName || 'This Server',
            gameChannelId: updatedConfig?.gameChannelId,
            announcementChannelId: updatedConfig?.announcementChannelId,
            hostRoleId: updatedConfig?.hostRoleId,
            gladiatorRoleId: updatedConfig?.gladiatorRoleId,
            centurionRoleId: updatedConfig?.centurionRoleId,
            accentColor: updatedConfig?.accentColor,
          }),
          flags: 64, // Ephemeral
        },
      };
    }

    // 9. /deposit
    if (commandName === 'deposit') {
      const linkedUser = await getAuthedUser();
      if (!linkedUser || !linkedUser.wallet) {
        return {
          type: 4,
          data: {
            ...createRegisterEmbed({ username, isLinked: false, appUrl: FRONTEND_URL }),
            flags: 64,
          },
        };
      }
      const address = linkedUser.wallet;

      return {
        type: 4,
        data: {
          embeds: [
            {
              title: '💳 **Deposit Assets to NexPlay [Base]**',
              description: `Send USDC or ETH on Base to your gaming address:\n\n\`${address}\`\n\n*Network: Base Mainnet (Chain ID 8453)*`,
              color: 0x00E5FF,
            },
          ],
          flags: 64,
        },
      };
    }

    // 10. /withdraw
    if (commandName === 'withdraw') {
      const linkedUser = await getAuthedUser();
      if (!linkedUser) {
        return {
          type: 4,
          data: {
            ...createRegisterEmbed({ username, isLinked: false, appUrl: FRONTEND_URL }),
            flags: 64,
          },
        };
      }

      return {
        type: 4,
        data: {
          embeds: [
            {
              title: '📦 **Withdraw Balance [Base]**',
              description: `To withdraw your USDC or ETH to an external Base wallet, visit your profile page:\n\n👉 [nexplaygame.xyz/profile](${FRONTEND_URL}/profile)`,
              color: 0xFACC15,
            },
          ],
          flags: 64,
        },
      };
    }

    // 11. /help
    if (commandName === 'help') {
      return {
        type: 4,
        data: createHelpEmbed(),
      };
    }

    // 12. /about
    if (commandName === 'about') {
      return {
        type: 4,
        data: createAboutEmbed(FRONTEND_URL),
      };
    }
  }

  // Default response
  return {
    type: 4,
    data: { content: '🎮 NexPlay Discord Gateway connected!' },
  };
}

// Gateway client initialization
function initDiscordBot() {
  if (!DISCORD_BOT_TOKEN) {
    console.log('ℹ️ Discord Bot Token not set; running in webhook-only mode.');
    return;
  }

  try {
    const { Client, GatewayIntentBits, Partials } = require('discord.js');
    discordClient = new Client({
      intents: [
        GatewayIntentBits.Guilds,
        GatewayIntentBits.GuildMessages,
        GatewayIntentBits.GuildMembers,
      ],
      partials: [Partials.Channel, Partials.Message, Partials.GuildMember],
    });

    discordClient.on('clientReady', () => {
      console.log(`🤖 NexPlay Discord Bot connected live as ${discordClient.user.tag}!`);
      discordClient.user.setActivity('🎮 NexPlay on Base (/play)', { type: 0 });
    });

    discordClient.on('interactionCreate', async (interaction) => {
      try {
        const isChat = interaction.isChatInputCommand();
        const isBtn = interaction.isButton();
        const isSelect =
          typeof interaction.isAnySelectMenu === 'function'
            ? interaction.isAnySelectMenu()
            : typeof interaction.isStringSelectMenu === 'function'
            ? interaction.isStringSelectMenu()
            : false;

        if (!isChat && !isBtn && !isSelect) return;

        const cid = interaction.customId || '';
        const isInPlaceComponent = isBtn || isSelect;
        const isEphemeralComponent = ['btn_arcade_stats', 'btn_create_tournament', 'btn_arcade_tournaments'].includes(cid);

        // Auto-determine ephemeral visibility (Private to user)
        let isEphemeral = true;
        if (isChat) {
          isEphemeral = ['daily', 'balance', 'wallet', 'register', 'stats', 'setup', 'deposit', 'withdraw', 'help', 'about'].includes(interaction.commandName);
        }

        // Defer reply or update immediately so Discord Gateway never times out
        if (!interaction.deferred && !interaction.replied) {
          if (isInPlaceComponent && !isEphemeralComponent) {
            await interaction.deferUpdate().catch(() => {});
          } else {
            await interaction.deferReply({ ephemeral: isEphemeralComponent || isEphemeral }).catch(() => {});
          }
        }

        const simulatedRawInteraction = {
          type: isChat ? 2 : 3,
          data: {
            name: interaction.commandName,
            custom_id: interaction.customId,
            options: interaction.options?.data || [],
            values: isSelect ? interaction.values : [],
          },
          member: {
            user: {
              id: interaction.user.id,
              username: interaction.user.username,
              global_name: interaction.user.globalName,
              avatar: interaction.user.avatar,
            },
            roles: Array.from(interaction.member?.roles?.cache?.keys() || []),
            permissions: interaction.member?.permissions,
          },
          guild_id: interaction.guildId,
          channel_id: interaction.channelId,
        };

        const result = await handleDiscordInteraction(simulatedRawInteraction);

        if (result && result.data) {
          if (result.data.flags === 64 && isInPlaceComponent && !isEphemeralComponent) {
            // Send ephemeral notice without wiping public message
            await interaction.followUp({ ...result.data, ephemeral: true }).catch(() => {});
          } else {
            await interaction.editReply(result.data).catch(async () => {
              if (!interaction.replied) {
                await interaction.followUp(result.data).catch(() => {});
              }
            });
          }
        }
      } catch (err) {
        console.error('[Discord Gateway Interaction Error]:', err);
        try {
          if (interaction.deferred) {
            await interaction.followUp({
              content: '⚠️ An error occurred processing your NexPlay request.',
              ephemeral: true,
            }).catch(() => {});
          }
        } catch (_) {}
      }
    });

    discordClient.login(DISCORD_BOT_TOKEN).catch((err) => {
      console.warn('⚠️ Discord Bot login failed (check token / intents):', err.message);
    });
  } catch (err) {
    console.warn('⚠️ discord.js not loaded or Gateway skipped:', err.message);
  }
}

module.exports = {
  SLASH_COMMANDS,
  handleDiscordInteraction,
  initDiscordBot,
};
