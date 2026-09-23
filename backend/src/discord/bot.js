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
              thumbnail: { url: 'https://nexplay.gg/NEXPLAY_logo.jpg' },
              footer: {
                text: 'NexPlay on Base • Instant Matchmaking',
                icon_url: 'https://nexplay.gg/NEXPLAY_logo.jpg',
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
                  url: `${FRONTEND_URL}/game/${selectedGame}/play?mode=live&platform=discord`,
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
      const gameDescs = {
        chess: 'Entering real-time 1v1 ranked matchmaking with on-chain Elo rating updates on Base.',
        checkers: 'Entering real-time 1v1 ranked matchmaking with king crowning and mandatory capture chains.',
        ludo: 'Entering real-time multiplayer token board race with live dice roll sync on Base.',
      };

      return {
        type: 4,
        data: {
          embeds: [
            {
              title: gameTitles[cleanGame] || '⚡ Live Matchmaking',
              description: `${gameDescs[cleanGame] || 'Entering queue:'}\n\nClick **Enter Matchmaking Queue** below to find your opponent:`,
              color: 0x00E5FF,
              thumbnail: { url: 'https://nexplay.gg/NEXPLAY_logo.jpg' },
              footer: {
                text: 'NexPlay on Base • Live Matchmaking Queue',
                icon_url: 'https://nexplay.gg/NEXPLAY_logo.jpg',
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
                  label: `🚀 Enter ${cleanGame.toUpperCase()} Queue`,
                  url: `${FRONTEND_URL}/game/${cleanGame}/play?mode=live&platform=discord`,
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
          isHost = interaction.member?.roles?.includes(serverConfig.hostRoleId);
        } else {
          const memberPerms = BigInt(interaction.member?.permissions || 0);
          isHost = (memberPerms & BigInt(0x8)) === BigInt(0x8);
        }

        if (!isHost) {
          return {
            type: 4,
            data: {
              content: `🛡️ Tournament creation is restricted to administrators or holders of the <@&${serverConfig?.hostRoleId}> role in this server.`,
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
        if (db) {
          try {
            const globalProfiles = await db.collection('profiles')
              .find({ $or: [{ xp: { $gt: 0 } }, { wins: { $gt: 0 } }, { elo: { $gt: 0 } }] })
              .sort({ xp: -1, elo: -1 })
              .limit(10)
              .toArray();

            const userIds = globalProfiles.map((p) => p.userId).filter(Boolean);
            const users = await db.collection('users').find({ id: { $in: userIds } }).toArray();
            const userMap = new Map(users.map((u) => [u.id, u.username || u.name || 'Gladiator']));

            topGladiators = globalProfiles.map((p) => ({
              username: userMap.get(p.userId) || p.username || (p.walletAddress ? `${p.walletAddress.slice(0, 6)}...` : 'Gladiator'),
              elo: p.elo || 1200,
              wins: p.wins || 0,
              losses: p.losses || 0,
              level: p.level || Math.min(100, Math.floor(Math.sqrt(((p.xp || 0) / 50))) + 1),
            }));
          } catch (gErr) {
            console.warn('[Global Leaderboard Fetch Warning]:', gErr.message);
          }
        }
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

      if (battle.expiresAt && new Date(battle.expiresAt) < new Date()) {
        await db.collection('battles').updateOne(
          { id: battle.id },
          { $set: { status: 'EXPIRED' } }
        );
        return {
          type: 4,
          data: { content: '⏰ This battle challenge has expired.', flags: 64 },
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

      // Update battle status in DB
      await db.collection('battles').updateOne(
        { id: battle.id },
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
        }
      );

      // Create live game_sessions document
      await db.collection('game_sessions').updateOne(
        { id: roomId },
        {
          $set: {
            id: roomId,
            gameType: battle.gameType,
            mode: 'BATTLE',
            battleId: battle.id,
            guildId: battle.guildId || guild_id,
            channelId: battle.channelId || interaction.channel_id,
            status: 'WAITING',
            timeLimitSecs: battle.timeLimitSecs || 600,
            createdBy: battle.challengerId,
            createdAt: new Date(),
            updatedAt: new Date(),
          },
        },
        { upsert: true }
      );

      // Send DM notification to challenger
      if (battle.challengerDiscordId) {
        sendDiscordUserDm(battle.challengerDiscordId, {
          embeds: [
            {
              title: '🔥 Challenge Accepted!',
              description: `**${username}** has accepted your **${battle.gameType}** challenge!\n\n` +
                `🎮 **Match Room:** \`${roomId}\`\n` +
                `⏱️ **Time Control:** ${battle.timeControl || 'RAPID'}\n\n` +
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
                  label: '🚀 Launch Game Match',
                  url: `${FRONTEND_URL}/game/${battle.gameType.toLowerCase()}/play?roomId=${roomId}&platform=discord`,
                },
              ],
            },
          ],
        }).catch(() => {});
      }

      return {
        type: 4,
        data: {
          ...createChallengeAcceptedEmbed({
            challengerUsername: battle.challengerUsername,
            opponentUsername: username,
            game: battle.gameType,
            roomId,
            timeControl: battle.timeControl,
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
        return {
          type: 4,
          data: {
            embeds: [
              {
                title: `⚡ **Live Ranked Matchmaking • [${selectedGame.toUpperCase()}]**`,
                description: `Click below to enter the live queue and duel other gladiators in real-time:`,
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
                    label: `🚀 Enter ${selectedGame.toUpperCase()} Live Queue`,
                    url: `${FRONTEND_URL}/game/${selectedGame}/play?mode=live&platform=discord`,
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
      const targetMember = interaction.data?.resolved?.users?.[targetUserId] || interaction.data?.resolved?.members?.[targetUserId];
      if (targetMember?.bot) {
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
                `Accept in <#${interaction.channel_id || ''}> or click below:`,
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
      const serverRatings = await getServerLeaderboard(guild_id, gameFilter, 10);
      let topGladiators = [];
      if (serverRatings.length > 0) {
        topGladiators = serverRatings.map((r) => ({
          username: r.username || 'Gladiator',
          elo: r.serverElo || 1200,
          wins: r.wins || 0,
          losses: r.losses || 0,
          level: Math.min(100, Math.floor(Math.sqrt(((r.wins || 0) * 100) / 50)) + 1),
        }));
      }

      const embedPayload = createLeaderboardsEmbed({
        guildName: 'Server',
        viewMode: 'SERVER',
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

        // Auto-determine ephemeral visibility (Private to user)
        let isEphemeral = true;
        if (isChat) {
          isEphemeral = ['daily', 'balance', 'wallet', 'register', 'stats', 'setup', 'deposit', 'withdraw', 'help', 'about'].includes(interaction.commandName);
        } else if (isBtn) {
          const cid = interaction.customId || '';
          if (cid.startsWith('btn_accept_challenge:') || cid.startsWith('btn_decline_challenge:')) {
            isEphemeral = false;
          }
        } else if (isSelect) {
          const cid = interaction.customId || '';
          if (cid === 'select_leaderboard_game' || cid === 'select_leaderboard_view' || cid === 'select_tournament_action') {
            isEphemeral = false;
          }
        }

        // Defer reply immediately so Discord Gateway never times out
        if (!interaction.deferred && !interaction.replied) {
          await interaction.deferReply({ ephemeral: isEphemeral }).catch(() => {});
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
          },
          guild_id: interaction.guildId,
          channel_id: interaction.channelId,
        };

        const result = await handleDiscordInteraction(simulatedRawInteraction);

        if (result && result.data) {
          await interaction.editReply(result.data).catch(async () => {
            if (!interaction.replied) {
              await interaction.followUp(result.data).catch(() => {});
            }
          });
        }
      } catch (err) {
        console.error('[Discord Gateway Interaction Error]:', err);
        try {
          if (interaction.deferred) {
            await interaction.editReply({
              content: '⚠️ An error occurred processing your NexPlay request.',
            });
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
