const {
  createBalanceEmbed,
  createRegisterEmbed,
  createPlayEmbed,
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

// 1. Definition of NexPlay Slash Commands
const SLASH_COMMANDS = [
  {
    name: 'play',
    description: 'Launch NexPlay Arcade (Chess, Checkers, Ludo) in this channel',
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
    name: 'daily',
    description: 'Claim your daily login streak & XP rewards',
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
    description: 'View active community tournaments or create a prize bracket',
    options: [
      {
        name: 'action',
        type: 3,
        description: 'List active tournaments or create a new bracket',
        required: false,
        choices: [
          { name: '📋 List Active Tournaments', value: 'list' },
          { name: '🏆 Create Tournament', value: 'create' },
        ],
      },
      {
        name: 'name',
        type: 3,
        description: 'Tournament Title (e.g. Weekly Chess Open)',
        required: false,
      },
      {
        name: 'game',
        type: 3,
        description: 'Game choice for the bracket',
        required: false,
        choices: [
          { name: '♟️ Chess', value: 'CHESS' },
          { name: '🔴 Checkers', value: 'CHECKERS' },
          { name: '🎲 Ludo', value: 'LUDO' },
        ],
      },
      {
        name: 'max_players',
        type: 4, // INTEGER
        description: 'Max number of gladiators in the bracket',
        required: false,
        choices: [
          { name: '4 Players', value: 4 },
          { name: '8 Players', value: 8 },
          { name: '16 Players', value: 16 },
          { name: '32 Players', value: 32 },
        ],
      },
      {
        name: 'entry_type',
        type: 3,
        description: 'Free casual tournament or crypto entry',
        required: false,
        choices: [
          { name: '🎉 Free (XP & Role Rewards)', value: 'FREE' },
          { name: '💎 Paid USDC Escrow Prize Pool', value: 'PAID' },
        ],
      },
      {
        name: 'prize',
        type: 3,
        description: 'Prize pool description (e.g. 50 USDC or 500 XP)',
        required: false,
      },
      {
        name: 'reward_role',
        type: 8, // ROLE
        description: 'Discord role to automatically award to the champion',
        required: false,
      },
    ],
  },
  {
    name: 'leaderboards',
    description: 'View the server-isolated NexPlay Elo Leaderboards',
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

    // 5. Tournaments Button & Dropdown
    if (customId === 'btn_arcade_tournaments' || customId === 'select_tournament_action') {
      const selectedAction = data?.values?.[0] || 'list_active';

      if (selectedAction.startsWith('quick_create_')) {
        const gameMap = {
          quick_create_chess: 'CHESS',
          quick_create_checkers: 'CHECKERS',
          quick_create_ludo: 'LUDO',
        };
        const gameType = gameMap[selectedAction] || 'CHESS';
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
            title: `8-Player ${gameType} Community Cup`,
            name: `8-Player ${gameType} Community Cup`,
            gameType,
            maxPlayers: 8,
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
              content: `🏆 **Tournament Created!** @${username} has launched **8-Player ${gameType} Community Cup**! Click below to enter:`,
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

    // 6. Leaderboards Button & Dropdown Filter
    if (customId === 'btn_arcade_leaderboards' || customId === 'select_leaderboard_game') {
      const selectedGame = data?.values?.[0] || 'ALL';
      const serverRatings = await getServerLeaderboard(guild_id, selectedGame, 10);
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

      return {
        type: 4,
        data: {
          ...createLeaderboardsEmbed({
            guildName: 'Server',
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
              description: `To create and escrow a tournament prize pool, open the Tournament Creator on the web or type \`/tournaments create\`:\n\n👉 [Create Tournament at nexplaygame.xyz](${FRONTEND_URL}/tournaments/create?platform=discord)`,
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

      const opponentUser = await getAuthedUser();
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

    // 4. /play
    if (commandName === 'play') {
      const selectedGame = data?.options?.find((o) => o.name === 'game')?.value;
      if (selectedGame) {
        return {
          type: 4,
          data: {
            embeds: [
              {
                title: `🎮 **Launching ${selectedGame.toUpperCase()}**`,
                description: `Click below to jump into the **${selectedGame.toUpperCase()}** arena!`,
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
                    label: `🚀 Play ${selectedGame.toUpperCase()} Now`,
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
        data: createPlayEmbed(FRONTEND_URL),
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

      // Prevent challenging bots (Discord bot IDs are typically in the application's scope)
      const targetMember = interaction.data?.resolved?.users?.[targetUserId] || interaction.data?.resolved?.members?.[targetUserId];
      if (targetMember?.bot) {
        return {
          type: 4,
          data: { content: '🤖 You cannot challenge a bot to a duel!', flags: 64 },
        };
      }

      // Prevent duplicate pending challenges between the same two users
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

    // 6. /tournaments
    if (commandName === 'tournaments' || commandName === 'tournament') {
      const action = data?.options?.find((o) => o.name === 'action')?.value || 'list';
      const name = data?.options?.find((o) => o.name === 'name')?.value;
      const gameChoice = data?.options?.find((o) => o.name === 'game')?.value || 'CHESS';
      const maxPlayers = data?.options?.find((o) => o.name === 'max_players')?.value || 8;
      const entryType = data?.options?.find((o) => o.name === 'entry_type')?.value || 'FREE';
      const prizePool =
        data?.options?.find((o) => o.name === 'prize')?.value ||
        (entryType === 'PAID' ? 'Prize Pool' : 'Free (XP & Roles)');
      const rewardRole = data?.options?.find((o) => o.name === 'reward_role')?.value;

      if (action === 'create' || name) {
        if (!name) {
          return {
            type: 4,
            data: {
              content: '⚠️ Please specify a tournament title using the `name:` option when creating a bracket.',
              flags: 64,
            },
          };
        }

        const serverConfig = await getServerConfig(guild_id);

        // If a host role is configured, require it. Otherwise, require Discord ADMINISTRATOR permission.
        let isHost = false;
        if (serverConfig?.hostRoleId) {
          isHost = interaction.member?.roles?.includes(serverConfig.hostRoleId);
        } else {
          // Check if user has ADMINISTRATOR permission (bit 0x8)
          const memberPerms = BigInt(interaction.member?.permissions || 0);
          isHost = (memberPerms & BigInt(0x8)) === BigInt(0x8);
        }

        if (!isHost) {
          return {
            type: 4,
            data: {
              content: `🛡️ Tournament creation is restricted to holders of the <@&${serverConfig.hostRoleId}> role in this server.`,
              flags: 64,
            },
          };
        }

        try {
          // Sanitize tournament name to prevent @everyone/@here mention abuse
          const safeName = name.replace(/@(everyone|here)/gi, '[redacted]').slice(0, 80);

          const newTournament = await TournamentService.createTournament({
            title: safeName,
            name: safeName,
            gameType: gameChoice.toUpperCase(),
            maxPlayers: parseInt(maxPlayers, 10),
            entryType: entryType.toUpperCase(),
            prizePool,
            rewardRoleId: rewardRole || null,
            discordServerId: guild_id,
            discordChannelId: interaction.channel_id,
            createdBy: username,
            isDiscordGated: !!guild_id,
          });

          return {
            type: 4,
            data: {
              content: `🏆 **Tournament Created!** @${username} has launched **${safeName}**! Register below:`,
              ...createTournamentDetailEmbed({
                tournament: newTournament,
                participants: [],
                appUrl: FRONTEND_URL,
              }),
            },
          };
        } catch (tErr) {
          console.error('[Tournament Create Error]:', tErr);
          return {
            type: 4,
            data: {
              content: `⚠️ Failed to create tournament: ${tErr.message}`,
              flags: 64,
            },
          };
        }
      }

      // Default: List active tournaments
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

    // 7. /leaderboards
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
        game: gameFilter,
        topGladiators,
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
let discordClient = null;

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
          if (cid === 'select_leaderboard_game' || cid === 'select_tournament_action') {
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
