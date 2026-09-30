/**
 * Algo Leagues-Inspired High-Aesthetic Discord Gaming Layout for NexPlay on Base
 */

const DEFAULT_COLOR_CYAN = 0x00E5FF;
const DEFAULT_COLOR_GOLD = 0xFACC15;
const DEFAULT_COLOR_CRIMSON = 0xEF4444;
const DEFAULT_COLOR_PURPLE = 0xA855F7;
const DEFAULT_COLOR_DARK = 0x2B2D31;
const NEXPLAY_LOGO = 'https://www.nexplaygame.xyz/NEXPLAY_logo.jpg';

const DISCORD_CLIENT_ID = process.env.DISCORD_CLIENT_ID || '1551541622599196753';

/**
 * Helper to generate visual ASCII/Unicode progress bar
 */
function createProgressBar(current, max, size = 10) {
  if (!max || max <= 0) return '░'.repeat(size);
  const ratio = Math.min(Math.max(current / max, 0), 1);
  const filled = Math.round(ratio * size);
  const empty = Math.max(0, size - filled);
  return '█'.repeat(filled) + '░'.repeat(empty);
}

/**
 * Helper to get tier badge emoji and title based on Elo rating
 */
function getRatingTierBadge(rating = 1200) {
  const num = Number(rating) || 1200;
  if (num >= 1800) return '👑 Grandmaster';
  if (num >= 1500) return '🟣 Master';
  if (num >= 1300) return '🔵 Challenger';
  if (num >= 1100) return '🟢 Warrior';
  return '⚪ Novice';
}

/**
 * Helper to format clean monospaced table with mobile-safe bounds
 */
function formatMonospaceTable(headers, rows) {
  if (!Array.isArray(headers) || !Array.isArray(rows) || rows.length === 0) return '';
  // Mobile protection: ensure cell strings are defensively truncated
  const cleanRows = rows.map((r) =>
    r.map((c, i) => {
      const s = String(c || '');
      if (headers[i] && headers[i].toLowerCase().includes('player') && s.length > 11) {
        return s.slice(0, 10) + '…';
      }
      return s;
    })
  );

  const colWidths = headers.map((h, i) => {
    return Math.max(h.length, ...cleanRows.map((r) => String(r[i] || '').length));
  });

  const headerLine = headers.map((h, i) => h.padEnd(colWidths[i])).join('  ');
  const dividerLine = colWidths.map((w) => '-'.repeat(w)).join('  ');
  const rowLines = cleanRows.map((r) => r.map((c, i) => String(c || '').padEnd(colWidths[i])).join('  '));

  return '```\n' + [headerLine, dividerLine, ...rowLines].join('\n') + '\n```';
}

/**
 * 1. /balance — Algo Leagues Style Asset Balances
 */
function createBalanceEmbed({
  username = 'gladiator',
  walletAddress = null,
  isLinked = false,
  usdcBalance = '0.00',
  ethBalance = '0.000',
  pointsBalance = '100',
  appUrl = 'https://www.nexplaygame.xyz',
}) {
  const tableContent = [
    '```',
    'Asset              Balance',
    '--------------------------',
    `USDC               : ${usdcBalance}`,
    `ETH (Base)         : ${ethBalance}`,
    `NexPlay Points     : ${pointsBalance} XP`,
    '```',
  ].join('\n');

  const subtitle = isLinked && walletAddress
    ? `Registered Base Wallet: \`${walletAddress.slice(0, 6)}...${walletAddress.slice(-4)}\``
    : `You will need to register and confirm a wallet address on Base before using it for NexPlay`;

  return {
    embeds: [
      {
        title: `**${username} bot balances [Base]**`,
        description: `${tableContent}\n${subtitle}`,
        color: DEFAULT_COLOR_DARK,
        footer: {
          text: 'NexPlay GaaS • Powered by Base',
          icon_url: NEXPLAY_LOGO,
        },
      },
    ],
    components: [
      {
        type: 1, // ActionRow 1: Primary Wallet Actions
        components: [
          {
            type: 2,
            style: 2, // Secondary (Grey)
            label: 'Withdraw',
            custom_id: 'btn_withdraw',
            disabled: !isLinked || parseFloat(usdcBalance) <= 0,
          },
          {
            type: 2,
            style: 1, // Primary (Blurple/Blue)
            label: 'Deposit',
            custom_id: 'btn_deposit',
          },
          {
            type: 2,
            style: 5, // Link (MUST be style 5 for URLs)
            label: isLinked ? 'Manage Profile' : 'Register',
            url: `${appUrl}/profile?link=discord`,
          },
        ],
      },
    ],
  };
}

/**
 * 2. /register — Wallet & Profile Link Embed
 */
function createRegisterEmbed({
  username,
  walletAddress = null,
  isLinked = false,
  appUrl = 'https://www.nexplaygame.xyz',
}) {
  const description = isLinked && walletAddress
    ? `Your Discord account is connected to NexPlay!\n\n**Linked Address:** \`${walletAddress}\`\n**Network:** Base Mainnet (Chain ID 8453)\n**Status:** Verified`
    : `**NexPlay Account Required**\n\nTo play games, join tournaments, enter matchmaking, challenge server members, and track your on-chain ELO on Base, you need a linked NexPlay account.\n\nConnect your Web3 wallet or log in with Discord on NexPlay to get started:`;

  return {
    embeds: [
      {
        title: isLinked ? `NexPlay Account Verified • @${username}` : `Connect NexPlay Account • @${username}`,
        description,
        color: isLinked ? DEFAULT_COLOR_CYAN : DEFAULT_COLOR_PURPLE,
        footer: {
          text: 'NexPlay Onchain Arcade • Base L2',
          icon_url: NEXPLAY_LOGO,
        },
      },
    ],
    components: [
      {
        type: 1,
        components: isLinked
          ? [
              {
                type: 2,
                style: 5, // Link (Style 5)
                label: 'Manage Profile',
                url: `${appUrl}/profile`,
              },
              {
                type: 2,
                style: 5,
                label: 'Open NexPlay Web',
                url: appUrl,
              },
              {
                type: 2,
                style: 2, // Secondary (Grey)
                label: 'Check Link Status',
                custom_id: 'btn_check_link_status',
              },
            ]
          : [
              {
                type: 2,
                style: 5,
                label: 'Link NexPlay Account',
                url: `${appUrl}/profile?link=discord`,
              },
              {
                type: 2,
                style: 5,
                label: 'Sign Up',
                url: `${appUrl}/login?signup=true`,
              },
              {
                type: 2,
                style: 2,
                label: 'Check Link Status',
                custom_id: 'btn_check_link_status',
              },
            ],
      },
    ],
  };
}

/**
 * 3. /play — Practice Arena Menu with Direct AI Practice Link Buttons
 */
function createPlayEmbed(appUrl = 'https://www.nexplaygame.xyz') {
  return {
    embeds: [
      {
        title: '**NexPlay Practice Arena • Solo AI Mode**',
        description: 'Sharpen your tactics and master board strategies in solo practice mode against intelligent AI engines:',
        color: DEFAULT_COLOR_CYAN,
        thumbnail: { url: NEXPLAY_LOGO },
        fields: [
          { name: '♟️ Chess AI', value: 'Solo tactical AI with Grandmaster engine.', inline: true },
          { name: '⚪ Checkers AI', value: 'Classic 8x8 jumping, captures & kings.', inline: true },
          { name: '🎲 Ludo AI', value: 'Solo roll-and-race against smart bots.', inline: true },
        ],
        footer: {
          text: 'NexPlay Practice Mode • AI Match Engine',
          icon_url: NEXPLAY_LOGO,
        },
      },
    ],
    components: [
      {
        type: 1, // ActionRow 1: AI Game Link Buttons
        components: [
          {
            type: 2,
            style: 5, // Link
            label: 'Play Chess (AI)',
            url: `${appUrl}/game/chess/play?mode=ai&platform=discord`,
          },
          {
            type: 2,
            style: 5, // Link
            label: 'Play Checkers (AI)',
            url: `${appUrl}/game/checkers/play?mode=ai&platform=discord`,
          },
          {
            type: 2,
            style: 5, // Link
            label: 'Play Ludo (AI)',
            url: `${appUrl}/game/ludo/play?mode=ai&platform=discord`,
          },
        ],
      },
    ],
  };
}

/**
 * 3b. /live — Dedicated Live Ranked Multiplayer Launcher
 */
function createLiveEmbed(appUrl = 'https://www.nexplaygame.xyz') {
  return {
    embeds: [
      {
        title: '**NexPlay Live Arena • Ranked Matchmaking**',
        description: 'Queue up for real-time live multiplayer matches with on-chain Elo ratings & Base XP rewards.\n\nSelect a game below to jump directly into the live matchmaking queue:',
        color: DEFAULT_COLOR_CYAN,
        thumbnail: { url: NEXPLAY_LOGO },
        fields: [
          { name: 'Chess Masters (Ranked)', value: 'Live 1v1 duels with blitz/rapid timers and FEN validation.', inline: true },
          { name: 'Checkers Royale (Ranked)', value: 'Competitive 8x8 jumping, mandatory capture chains.', inline: true },
          { name: 'Ludo Superstars (Live)', value: 'Multiplayer token race with real-time dice rolls.', inline: true },
        ],
        footer: {
          text: 'NexPlay Live Sockets • Server Authoritative • Base Mainnet',
          icon_url: NEXPLAY_LOGO,
        },
      },
    ],
    components: [
      {
        type: 1,
        components: [
          {
            type: 3,
            custom_id: 'select_live_game',
            placeholder: 'Select Live Ranked Game to enter matchmaking...',
            options: [
              {
                label: 'Chess Ranked Matchmaking',
                value: 'live_chess',
                description: 'Enter live queue for 1v1 Ranked Chess match',
              },
              {
                label: 'Checkers Ranked Matchmaking',
                value: 'live_checkers',
                description: 'Enter live queue for 1v1 Ranked Checkers match',
              },
              {
                label: 'Ludo Multiplayer Matchmaking',
                value: 'live_ludo',
                description: 'Enter live queue for Multiplayer Ludo arena',
              },
            ],
          },
        ],
      },
      {
        type: 1,
        components: [
          {
            type: 2,
            style: 5,
            label: 'Open Web Matchmaking',
            url: `${appUrl}/game?platform=discord&mode=live`,
          },
          {
            type: 2,
            style: 2,
            label: 'My Stats',
            custom_id: 'btn_arcade_stats',
          },
          {
            type: 2,
            style: 2,
            label: 'Leaderboards',
            custom_id: 'btn_arcade_leaderboards',
          },
        ],
      },
    ],
  };
}

/**
 * 4. /leaderboards — High-Aesthetic Dual-Mode Leaderboard (Medal List Format)
 */
function createLeaderboardsEmbed({
  guildName = 'Server',
  viewMode = 'SERVER',
  game = 'ALL',
  topGladiators = [],
  appUrl = 'https://www.nexplaygame.xyz',
}) {
  const isGlobal = viewMode === 'GLOBAL';
  const normalizedGame = (game || 'ALL').toUpperCase();

  const title = isGlobal
    ? `**Global Leaderboard**`
    : `**${guildName} Leaderboard**`;

  let formattedContent = '';

  if (topGladiators.length > 0) {
    const medalIcons = ['🥇', '🥈', '🥉'];
    const lines = topGladiators.slice(0, 10).map((g, idx) => {
      const medal = medalIcons[idx] || `**#${idx + 1}**`;
      const rawName = (g.username || 'Gladiator').replace(/^@+/, '');
      const cleanName = rawName.length > 18 ? rawName.slice(0, 17) + '…' : rawName;
      const rating = g.elo || g.rating || 1200;
      const record = `${g.wins || 0}W-${g.losses || 0}L`;
      const xp = g.xp ? `${Number(g.xp).toLocaleString()} XP` : `${(g.wins || 0) * 100} XP`;

      return `${medal} **${cleanName}** — **${rating}** Rating • ${record} • ${xp}`;
    });

    formattedContent = lines.join('\n');
  } else {
    formattedContent = '_No ranked match records found in this category yet._';
  }

  return {
    embeds: [
      {
        title,
        description: `${formattedContent}\n\n*Synced directly with NexPlay Base L2 Arena*`,
        color: isGlobal ? DEFAULT_COLOR_CYAN : DEFAULT_COLOR_GOLD,
        footer: {
          text: isGlobal ? 'Global Base Network Rankings • Page 1/1' : `${guildName} Server Elo • Page 1/1`,
          icon_url: NEXPLAY_LOGO,
        },
      },
    ],
    components: [
      {
        type: 1, // ActionRow 1: 2-Mode Select Menu
        components: [
          {
            type: 3, // String Select Menu
            custom_id: 'select_leaderboard_view',
            placeholder: `Filter Rankings (Current: ${isGlobal ? 'Global' : normalizedGame})...`,
            options: [
              {
                label: 'Global Power Leaderboard',
                value: 'VIEW_GLOBAL',
                description: 'Top gladiators across the entire NexPlay network on Base',
                default: isGlobal,
              },
              {
                label: 'Server Power Leaderboard (All Games)',
                value: 'VIEW_SERVER_ALL',
                description: `Overall power rating ranking for ${guildName.slice(0, 20)}`,
                default: !isGlobal && normalizedGame === 'ALL',
              },
              {
                label: 'Chess Leaderboard [Server]',
                value: 'VIEW_SERVER_CHESS',
                description: `Top rated Chess players in ${guildName.slice(0, 20)}`,
                default: !isGlobal && normalizedGame === 'CHESS',
              },
              {
                label: 'Checkers Leaderboard [Server]',
                value: 'VIEW_SERVER_CHECKERS',
                description: `Top rated Checkers players in ${guildName.slice(0, 20)}`,
                default: !isGlobal && normalizedGame === 'CHECKERS',
              },
              {
                label: 'Ludo Leaderboard [Server]',
                value: 'VIEW_SERVER_LUDO',
                description: `Top rated Ludo champions in ${guildName.slice(0, 20)}`,
                default: !isGlobal && normalizedGame === 'LUDO',
              },
            ],
          },
        ],
      },
      {
        type: 1, // ActionRow 2: Quick Action Buttons
        components: [
          {
            type: 2,
            style: 5,
            label: 'Web Leaderboard',
            url: `${appUrl}/leaderboard?platform=discord`,
          },
          {
            type: 2,
            style: 2,
            label: 'My Stats',
            custom_id: 'btn_arcade_stats',
          },
        ],
      },
    ],
  };
}

/**
 * 5. /stats — Clean Horizontal Profile Card
 */
function createStatsEmbed({ user = {}, serverRatings = [], guildName = 'Server', appUrl = 'https://www.nexplaygame.xyz' }) {
  const p = user.profile || {};
  const username = user.username || 'Gladiator';

  // Local Server Ratings
  const chessRating = serverRatings.find((r) => r.gameType === 'CHESS')?.serverElo || 1200;
  const checkersRating = serverRatings.find((r) => r.gameType === 'CHECKERS')?.serverElo || 1200;
  const ludoRating = serverRatings.find((r) => r.gameType === 'LUDO')?.serverElo || 1200;
  const serverWins = serverRatings.reduce((acc, r) => acc + (r.wins || 0), 0);
  const serverLosses = serverRatings.reduce((acc, r) => acc + (r.losses || 0), 0);

  const globalWins = p.wins || 0;
  const globalLosses = p.losses || 0;
  const totalGames = globalWins + globalLosses;
  const winRate = totalGames > 0 ? Math.round((globalWins / totalGames) * 100) : 0;
  const currentXp = p.xp || user.xp || 0;
  const level = user.level || p.level || 1;
  const nextLevelXp = level * 250;
  const progressBar = createProgressBar(currentXp % 250, 250, 10);
  const streak = p.currentStreak || user.streak || 0;

  const fields = [
    {
      name: '⚔️ Arena Ratings',
      value: `♟️ Chess: **${chessRating}**  •  ⚪ Checkers: **${checkersRating}**  •  🎲 Ludo: **${ludoRating}**`,
      inline: false,
    },
    {
      name: '🏆 Combat Record',
      value: `**${serverWins}W / ${serverLosses}L** (${guildName.slice(0, 12)}) • **${winRate}%** Win Rate (${totalGames} matches)`,
      inline: false,
    },
    {
      name: `📈 Level ${level} Progression`,
      value: `\`[${progressBar}]\` **${currentXp} XP** (Next: ${nextLevelXp} XP) • 🔥 **${streak} Day Streak**`,
      inline: false,
    },
    {
      name: '🔗 Base Wallet',
      value: user.wallet ? `\`${user.wallet.slice(0, 6)}...${user.wallet.slice(-4)}\` • Base Mainnet` : '_Not linked yet (type /register)_',
      inline: false,
    },
  ];

  return {
    embeds: [
      {
        title: `👑 **My Profile • @${username}**`,
        description: `Verified onchain combat record and server-isolated ratings for **${guildName}**.`,
        color: DEFAULT_COLOR_CYAN,
        thumbnail: { url: user.avatarUrl || NEXPLAY_LOGO },
        fields,
        footer: {
          text: 'NexPlay Server-Isolated Elo • Global Base Rollup',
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
            style: 3, // Success / Green
            label: 'Claim Daily (+50 XP)',
            custom_id: 'btn_daily_checkin',
          },
          {
            type: 2,
            style: 5,
            label: 'Manage Profile',
            url: `${appUrl}/profile?platform=discord`,
          },
        ],
      },
    ],
  };
}

/**
 * 6. /tournaments — Clean Tournaments Overview with Native Dropdown Wizard
 */
function createTournamentsListEmbed({ tournaments = [], canHost = false, appUrl = 'https://www.nexplaygame.xyz' }) {
  let tableString;
  if (tournaments.length > 0) {
    const headers = ['ID', 'Scope', 'Tournament', 'Game', 'Prize', 'Slots'];
    const rows = tournaments.slice(0, 5).map((t) => {
      const scopeLabel = t.discordServerId ? 'Server' : 'Global';
      return [
        (t.id || '').slice(-6),
        scopeLabel,
        (t.name || t.title || 'Tournament').slice(0, 14),
        t.gameType || 'CHESS',
        t.prizePool || 'Free',
        `${t.participants?.length || 1}/${t.maxPlayers || 16}`,
      ];
    });
    tableString = formatMonospaceTable(headers, rows);
  } else {
    tableString = '```\nNo active tournaments currently open. Host one below!\n```';
  }

  const selectOptions = [
    {
      label: 'Refresh Active Brackets',
      value: 'list_active',
      description: 'Browse ongoing brackets and open registrations across Discord & Web',
    },
  ];

  if (canHost) {
    selectOptions.push(
      {
        label: 'Host 8-Player Chess Cup',
        value: 'quick_create_chess',
        description: 'Create a casual 8-player community Chess bracket',
      },
      {
        label: 'Host 8-Player Checkers Cup',
        value: 'quick_create_checkers',
        description: 'Create a casual 8-player community Checkers bracket',
      },
      {
        label: 'Host 8-Player Ludo Cup',
        value: 'quick_create_ludo',
        description: 'Create a casual 8-player community Ludo bracket',
      },
      {
        label: 'Host 16-Player Grand Tournament',
        value: 'quick_create_grand_16',
        description: 'Create a 16-player single-elimination Championship bracket',
      }
    );
  }

  return {
    embeds: [
      {
        title: `**NexPlay Community Tournaments [Base]**`,
        description: `${tableString}\nSelect an option below to view brackets${canHost ? ' or host a community cup' : ''}:`,
        color: DEFAULT_COLOR_GOLD,
        footer: {
          text: 'Single elimination brackets • Automated Base escrow payout',
          icon_url: NEXPLAY_LOGO,
        },
      },
    ],
    components: [
      {
        type: 1, // ActionRow 1: Tournament Select Menu
        components: [
          {
            type: 3, // String Select Menu
            custom_id: 'select_tournament_action',
            placeholder: canHost ? 'Select Tournament Action or Quick Host...' : 'Select Tournament Action...',
            options: selectOptions,
          },
        ],
      },
      {
        type: 1, // ActionRow 2: Action Buttons
        components: [
          {
            type: 2,
            style: 5,
            label: 'Web Tournament Hub',
            url: `${appUrl}/tournaments?platform=discord`,
          },
          {
            type: 2,
            style: 2,
            label: 'My Stats',
            custom_id: 'btn_arcade_stats',
          },
        ],
      },
    ],
  };
}

/**
 * 7. /help — Complete Command Directory
 */
function createHelpEmbed() {
  const helpTable = [
    '```',
    'Command             Description',
    '-------------------------------------------------------',
    '/play               Launch NexPlay Arcade with 1-click buttons',
    '/balance            View, deposit, or withdraw your Base assets',
    '/register           View or register your Web3 wallet',
    '/challenge          Duel a server member to an instant 1v1 match',
    '/tournaments        View active tournaments and brackets',
    '/host-tournaments   Host a community tournament (Admin/Host)',
    '/leaderboards       View server and global ELO rankings table',
    '/stats              Check your combat stats, level, and win rate',
    '/deposit            Get your Base deposit address',
    '/withdraw           Withdraw funds to your connected wallet',
    '/about              Learn about NexPlay gaming on Base',
    '```',
  ].join('\n');

  return {
    embeds: [
      {
        title: '**NexPlay Discord Bot Help & Commands**',
        description: helpTable,
        color: DEFAULT_COLOR_CYAN,
        footer: {
          text: 'NexPlay Onchain Gaming Arcade • Base Mainnet',
          icon_url: NEXPLAY_LOGO,
        },
      },
    ],
  };
}

/**
 * 8. /about — About NexPlay
 */
function createAboutEmbed(appUrl = 'https://www.nexplaygame.xyz') {
  return {
    embeds: [
      {
        title: '**About NexPlay on Base**',
        description: 'NexPlay is the premier onchain gaming arcade built on Base. Play real-time multiplayer Chess, Checkers, and Ludo directly inside Discord with cryptographic escrow, prize pools, and server rankings.',
        color: DEFAULT_COLOR_CYAN,
        fields: [
          { name: 'Network', value: 'Base Mainnet (L2)', inline: true },
          { name: 'Security', value: 'Smart Contract Escrow', inline: true },
          { name: 'Speed', value: 'Sub-second real-time moves', inline: true },
        ],
        footer: {
          text: 'Play now at nexplaygame.xyz',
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
            label: 'Visit Website',
            url: appUrl,
          },
          {
            type: 2,
            style: 5,
            label: 'NexPlay Twitter',
            url: 'https://x.com/nexplaygg',
          },
        ],
      },
    ],
  };
}

/**
 * 9. /daily — Daily Login Streak & XP Reward Embed
 */
function createDailyCheckInEmbed({
  username = 'gladiator',
  success = true,
  message = null,
  rewardXp = 50,
  currentStreak = 1,
  longestStreak = 1,
  nextCheckInHours = 20,
  appUrl = 'https://www.nexplaygame.xyz',
}) {
  const title = success
    ? `🎉 **Daily Check-In Claimed! (+${rewardXp} XP) • @${username}**`
    : `⏳ **Daily Check-In On Cooldown • @${username}**`;

  const description = success
    ? `You claimed today's login reward and maintained your streak! Keep checking in every 24 hours to earn multiplier bonuses and rank up.`
    : `You have already claimed your daily reward today. Return tomorrow to maintain your active streak!`;

  const fields = [
    {
      name: '🔥 Current Streak',
      value: `**${currentStreak} Days**`,
      inline: true,
    },
    {
      name: '⭐ Best Streak',
      value: `**${longestStreak} Days**`,
      inline: true,
    },
    {
      name: '🎁 Reward XP',
      value: `**+${rewardXp} XP**`,
      inline: true,
    },
    {
      name: '⏳ Next Check-In Window',
      value: success ? `Unlocks in **~${nextCheckInHours} hours**` : `Available in **${nextCheckInHours} hours**`,
      inline: false,
    },
  ];

  return {
    embeds: [
      {
        title,
        description,
        color: success ? DEFAULT_COLOR_CYAN : DEFAULT_COLOR_DARK,
        fields,
        footer: {
          text: `Daily Streaks • Resets every 24h • NexPlay on Base`,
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
            style: 2,
            label: 'My Stats',
            custom_id: 'btn_arcade_stats',
          },
          {
            type: 2,
            style: 5,
            label: 'Play Arcade',
            url: `${appUrl}/game?platform=discord`,
          },
        ],
      },
    ],
  };
}

/**
 * 10. /challenge — Interactive 1v1 Duel Invitation Embed
 */
function createChallengeEmbed({
  challengerUsername = 'Challenger',
  opponentDiscordId,
  game = 'CHESS',
  timeControl = 'RAPID (10m)',
  battleId,
}) {
  const normGame = (game || 'CHESS').toUpperCase();
  const fields = [
    {
      name: '🔴 Challenger',
      value: `**@${challengerUsername}**`,
      inline: true,
    },
    {
      name: '⚔️ Versus ⚔️',
      value: `**1v1 DUEL**`,
      inline: true,
    },
    {
      name: '🔵 Opponent',
      value: `<@${opponentDiscordId}>`,
      inline: true,
    },
    {
      name: '🎮 Arena Game',
      value: `**${normGame}**`,
      inline: true,
    },
    {
      name: '⏱️ Time Control',
      value: `\`${timeControl}\``,
      inline: true,
    },
    {
      name: '⏳ Duel Status',
      value: `🟡 **PENDING (5m expiry)**`,
      inline: true,
    },
  ];

  return {
    content: `<@${opponentDiscordId}>, you have been challenged to a **${normGame}** duel by **@${challengerUsername}**!`,
    embeds: [
      {
        title: `⚔️ **1v1 Arena Challenge • [${normGame}]**`,
        description: `Step onto the field of battle! Accept the duel below to generate your private, server-authoritative arena match room.`,
        color: DEFAULT_COLOR_CRIMSON,
        fields,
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
            style: 3, // Success (Green)
            label: 'Accept Duel',
            custom_id: `btn_accept_challenge:${battleId}`,
          },
          {
            type: 2,
            style: 4, // Danger (Red)
            label: 'Decline',
            custom_id: `btn_decline_challenge:${battleId}`,
          },
          {
            type: 2,
            style: 2, // Secondary (Grey)
            label: 'Cancel Challenge',
            custom_id: `btn_cancel_challenge:${battleId}`,
          },
        ],
      },
    ],
  };
}

/**
 * 11. Challenge Accepted — Match Ready Embed
 */
function createChallengeAcceptedEmbed({
  challengerUsername,
  opponentUsername,
  game = 'CHESS',
  roomId,
  timeControl = 'RAPID (10m)',
  appUrl = 'https://www.nexplaygame.xyz',
}) {
  const normGame = (game || 'CHESS').toUpperCase();
  const p1Side = normGame === 'LUDO' ? 'BLUE' : normGame === 'CHECKERS' ? 'LIGHT' : 'WHITE';
  const p2Side = normGame === 'LUDO' ? 'RED' : normGame === 'CHECKERS' ? 'DARK' : 'BLACK';

  const fields = [
    {
      name: `🔴 Player 1 (${p1Side})`,
      value: `**@${challengerUsername}**`,
      inline: true,
    },
    {
      name: '⚔️ MATCH READY ⚔️',
      value: `**Room #${roomId.slice(-6)}**`,
      inline: true,
    },
    {
      name: `🔵 Player 2 (${p2Side})`,
      value: `**@${opponentUsername}**`,
      inline: true,
    },
    {
      name: '🎮 Arena Game',
      value: `**${normGame}**`,
      inline: true,
    },
    {
      name: '⏱️ Time Control',
      value: `\`${timeControl}\``,
      inline: true,
    },
    {
      name: '⚡ Status',
      value: `🟢 **LIVE & RUNNING**`,
      inline: true,
    },
  ];

  return {
    content: `**⚔️ Challenge Accepted!** Both gladiators report to the live arena:`,
    embeds: [
      {
        title: `🔥 **Duel Commencing • [${normGame}]**`,
        description: `Both gladiators have checked in. Click below to launch the live arena board and make your moves in real time!`,
        color: DEFAULT_COLOR_CYAN,
        fields,
        footer: {
          text: 'NexPlay Live Sockets • Server Authoritative',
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
            label: `Enter Live Arena (#${roomId.slice(-6)})`,
            url: `${appUrl}/game/${game.toLowerCase()}/play?room=${roomId}&platform=discord`,
          },
        ],
      },
    ],
  };
}

/**
 * 12. Challenge Declined Embed
 */
function createChallengeDeclinedEmbed({ challengerUsername, opponentUsername, game = 'CHESS' }) {
  return {
    content: `Match cancelled.`,
    embeds: [
      {
        title: `**Challenge Declined**`,
        description: `**@${opponentUsername}** declined the **${game.toUpperCase()}** challenge from **@${challengerUsername}**.\n\nType \`/challenge\` to issue another duel!`,
        color: DEFAULT_COLOR_DARK,
        footer: {
          text: 'NexPlay Arena • Base L2',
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
            style: 4,
            label: `Declined by @${opponentUsername}`,
            custom_id: 'btn_disabled_declined',
            disabled: true,
          },
        ],
      },
    ],
  };
}

/**
 * 12b. Challenge Expired Embed
 */
function createChallengeExpiredEmbed({ challengerUsername = 'Challenger', opponentDiscordId, game = 'CHESS' }) {
  return {
    content: `Match invitation expired.`,
    embeds: [
      {
        title: `**Challenge Expired**`,
        description: `The **${game.toUpperCase()}** challenge from **@${challengerUsername}** ${opponentDiscordId ? `to <@${opponentDiscordId}> ` : ''}has expired.\n\nType \`/challenge\` to issue a new duel!`,
        color: DEFAULT_COLOR_DARK,
        footer: {
          text: 'NexPlay Arena • Base L2',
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
            style: 2,
            label: 'Challenge Expired',
            custom_id: 'btn_disabled_expired',
            disabled: true,
          },
        ],
      },
    ],
  };
}

/**
 * 13. Match Result Channel Broadcast Embed
 */
function createMatchResultEmbed({
  winnerUsername = 'Winner',
  loserUsername = 'Opponent',
  game = 'CHESS',
  reason = 'CHECKMATE',
  winnerEloDelta = '+16',
  loserEloDelta = '-16',
  winnerXp = 100,
  duration = '5m 12s',
  appUrl = 'https://www.nexplaygame.xyz',
}) {
  const table = [
    '```',
    `Winner           : @${winnerUsername} (${winnerEloDelta} Elo, +${winnerXp} XP)`,
    `Defeated         : @${loserUsername} (${loserEloDelta} Elo)`,
    `End Reason       : ${reason}`,
    `Duration         : ${duration}`,
    '```',
  ].join('\n');

  return {
    embeds: [
      {
        title: `**Match Concluded • [${game.toUpperCase()}]**`,
        description: `${table}\nPlay your next match or climb the server rankings!`,
        color: DEFAULT_COLOR_GOLD,
        footer: {
          text: 'NexPlay Server Rankings • Verified Outcome',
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
            label: 'Play Again',
            url: `${appUrl}/game/${game.toLowerCase()}/play?mode=live&platform=discord`,
          },
        ],
      },
    ],
  };
}

/**
 * 14. /setup — Server Configuration Confirmation Embed
 */
function createSetupEmbed({
  guildName = 'Discord Server',
  gameChannelId = null,
  announcementChannelId = null,
  hostRoleId = null,
  gladiatorRoleId = null,
  centurionRoleId = null,
  accentColor = 0x00E5FF,
}) {
  const settingsTable = [
    '```',
    `Server Name           : ${guildName}`,
    `Game Arena Channel    : ${gameChannelId ? `<#${gameChannelId}>` : 'All Channels (Default)'}`,
    `Results Channel       : ${announcementChannelId ? `<#${announcementChannelId}>` : 'Same Channel (Default)'}`,
    `Tournament Host       : ${hostRoleId ? `<@&${hostRoleId}>` : 'Administrators Only'}`,
    `Gladiator Role (1w)   : ${gladiatorRoleId ? `<@&${gladiatorRoleId}>` : 'None (Optional)'}`,
    `Centurion Role(10w)   : ${centurionRoleId ? `<@&${centurionRoleId}>` : 'None (Optional)'}`,
    `Server Isolation      : Active (1200 Base Elo)`,
    '```',
  ].join('\n');

  return {
    embeds: [
      {
        title: `**NexPlay Server Configuration Saved**`,
        description: `${settingsTable}\nNexPlay is configured for **${guildName}**! Members can now type \`/play\` to enter the arena.`,
        color: accentColor || DEFAULT_COLOR_CYAN,
        footer: {
          text: 'NexPlay Server Setup • Base L2',
          icon_url: NEXPLAY_LOGO,
        },
      },
    ],
  };
}

/**
 * 15. Tournament Registration & Detail Embed
 */
function createTournamentDetailEmbed({
  tournament,
  participants = [],
  appUrl = 'https://www.nexplaygame.xyz',
}) {
  const max = tournament.maxPlayers || 16;
  const count = participants.length || tournament.currentPlayers || 0;
  const isFull = count >= max;
  const game = (tournament.gameType || 'CHESS').toUpperCase();

  const playerList = participants.length > 0
    ? participants.map((p, i) => `#${i + 1} @${(p.username || p.userId || 'Gladiator').slice(0, 15)}`).join(', ')
    : '_No gladiators registered yet. Be the first to join!_';

  const fields = [
    {
      name: '🎮 Arena Game',
      value: `**${game}**`,
      inline: true,
    },
    {
      name: '👥 Slots / Capacity',
      value: `**${count} / ${max}** Players`,
      inline: true,
    },
    {
      name: '💰 Prize Pool',
      value: `**${tournament.prizePool || 'XP & Roles'}**`,
      inline: true,
    },
    {
      name: '🏆 Bracket Format',
      value: `\`${tournament.format || `${max}-Player Single Elimination`}\``,
      inline: true,
    },
    {
      name: '⚡ Status',
      value: isFull ? '🔴 **FULL (Live / In Progress)**' : '🟢 **REGISTRATION OPEN**',
      inline: true,
    },
    {
      name: '🛡️ Entry Scope',
      value: tournament.discordServerId ? 'Server Community' : 'Global Arena',
      inline: true,
    },
    {
      name: `👥 Registered Gladiators (${count}/${max})`,
      value: playerList.length > 900 ? playerList.slice(0, 890) + '...' : playerList,
      inline: false,
    },
  ];

  return {
    embeds: [
      {
        title: `🏆 **${tournament.name || tournament.title}**`,
        description: `Official competitive single-elimination tournament on NexPlay on Base.`,
        color: DEFAULT_COLOR_GOLD,
        thumbnail: { url: NEXPLAY_LOGO },
        fields,
        footer: {
          text: `Tournament ID: ${tournament.id?.slice(-8)} • NexPlay on Base`,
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
            style: isFull ? 2 : 3, // Green if open, Grey if full
            label: isFull ? 'Bracket Full' : 'Join Tournament',
            custom_id: `btn_join_tournament:${tournament.id}`,
            disabled: isFull,
          },
          {
            type: 2,
            style: 2,
            label: 'View Bracket',
            custom_id: `btn_view_bracket:${tournament.id}`,
          },
          {
            type: 2,
            style: 5,
            label: 'Web Arena',
            url: `${appUrl}/tournaments/${tournament.id}?platform=discord`,
          },
        ],
      },
    ],
  };
}

/**
 * 16. Tournament Bracket Monospace View
 */
function createBracketEmbed({ tournament, matches = [] }) {
  let bracketString = '';
  if (matches.length === 0) {
    bracketString = '```\nBracket will generate once all gladiator slots are filled!\n```';
  } else {
    const rounds = [...new Set(matches.map((m) => m.round))].sort((a, b) => a - b);
    const roundSections = rounds.map((r) => {
      const roundMatches = matches.filter((m) => m.round === r);
      const matchLines = roundMatches.map((m) => {
        const p1 = m.playerOne?.username || 'TBD';
        const p2 = m.playerTwo?.username || 'TBD';
        const w = m.winner ? `(Winner: @${m.winner.username || 'Winner'})` : `[${m.status}]`;
        return `Match ${m.matchNumber}: @${p1} vs @${p2} ${w}`;
      });
      return `--- Round ${r} ---\n${matchLines.join('\n')}`;
    });
    bracketString = '```\n' + roundSections.join('\n\n') + '\n```';
  }

  return {
    embeds: [
      {
        title: `**Tournament Bracket • ${tournament.name || tournament.title}**`,
        description: bracketString,
        color: DEFAULT_COLOR_CYAN,
        footer: {
          text: 'NexPlay Single Elimination Brackets • Base L2',
          icon_url: NEXPLAY_LOGO,
        },
      },
    ],
  };
}

module.exports = {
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
};
