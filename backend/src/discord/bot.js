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
const NEXPLAY_LOGO = `${FRONTEND_URL}/NEXPLAY_logo.jpg`;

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

/**
 * Helper to build native Discord Modal popup for Tournament Creation
 */
function createHostTournamentModal(defaultGame = 'CHESS', defaultMax = '8') {
  return {
    custom_id: 'modal_host_tournament',
    title: 'Host Community Tournament',
    components: [
      {
        type: 1, // ActionRow
        components: [
          {
            type: 4, // TextInput
            custom_id: 'modal_tourn_title',
            label: 'Tournament Title',
            style: 1, // Short
            min_length: 3,
            max_length: 45,
            placeholder: 'e.g. Base Chess Championship Season 1',
            required: true,
            value: `${defaultMax}-Player ${defaultGame} Arena Cup`,
          },
        ],
      },
      {
        type: 1,
        components: [
          {
            type: 4,
            custom_id: 'modal_tourn_game',
            label: 'Arena Game (CHESS, CHECKERS, or LUDO)',
            style: 1,
            min_length: 4,
            max_length: 10,
            placeholder: 'CHESS',
            required: true,
            value: defaultGame,
          },
        ],
      },
      {
        type: 1,
        components: [
          {
            type: 4,
            custom_id: 'modal_tourn_max_players',
            label: 'Player Slots (4, 8, 16, or 32)',
            style: 1,
            min_length: 1,
            max_length: 3,
            placeholder: '8',
            required: true,
            value: String(defaultMax),
          },
        ],
      },
      {
        type: 1,
        components: [
          {
            type: 4,
            custom_id: 'modal_tourn_prize',
            label: 'Prize Pool / Rewards',
            style: 1,
            min_length: 1,
            max_length: 40,
            placeholder: 'e.g. 500 XP or 25 USDC',
            required: false,
            value: '500 XP & Roles',
          },
        ],
      },
    ],
  };
}

/**
 * Render Bot V2 ApplicationResult to Discord response payload
 */
function renderV2Result(result) {
  if (!result) return null;
  if (!result.ok && result.error) {
    const errorMsg = result.error.userMessage || result.error.message || 'An unexpected error occurred.';
    return {
      content: `${errorMsg}`,
      flags: 64,
    };
  }
  if (!result.viewModel) return null;
  const { DiscordFeatureRenderer } = require('../bot/adapters/discord/renderer/DiscordFeatureRenderer');
  const vm = result.viewModel;
  let rendered = null;

  switch (vm.type) {
    case 'home':
      rendered = DiscordFeatureRenderer.renderHome(vm);
      break;
    case 'play':
      rendered = DiscordFeatureRenderer.renderPlay(vm);
      break;
    case 'game':
      rendered = DiscordFeatureRenderer.renderGame(vm);
      break;
    case 'duel':
      rendered = DiscordFeatureRenderer.renderDuel(vm);
      break;
    case 'matchmaking':
      rendered = DiscordFeatureRenderer.renderMatchmaking(vm);
      break;
    case 'profile':
      rendered = DiscordFeatureRenderer.renderProfile(vm);
      break;
    case 'daily':
      rendered = DiscordFeatureRenderer.renderDaily(vm);
      break;
    case 'leaderboard':
      rendered = DiscordFeatureRenderer.renderLeaderboard(vm);
      break;
    case 'tournament':
      rendered = DiscordFeatureRenderer.renderTournament(vm);
      break;
    case 'wallet':
      rendered = DiscordFeatureRenderer.renderWallet(vm);
      break;
    case 'setup':
      rendered = DiscordFeatureRenderer.renderSetup(vm);
      break;
    default:
      if (result.flow === 'setup') {
        rendered = DiscordFeatureRenderer.renderSetup(vm);
      }
      break;
  }

  if (rendered) {
    const PUBLIC_FLOWS = ['play', 'game', 'duel', 'matchmaking', 'daily'];
    const isPublicFlow = PUBLIC_FLOWS.includes(vm.type) || PUBLIC_FLOWS.includes(result.flow);
    if (!isPublicFlow) {
      rendered.flags = 64;
    }
  }

  return rendered;
}

/**
 * Process Side Effects emitted by Bot V2 Application Flows
 */
async function processV2Effects(effects = [], interaction = null) {
  if (!Array.isArray(effects) || effects.length === 0) return;
  for (const effect of effects) {
    if (effect.type === 'SEND_CHALLENGE_NOTIFICATION') {
      const { recipientPlatformId, challengerUsername, gameType, battleId } = effect.payload || {};
      if (recipientPlatformId) {
        sendDiscordUserDm(recipientPlatformId, {
          embeds: [
            {
              title: 'You Have Been Challenged on NexPlay!',
              description: `**${challengerUsername || 'A gladiator'}** has challenged you to a **${(gameType || 'CHESS').toUpperCase()}** duel!\n\n` +
                `Accept or click below:`,
              color: 0xff4500,
              footer: {
                text: 'NexPlay Ranked Duels • Base Mainnet',
                icon_url: NEXPLAY_LOGO,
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
                  label: 'Accept Challenge',
                  custom_id: `btn_accept_challenge:${battleId}`,
                },
                {
                  type: 2,
                  style: 4,
                  label: 'Decline',
                  custom_id: `btn_decline_challenge:${battleId}`,
                },
              ],
            },
          ],
        }).catch(() => {});
      }
    } else if (effect.type === 'SEND_MATCH_FOUND_NOTIFICATION') {
      const { recipientPlatformId, opponentUsername, gameType, roomId, matchUrl } = effect.payload || {};
      if (recipientPlatformId) {
        sendDiscordUserDm(recipientPlatformId, {
          embeds: [
            {
              title: `Match Found! • [${(gameType || 'CHESS').toUpperCase()}]`,
              description: `You have been paired against **@${opponentUsername || 'Opponent'}**!\n\n` +
                `**Room:** \`#${roomId}\`\n` +
                `**Time Control:** RAPID (10m)\n\n` +
                `Click below to enter the live arena immediately:`,
              color: 0x00FF88,
              footer: { text: 'NexPlay Ranked Live • Base Mainnet', icon_url: NEXPLAY_LOGO },
            },
          ],
          components: [
            {
              type: 1,
              components: [
                { type: 2, style: 5, label: 'Enter Live Match', url: matchUrl },
              ],
            },
          ],
        }).catch(() => {});
      }
    } else if (effect.type === 'SEND_TOURNAMENT_NOTIFICATION') {
      const { recipientPlatformId, tournamentId, title, game, slotsFilled, prizePool } = effect.payload || {};
      if (recipientPlatformId) {
        sendDiscordUserDm(recipientPlatformId, {
          embeds: [
            {
              title: title || 'Registered for Tournament!',
              description: `You have secured your spot in the **${(game || 'CHESS').toUpperCase()}** bracket!\n\n` +
                `**Slots Filled:** ${slotsFilled || 'In Queue'}\n` +
                `**Prize Pool:** ${prizePool || 'XP & Roles'}\n\n` +
                `You will receive an arena invitation as soon as Round 1 matches go live!`,
              color: 0x5865f2,
              footer: { text: 'NexPlay Tournaments • Base Mainnet', icon_url: NEXPLAY_LOGO },
            },
          ],
          components: [
            {
              type: 1,
              components: [
                { type: 2, style: 5, label: 'Tournament Hub', url: `${FRONTEND_URL}/tournaments/${tournamentId || ''}` },
              ],
            },
          ],
        }).catch(() => {});
      }
    } else if (effect.type === 'SEND_COMMUNITY_ANNOUNCEMENT') {
      const { guildId, title, message } = effect.payload || {};
      if (guildId && DISCORD_BOT_TOKEN) {
        try {
          const { getServerConfig } = require('./serverIsolationService');
          const serverConfig = await getServerConfig(guildId);
          const targetChannelId = serverConfig?.announcementChannelId || serverConfig?.gameChannelId;
          if (targetChannelId) {
            const axios = require('axios');
            await axios.post(
              `https://discord.com/api/v10/channels/${targetChannelId}/messages`,
              {
                embeds: [
                  {
                    title: title || 'NexPlay Announcement',
                    description: message || '',
                    color: 0xffd700,
                    footer: { text: 'NexPlay Community Gaming • Base Mainnet' },
                    timestamp: new Date().toISOString(),
                  },
                ],
              },
              {
                headers: { Authorization: `Bot ${DISCORD_BOT_TOKEN}`, 'Content-Type': 'application/json' },
                timeout: 5000,
              }
            ).catch(() => {});
          }
        } catch (_) {}
      }
    }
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
          title: 'Match Found! You Play White',
          description: `You have been paired against **@${user2.username}** in **${cleanGame.toUpperCase()}**!\n\n` +
            `**Room:** \`#${roomId}\`\n` +
            `**Time Control:** RAPID (10m)\n\n` +
            `Click below to enter the live arena immediately:`,
          color: 0x00FF88,
          footer: { text: 'NexPlay Ranked Live • Base Mainnet', icon_url: NEXPLAY_LOGO },
        },
      ],
      components: [
        {
          type: 1,
          components: [
            { type: 2, style: 5, label: 'Enter Live Match', url: p1Url },
          ],
        },
      ],
    }).catch(() => {});

    // Send DM to User 2 (Black)
    sendDiscordUserDm(user2.userId, {
      embeds: [
        {
          title: 'Match Found! You Play Black',
          description: `You have been paired against **@${user1.username}** in **${cleanGame.toUpperCase()}**!\n\n` +
            `**Room:** \`#${roomId}\`\n` +
            `**Time Control:** RAPID (10m)\n\n` +
            `Click below to enter the live arena immediately:`,
          color: 0x00FF88,
          footer: { text: 'NexPlay Ranked Live • Base Mainnet', icon_url: NEXPLAY_LOGO },
        },
      ],
      components: [
        {
          type: 1,
          components: [
            { type: 2, style: 5, label: 'Enter Live Match', url: p2Url },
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
              title: `**Live Match Ready • [${cleanGame.toUpperCase()}]**`,
              description: `**@${user1.username}** (White) vs **@${user2.username}** (Black)\n\n**Room:** \`#${roomId}\`\nBoth players have been dispatched their arena links via DM!`,
              color: 0x00E5FF,
              footer: { text: 'NexPlay Live Matchmaking • Base Network', icon_url: NEXPLAY_LOGO },
            },
          ],
          components: [
            {
              type: 1,
              components: [
                { type: 2, style: 5, label: `Enter Match #${roomId.slice(-6)}`, url: p1Url },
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
    name: 'nexplay',
    description: 'Launch the NexPlay Community Gaming Hub & Dashboard',
  },
  {
    name: 'play',
    description: 'Play solo practice against tactical AI bots (Chess, Checkers, Ludo)',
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
          { name: 'Chess Masters (Ranked Live)', value: 'chess' },
          { name: 'Checkers Royale (Ranked Live)', value: 'checkers' },
          { name: 'Ludo Superstars (Live Multiplayer)', value: 'ludo' },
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
    description: 'Challenge a server member to an instant 1v1 match (select member & game via dropdowns)',
  },
  {
    name: 'tournaments',
    description: 'View active community tournaments and live brackets',
  },
  {
    name: 'host-tournaments',
    description: 'Host a community tournament bracket (Admin or Tournament Host role required)',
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
          { name: 'Chess', value: 'CHESS' },
          { name: 'Checkers', value: 'CHECKERS' },
          { name: 'Ludo', value: 'LUDO' },
        ],
      },
    ],
  },
  {
    name: 'stats',
    description: 'View your personal local server record and global NexPlay profile stats',
  },
  {
    name: 'setup',
    description: 'Configure NexPlay channels, roles, and settings for this server (Admin only)',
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
 * Helper to safely verify Tournament Host or Administrator permissions
 */
async function canUserHostTournaments(interaction, guildId, serverConfig = null) {
  if (isServerAdmin(interaction)) return true;
  if (!guildId) return false;
  const config = serverConfig || (await getServerConfig(guildId));
  if (config?.hostRoleId) {
    const memberRoles = interaction.member?.roles || [];
    return memberRoles.includes(config.hostRoleId);
  }
  return false;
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

    // 0. Bot V2 Interaction Router Interception for Message Components
    if (customId && (
      customId.startsWith('nx:') ||
      customId.startsWith('act:') ||
      customId.startsWith('btn_accept_challenge:') ||
      customId.startsWith('btn_decline_challenge:') ||
      customId.startsWith('btn_cancel_challenge:') ||
      customId.startsWith('btn_cancel_live_queue') ||
      customId.startsWith('select_leaderboard_') ||
      customId.startsWith('btn_leaderboard_') ||
      customId === 'select_leaderboard_view' ||
      customId === 'select_leaderboard_game' ||
      customId === 'btn_arcade_leaderboards' ||
      customId === 'btn_refresh_leaderboards' ||
      customId === 'btn_arcade_tournaments' ||
      customId === 'btn_refresh_tournaments' ||
      customId === 'btn_arcade_stats' ||
      customId === 'btn_arcade_live' ||
      customId === 'btn_daily_checkin'
    )) {
      try {
        const { defaultRouter } = require('../bot/core/InteractionRouter');
        const result = await defaultRouter.handle(interaction);
        if (result && ((result.ok && result.viewModel) || (!result.ok && result.error))) {
          if (result.effects) {
            await processV2Effects(result.effects, interaction);
          }
          const rendered = renderV2Result(result);
          if (rendered) {
            return {
              type: 4,
              data: rendered,
            };
          }
        }
      } catch (routerErr) {
        console.warn('[V2 Component Router Notice]:', routerErr.message);
      }
    }

    // 0b. Check Link Status Button
    if (customId === 'btn_check_link_status') {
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
              title: `NexPlay Account Verified • @${username}`,
              description: `Your Discord account is connected to NexPlay!\n\n` +
                `**Linked Address:** \`${linkedUser.wallet || 'Connected'}\`\n` +
                `**NexPlay ID:** \`${linkedUser.id || linkedUser._id}\`\n` +
                `**Status:** Verified\n\n` +
                `You are ready to compete in ranked duels, join tournaments, and track your ELO!`,
              color: 0x00E5FF,
              footer: {
                text: 'NexPlay Onchain Arcade • Base Mainnet',
                icon_url: NEXPLAY_LOGO,
              },
            },
          ],
          components: [
            {
              type: 1,
              components: [
                {
                  type: 2,
                  style: 1,
                  label: 'Play Arcade',
                  custom_id: 'btn_open_arcade',
                },
                {
                  type: 2,
                  style: 2,
                  label: 'Tournaments',
                  custom_id: 'btn_arcade_tournaments',
                },
                {
                  type: 2,
                  style: 5,
                  label: 'Manage Profile',
                  url: `${FRONTEND_URL}/profile`,
                },
              ],
            },
          ],
          flags: 64,
        },
      };
    }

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
            content: 'Failed to claim daily check-in. Please try again.',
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
              title: 'Deposit Assets to NexPlay [Base]',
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
              title: 'Withdraw Assets [Base]',
              description: `To withdraw your USDC or ETH balance, visit your NexPlay wallet on Base:\n\n[nexplaygame.xyz/wallet](${FRONTEND_URL}/wallet?platform=discord)`,
              color: 0xFACC15,
            },
          ],
          components: [
            {
              type: 1,
              components: [
                {
                  type: 2,
                  style: 5,
                  label: 'Open NexPlay Wallet',
                  url: `${FRONTEND_URL}/wallet?platform=discord`,
                },
              ],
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
        chess: 'Chess Masters Arena',
        checkers: 'Checkers Royale Arena',
        ludo: 'Ludo Superstars Arena',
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
              title: gameTitles[selectedGame] || 'NexPlay Arena',
              description: `${gameDescs[selectedGame] || 'Launch your match below:'}\n\nClick **Launch Arena** to enter matchmaking or challenge server rivals:`,
              color: 0x00E5FF,
              thumbnail: { url: NEXPLAY_LOGO },
              footer: {
                text: 'NexPlay on Base • Instant Matchmaking',
                icon_url: NEXPLAY_LOGO,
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
                  label: `Launch ${selectedGame.toUpperCase()} Arena`,
                  url: `${FRONTEND_URL}/game/${selectedGame}/matchmaking?mode=ranked&platform=discord`,
                },
                {
                  type: 2,
                  style: 2,
                  label: 'Back to Hub',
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
        chess: 'Chess Masters (Ranked Live)',
        checkers: 'Checkers Royale (Ranked Live)',
        ludo: 'Ludo Superstars (Live Multiplayer)',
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
                title: `**Live Match Found! • [${cleanGame.toUpperCase()}]**`,
                description: `**@${username}** has been paired against **@${matchResult.opponent.username}**!\n\n` +
                  `**Match Room:** \`#${matchResult.roomId}\`\n` +
                  `**Time Control:** RAPID (10m)\n\n` +
                  `Both players have also received a direct arena invitation via DM. Click below to enter immediately:`,
                color: 0x00FF88,
                thumbnail: { url: NEXPLAY_LOGO },
                footer: {
                  text: 'NexPlay on Base • Instant Matchmaking',
                  icon_url: NEXPLAY_LOGO,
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
                    label: `Enter Live Match #${matchResult.roomId.slice(-6)}`,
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
              title: `**Searching for ${cleanGame.toUpperCase()} Opponent...**`,
              description: `**Gladiator:** @${username}\n` +
                `**Arena:** ${gameTitles[cleanGame] || cleanGame.toUpperCase()}\n` +
                `**Status:** In queue (Searching Discord & Web gladiators)\n\n` +
                `*When an opponent is found, the bot will notify you instantly with your private game room link!*`,
              color: 0x00E5FF,
              thumbnail: { url: NEXPLAY_LOGO },
              footer: {
                text: 'NexPlay on Base • Live Matchmaking Pool',
                icon_url: NEXPLAY_LOGO,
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
                  label: `Launch Web Queue`,
                  url: `${FRONTEND_URL}/game/${cleanGame}/matchmaking?mode=ranked&platform=discord`,
                },
                {
                  type: 2,
                  style: 4,
                  label: 'Cancel Queue',
                  custom_id: `btn_cancel_live_queue:${cleanGame}`,
                },
                {
                  type: 2,
                  style: 2,
                  label: 'Live Hub',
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
          content: `You left the **${cleanGame.toUpperCase()}** matchmaking queue. Type \`/live\` to search again anytime!`,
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
              content: 'You must link your NexPlay account before hosting a tournament!',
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
              content: `Tournament creation is restricted to administrators${serverConfig?.hostRoleId ? ` or holders of the <@&${serverConfig.hostRoleId}> role` : ''} in this server.`,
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
              content: `**Tournament Created!** @${username} has launched **${config.title}**! Click below to enter:`,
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
            data: { content: `Failed to create quick tournament: ${tErr.message}`, flags: 64 },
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
        topGladiators = await getGlobalWebsiteLeaderboard(selectedGame, 50);
      } else {
        const serverRatings = await getServerLeaderboard(guild_id, selectedGame, 50);
        if (serverRatings.length > 0) {
          topGladiators = serverRatings.map((r) => ({
            username: r.username || 'Gladiator',
            elo: r.serverElo || 1200,
            wins: r.wins || 0,
            losses: r.losses || 0,
            level: Math.min(100, Math.floor(Math.sqrt(((r.wins || 0) * 100) / 50)) + 1),
          }));
        } else {
          topGladiators = [];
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
              title: 'Host a Community Tournament',
              description: `To create and escrow a tournament prize pool, open the Tournament Creator on the web or select a quick cup above:\n\n[Create Tournament at nexplaygame.xyz](${FRONTEND_URL}/tournaments/create?platform=discord)`,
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
      try {
        if (!db) {
          return {
            type: 4,
            data: { content: 'Database currently offline.', flags: 64 },
          };
        }

        const battle = await db.collection('battles').findOne({
          $or: [{ id: battleId }, { battle_id: battleId }],
        });

      if (!battle) {
        return {
          type: 4,
          data: { content: 'This battle challenge no longer exists.', flags: 64 },
        };
      }

      if (battle.status === 'CANCELLED') {
        return {
          type: 4,
          data: { content: 'This battle challenge was cancelled.', flags: 64 },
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
            content: `This challenge was directed at <@${battle.opponentDiscordId}>. Type \`/challenge\` to issue your own duel!`,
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
            content: `<@${userId}>, you must link your NexPlay account before accepting challenges!`,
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
              title: 'Challenge Accepted!',
              description: `**${username}** has accepted your **${activeBattle.gameType}** challenge!\n\n` +
                `**Match Room:** \`${roomId}\`\n` +
                `**Time Control:** ${activeBattle.timeControl || 'RAPID'}\n` +
                `**Your Color:** WHITE\n\n` +
                `Click below to enter the match arena immediately!`,
              color: 0x00ff88,
              footer: {
                text: 'NexPlay Arena • Ready to Duel',
                icon_url: NEXPLAY_LOGO,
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
                  label: 'Launch Game (White)',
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
            content: `**Duel Commencing!** @${username} (Black) has accepted @${activeBattle.challengerUsername}'s (White) **${activeBattle.gameType}** challenge!`,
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
      } catch (err) {
        return {
          type: 4,
          data: { content: `Challenge acceptance error: ${err.message}`, flags: 64 },
        };
      }
    }

    // 9. Decline 1v1 Challenge Button
    if (customId && customId.startsWith('btn_decline_challenge:')) {
      const battleId = customId.split(':')[1];
      try {
        if (!db) {
          return {
            type: 4,
            data: { content: 'Database currently offline.', flags: 64 },
          };
        }

        const battle = await db.collection('battles').findOne({
          $or: [{ id: battleId }, { battle_id: battleId }],
        });

        if (!battle || battle.status !== 'PENDING') {
          return {
            type: 4,
            data: { content: 'Challenge is no longer pending.', flags: 64 },
          };
        }

        if (userId !== battle.opponentDiscordId) {
          return {
            type: 4,
            data: { content: 'Only the challenged player can decline this challenge.', flags: 64 },
          };
        }

        await db.collection('battles').updateOne(
          { id: battle.id },
          {
            $set: {
              status: 'DECLINED',
              declinedBy: userId,
              declinedAt: new Date(),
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
      } catch (err) {
        return {
          type: 4,
          data: { content: `Challenge decline error: ${err.message}`, flags: 64 },
        };
      }
    }

    // 9b. Cancel 1v1 Challenge Button (Challenger only)
    if (customId && customId.startsWith('btn_cancel_challenge:')) {
      const battleId = customId.split(':')[1];
      try {
        if (!db) {
          return {
            type: 4,
            data: { content: 'Database currently offline.', flags: 64 },
          };
        }

        const battle = await db.collection('battles').findOne({
          $or: [{ id: battleId }, { battle_id: battleId }],
        });

        if (!battle || battle.status !== 'PENDING') {
          return {
            type: 4,
            data: { content: 'Challenge is no longer pending.', flags: 64 },
          };
        }

        if (userId !== battle.challengerDiscordId) {
          return {
            type: 4,
            data: { content: 'Only the challenger can cancel this challenge.', flags: 64 },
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
            embeds: [
              {
                title: 'Challenge Cancelled',
                description: `**@${battle.challengerUsername}** cancelled their **${battle.gameType}** challenge.`,
                color: 0x808080,
                footer: { text: 'NexPlay Ranked Duels', icon_url: NEXPLAY_LOGO },
              },
            ],
          },
        };
      } catch (err) {
        return {
          type: 4,
          data: { content: `Challenge cancellation error: ${err.message}`, flags: 64 },
        };
      }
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
                title: `Registered for ${tournamentDoc?.name || tournamentDoc?.title || 'Tournament'}!`,
                description: `You have successfully secured your spot in **${tournamentDoc?.name || tournamentDoc?.title || 'Community Tournament'}**!\n\n` +
                  `**Game:** ${(tournamentDoc?.gameType || tournamentDoc?.game || 'CHESS').toUpperCase()}\n` +
                  `**Prize Pool:** ${tournamentDoc?.prizePool || 'XP & Role Rewards'}\n` +
                  `**Slots Filled:** ${participants.length}/${tournamentDoc?.maxPlayers || 16}\n\n` +
                  `You will be notified when bracket pairings go live!`,
                color: 0x5865f2,
                footer: {
                  text: 'NexPlay Tournaments • Base Mainnet',
                  icon_url: NEXPLAY_LOGO,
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
                    label: 'Tournament Hub',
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
          data: { content: `${regErr.message}`, flags: 64 },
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

  // Type 5 = MODAL_SUBMIT (Modal Form Responses)
  if (type === 5) {
    const customId = data?.custom_id;

    if (customId === 'modal_host_tournament') {
      const serverConfig = guild_id ? await getServerConfig(guild_id) : null;
      const canHost = await canUserHostTournaments(interaction, guild_id, serverConfig);

      if (!canHost) {
        return {
          type: 4,
          data: {
            content: '🚫 **Permission Denied:** You must be a server Administrator or have the designated Tournament Host role to host tournaments.',
            flags: 64,
          },
        };
      }

      const linkedUser = await getAuthedUser();
      if (!linkedUser) {
        return {
          type: 4,
          data: {
            content: 'You must link your NexPlay account before hosting a tournament!',
            ...createRegisterEmbed({ username, isLinked: false, appUrl: FRONTEND_URL }),
            flags: 64,
          },
        };
      }

      let title = `${username}'s Community Cup`;
      let game = 'CHESS';
      let maxPlayers = 8;
      let prizePool = '500 XP & Roles';

      const rows = data?.components || [];
      for (const row of rows) {
        for (const comp of row.components || []) {
          if (comp.custom_id === 'modal_tourn_title' && comp.value) {
            title = comp.value.trim();
          } else if (comp.custom_id === 'modal_tourn_game' && comp.value) {
            game = comp.value.trim().toUpperCase();
          } else if (comp.custom_id === 'modal_tourn_max_players' && comp.value) {
            const parsed = parseInt(comp.value.trim(), 10);
            if (!isNaN(parsed) && parsed > 1) maxPlayers = parsed;
          } else if (comp.custom_id === 'modal_tourn_prize' && comp.value) {
            prizePool = comp.value.trim();
          }
        }
      }

      const tournamentId = `tourney-${uuidv4().slice(0, 8)}`;
      const cleanGame = ['CHESS', 'CHECKERS', 'LUDO'].includes(game) ? game : 'CHESS';

      const tournamentDoc = {
        id: tournamentId,
        slug: tournamentId,
        name: title,
        title: title,
        gameType: cleanGame,
        game: cleanGame,
        gameKey: cleanGame.toLowerCase(),
        status: 'REGISTRATION_OPEN',
        maxPlayers,
        currentPlayers: 1,
        registeredCount: 1,
        entryFee: 'FREE',
        prizePool: prizePool || '500 XP & Roles',
        format: `${maxPlayers}-Player Single Elimination`,
        timeControl: 'RAPID (10m)',
        discordServerId: guild_id || null,
        scope: guild_id ? 'SERVER' : 'GLOBAL',
        createdBy: userId,
        hostDiscordId: userId,
        hostUsername: username,
        participants: [
          {
            id: uuidv4(),
            userId: linkedUser.id,
            username,
            avatarUrl: caller?.avatar ? `https://cdn.discordapp.com/avatars/${userId}/${caller.avatar}.png` : '/images/chess_3d.jpg',
            seed: 1,
            status: 'REGISTERED',
            joinedAt: new Date(),
          },
        ],
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      if (db) {
        try {
          await db.collection('tournaments').insertOne(tournamentDoc);
          await db.collection('tournament_participants').insertOne({
            id: uuidv4(),
            tournamentId,
            userId: linkedUser.id,
            username,
            avatarUrl: tournamentDoc.participants[0].avatarUrl,
            seed: 1,
            status: 'REGISTERED',
            createdAt: new Date(),
          });
        } catch (dbErr) {
          console.warn('[Modal Tournament DB Insert Warning]:', dbErr.message);
        }
      }

      return {
        type: 4,
        data: {
          content: `🏆 **New Tournament Created!** @${username} has launched **${title}**!`,
          ...createTournamentDetailEmbed({
            tournament: tournamentDoc,
            participants: tournamentDoc.participants,
            appUrl: FRONTEND_URL,
          }),
        },
      };
    }
  }

  // Type 2 = APPLICATION_COMMAND (Slash Command)
  if (type === 2) {
    const commandName = data?.name;

    // 0. Bot V2 Flow Router Interception for Slash Commands
    if (['play', 'nexplay', 'live', 'challenge', 'daily', 'stats', 'leaderboards', 'leaderboard', 'tournaments', 'tournament', 'setup', 'balance', 'wallet', 'deposit', 'withdraw', 'register', 'host-tournaments', 'help', 'about'].includes(commandName)) {
      try {
        const { defaultRouter } = require('../bot/core/InteractionRouter');
        const result = await defaultRouter.handle(interaction);
        if (result && (result.ok && result.viewModel || (!result.ok && result.error))) {
          if (result.effects) {
            await processV2Effects(result.effects, interaction);
          }
          const rendered = renderV2Result(result);
          if (rendered) {
            return {
              type: 4,
              data: rendered,
            };
          }
        }
      } catch (routerErr) {
        console.warn(`[V2 ${commandName} Router Notice]:`, routerErr.message);
      }
    }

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
            content: 'Failed to claim daily check-in. Please try again.',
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

    // 4. /nexplay & /play (NexPlay AI Practice Matches)
    if (commandName === 'nexplay' || commandName === 'play') {
      const selectedGame = data?.options?.find((o) => o.name === 'game')?.value;
      if (selectedGame) {
        const cleanGame = selectedGame.toLowerCase();
        return {
          type: 4,
          data: {
            embeds: [
              {
                title: `**Launching ${cleanGame.toUpperCase()} (AI Practice)**`,
                description: `Click below to launch solo practice against tactical AI bot in **${cleanGame.toUpperCase()}**:`,
                color: 0x00E5FF,
                footer: { text: 'NexPlay AI Practice • Base Mainnet', icon_url: NEXPLAY_LOGO },
              },
            ],
            components: [
              {
                type: 1,
                components: [
                  {
                    type: 2,
                    style: 5,
                    label: `Play ${cleanGame.toUpperCase()} vs AI`,
                    url: `${FRONTEND_URL}/game/${cleanGame}/play?mode=ai&platform=discord`,
                  },
                ],
              },
            ],
          },
        };
      }

      // Render 3 direct AI match launcher buttons
      return {
        type: 4,
        data: {
          embeds: [
            {
              title: '**NexPlay AI Practice Arena**',
              description: 'Play solo practice matches against tactical AI bots (Chess, Checkers, and Ludo) to sharpen your skills before entering ranked arenas.\n\nSelect an arena below to launch your AI practice match:',
              color: 0x00E5FF,
              thumbnail: { url: NEXPLAY_LOGO },
              fields: [
                { name: '♟️ Chess vs AI', value: 'Play against Stockfish AI engine with custom FEN.', inline: true },
                { name: '⚪ Checkers vs AI', value: 'Play against 8x8 jumping AI with crown logic.', inline: true },
                { name: '🎲 Ludo vs AI', value: 'Play 1v1 token race against bot opponent.', inline: true },
              ],
              footer: {
                text: 'NexPlay AI Practice • Solo Training',
                icon_url: NEXPLAY_LOGO,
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
                  label: 'Play Chess (AI)',
                  url: `${FRONTEND_URL}/game/chess/play?mode=ai&platform=discord`,
                },
                {
                  type: 2,
                  style: 5,
                  label: 'Play Checkers (AI)',
                  url: `${FRONTEND_URL}/game/checkers/play?mode=ai&platform=discord`,
                },
                {
                  type: 2,
                  style: 5,
                  label: 'Play Ludo (AI)',
                  url: `${FRONTEND_URL}/game/ludo/play?mode=ai&platform=discord`,
                },
              ],
            },
          ],
        },
      };
    }

    // 4b. /live (Live Ranked Multiplayer Matchmaking)
    if (commandName === 'live') {
      try {
        const { defaultRouter } = require('../bot/core/InteractionRouter');
        const result = await defaultRouter.handle(interaction);
        if (result) {
          if (result.effects && result.effects.length > 0) {
            await processV2Effects(result.effects, interaction);
          }
          const rendered = renderV2Result(result);
          if (rendered) {
            return {
              type: 4,
              data: rendered,
            };
          }
        }
      } catch (routerErr) {
        console.warn('[V2 Live Router Notice]:', routerErr.message);
      }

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
                  title: `**Live Match Found! • [${cleanGame.toUpperCase()}]**`,
                  description: `**@${username}** has been paired against **@${matchResult.opponent.username}**!\n\n` +
                    `**Match Room:** \`#${matchResult.roomId}\`\n` +
                    `**Time Control:** RAPID (10m)\n\n` +
                    `Both players have also received their direct link via DM. Click below to enter immediately:`,
                  color: 0x00FF88,
                  thumbnail: { url: NEXPLAY_LOGO },
                  footer: {
                    text: 'NexPlay on Base • Instant Matchmaking',
                    icon_url: NEXPLAY_LOGO,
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
                      label: `Enter Live Match #${matchResult.roomId.slice(-6)}`,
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
                title: `**Searching for ${cleanGame.toUpperCase()} Opponent...**`,
                description: `**Gladiator:** @${username}\n` +
                  `**Arena:** ${cleanGame.toUpperCase()} (Ranked Live)\n` +
                  `**Status:** In queue (Searching active Discord & Web players)\n\n` +
                  `*When an opponent is found, the bot will notify you instantly with your private game room link!*`,
                color: 0x00E5FF,
                thumbnail: { url: NEXPLAY_LOGO },
                footer: {
                  text: 'NexPlay on Base • Live Matchmaking Pool',
                  icon_url: NEXPLAY_LOGO,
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
                    label: `Launch Web Queue`,
                    url: `${FRONTEND_URL}/game/${cleanGame}/matchmaking?mode=ranked&platform=discord`,
                  },
                  {
                    type: 2,
                    style: 4,
                    label: 'Cancel Queue',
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
          data: {
            embeds: [
              {
                title: '⚔️ **Direct 1v1 Challenge**',
                description: 'Challenge any member in this server to a direct live battle with on-chain ELO tracking.\n\n**1.** Select your opponent below\n**2.** Choose your arena game (Chess, Checkers, or Ludo)',
                color: 0x00E5FF,
                footer: { text: 'NexPlay Ranked Duels • Base Mainnet', icon_url: NEXPLAY_LOGO },
              },
            ],
            components: [
              {
                type: 1,
                components: [
                  {
                    type: 5, // USER_SELECT
                    custom_id: 'act:duel:select_opponent',
                    placeholder: 'Select a server member to challenge...',
                  },
                ],
              },
              {
                type: 1,
                components: [
                  {
                    type: 2,
                    style: 1,
                    label: '♟️ Chess Duel',
                    custom_id: 'act:duel:game:chess',
                  },
                  {
                    type: 2,
                    style: 1,
                    label: '⚪ Checkers Duel',
                    custom_id: 'act:duel:game:checkers',
                  },
                  {
                    type: 2,
                    style: 1,
                    label: '🎲 Ludo Duel',
                    custom_id: 'act:duel:game:ludo',
                  },
                ],
              },
            ],
          },
        };
      }

      if (targetUserId === userId) {
        return {
          type: 4,
          data: { content: 'You cannot challenge yourself to a duel!', flags: 64 },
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
          data: { content: 'You cannot challenge a bot to a duel!', flags: 64 },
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
            data: { content: 'You already have an active pending challenge against this player. Wait for them to respond or let it expire.', flags: 64 },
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
              title: 'You Have Been Challenged on NexPlay!',
              description: `**${username}** has challenged you to a **${game.toUpperCase()}** duel!\n\n` +
                `**Time Control:** ${timeControlLabel}\n` +
                `**Game:** ${game.toUpperCase()}\n\n` +
                `Accept${interaction.channel_id ? ` in <#${interaction.channel_id}>` : ''} or click below:`,
              color: 0xff4500,
              footer: {
                text: 'NexPlay MiniApp • Base Mainnet',
                icon_url: NEXPLAY_LOGO,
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
                  label: 'Accept Challenge',
                  custom_id: `btn_accept_challenge:${battleId}`,
                },
                {
                  type: 2,
                  style: 4,
                  label: 'Decline',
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
      const serverConfig = guild_id ? await getServerConfig(guild_id) : null;
      const canHost = await canUserHostTournaments(interaction, guild_id, serverConfig);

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

      const embedPayload = createTournamentsListEmbed({ tournaments, canHost, appUrl: FRONTEND_URL });
      return {
        type: 4,
        data: embedPayload,
      };
    }

    // 6b. /host-tournaments (Host Community Tournament Bracket)
    if (commandName === 'host-tournaments') {
      const serverConfig = guild_id ? await getServerConfig(guild_id) : null;
      const canHost = await canUserHostTournaments(interaction, guild_id, serverConfig);

      if (!canHost) {
        return {
          type: 4,
          data: {
            content: '**Permission Denied:** You must be a server Administrator or have the designated Tournament Host role to host community tournaments.',
            flags: 64,
          },
        };
      }

      const linkedUser = await getAuthedUser();
      if (!linkedUser) {
        return {
          type: 4,
          data: {
            content: 'You must link your NexPlay account before hosting a tournament!',
            ...createRegisterEmbed({ username, isLinked: false, appUrl: FRONTEND_URL }),
            flags: 64,
          },
        };
      }

      const gameOpt = data?.options?.find((o) => o.name === 'game')?.value || 'chess';
      const maxPlayersOpt = data?.options?.find((o) => o.name === 'players')?.value || 8;
      const titleOpt = data?.options?.find((o) => o.name === 'title')?.value || `${maxPlayersOpt}-Player ${gameOpt.toUpperCase()} Community Cup`;

      const tournamentId = `tourney-${uuidv4().slice(0, 8)}`;
      const cleanGame = gameOpt.toUpperCase();

      if (db) {
        try {
          await db.collection('tournaments').insertOne({
            id: tournamentId,
            name: titleOpt,
            title: titleOpt,
            gameType: cleanGame,
            game: cleanGame,
            gameKey: cleanGame.toLowerCase(),
            status: 'REGISTRATION_OPEN',
            maxPlayers: maxPlayersOpt,
            registeredCount: 1,
            entryFee: 'FREE',
            prizePool: 'XP & Server Recognition',
            organizerId: linkedUser.id,
            organizerName: username,
            discordServerId: guild_id || null,
            isDiscordGated: Boolean(guild_id),
            participants: [{
              userId: linkedUser.id,
              username,
              avatarUrl: linkedUser.avatarUrl || null,
              registeredAt: new Date(),
            }],
            createdAt: new Date(),
          });

          await db.collection('tournament_participants').insertOne({
            tournamentId,
            userId: linkedUser.id,
            username,
            avatarUrl: linkedUser.avatarUrl || null,
            joinedAt: new Date(),
          });
        } catch (dbErr) {
          console.error('[Host Tournament DB Error]:', dbErr);
        }
      }

      const tournamentDoc = await db.collection('tournaments').findOne({ id: tournamentId });
      const participants = await db.collection('tournament_participants').find({ tournamentId }).toArray();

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

    // 8. /stats (Strict Personal Privacy)
    if (commandName === 'stats') {
      const linkedUser = await getAuthedUser(userId, username, globalName);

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
          flags: 64, // Strictly private to caller
        },
      };
    }

    // 8b. /setup
    if (commandName === 'setup') {
      if (!isServerAdmin(interaction)) {
        return {
          type: 4,
          data: {
            content: '**Permission Denied:** Only server Administrators or Managers can configure NexPlay channels and roles.',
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
              title: '**Deposit Assets to NexPlay [Base]**',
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
              title: '**Withdraw Balance [Base]**',
              description: `To withdraw your USDC or ETH balance to an external Base wallet, visit your NexPlay wallet:\n\n[nexplaygame.xyz/wallet](${FRONTEND_URL}/wallet?platform=discord)`,
              color: 0xFACC15,
            },
          ],
          components: [
            {
              type: 1,
              components: [
                {
                  type: 2,
                  style: 5,
                  label: 'Open NexPlay Wallet',
                  url: `${FRONTEND_URL}/wallet?platform=discord`,
                },
              ],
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
    data: { content: 'NexPlay Discord Gateway connected.' },
  };
}

// Gateway client initialization
function initDiscordBot() {
  if (!DISCORD_BOT_TOKEN) {
    console.log('Discord Bot Token not set; running in webhook-only mode.');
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
      console.log(`NexPlay Discord Bot connected live as ${discordClient.user.tag}`);
      discordClient.user.setActivity('NexPlay on Base (/play)', { type: 0 });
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
        const isModal = typeof interaction.isModalSubmit === 'function' ? interaction.isModalSubmit() : false;

        if (!isChat && !isBtn && !isSelect && !isModal) return;

        const cid = interaction.customId || '';

        // Handle direct popup modal triggers before deferring
        if (isBtn && (cid === 'btn_create_tournament' || cid === 'act:tourn:create')) {
          if (typeof interaction.showModal === 'function') {
            await interaction.showModal(createHostTournamentModal()).catch(() => {});
            return;
          }
        }

        const isInPlaceComponent = isBtn || isSelect;
        const isEphemeralComponent = ['btn_arcade_stats', 'btn_arcade_tournaments'].includes(cid);

        // Auto-determine ephemeral visibility (Private to user)
        const PUBLIC_COMMANDS = ['live', 'challenge', 'play', 'daily'];
        let isEphemeral = true;
        if (isChat) {
          isEphemeral = !PUBLIC_COMMANDS.includes(interaction.commandName);
        } else if (isModal) {
          isEphemeral = false; // Tournament creations and public submissions are public
        }

        // Defer reply or update immediately so Discord Gateway never times out
        if (!interaction.deferred && !interaction.replied) {
          if (isInPlaceComponent && !isEphemeralComponent) {
            await interaction.deferUpdate().catch(() => {});
          } else {
            await interaction.deferReply({ ephemeral: isEphemeralComponent || isEphemeral }).catch(() => {});
          }
        }

        let simulatedType = isChat ? 2 : (isModal ? 5 : 3);
        let modalComponents = [];
        if (isModal) {
          modalComponents = interaction.components?.map((c) => ({
            type: 1,
            components: c.components?.map((comp) => ({
              type: 4,
              custom_id: comp.customId,
              value: comp.value,
            })) || [],
          })) || [];
        }

        const simulatedRawInteraction = {
          type: simulatedType,
          data: {
            name: interaction.commandName,
            custom_id: interaction.customId,
            options: interaction.options?.data || [],
            values: isSelect ? interaction.values : [],
            components: modalComponents,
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
          const replyData = { ...result.data };
          delete replyData.flags;

          if (result.data.flags === 64 && isInPlaceComponent && !isEphemeralComponent) {
            // Send ephemeral notice without wiping public message
            await interaction.followUp({ ...replyData, ephemeral: true }).catch(() => {});
          } else {
            await interaction.editReply(replyData).catch(async (editErr) => {
              console.warn('[interaction.editReply fallback]:', editErr.message);
              if (!interaction.replied) {
                await interaction.followUp(replyData).catch(() => {});
              }
            });
          }
        }
      } catch (err) {
        console.error('[Discord Gateway Interaction Error]:', err);
        try {
          if (interaction.deferred) {
            await interaction.followUp({
              content: 'An error occurred processing your NexPlay request.',
              ephemeral: true,
            }).catch(() => {});
          }
        } catch (_) {}
      }
    });

    discordClient.login(DISCORD_BOT_TOKEN).catch((err) => {
      console.warn('Discord Bot login failed (check token / intents):', err.message);
    });
  } catch (err) {
    console.warn('discord.js not loaded or Gateway skipped:', err.message);
  }
}

module.exports = {
  SLASH_COMMANDS,
  handleDiscordInteraction,
  initDiscordBot,
};
