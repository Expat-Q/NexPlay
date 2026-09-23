/**
 * Algo Leagues-Inspired High-Aesthetic Discord Gaming Layout for NexPlay on Base
 */

const DEFAULT_COLOR_CYAN = 0x00E5FF;
const DEFAULT_COLOR_GOLD = 0xFACC15;
const DEFAULT_COLOR_CRIMSON = 0xEF4444;
const DEFAULT_COLOR_PURPLE = 0xA855F7;
const DEFAULT_COLOR_DARK = 0x2B2D31;
const NEXPLAY_LOGO = 'https://www.nexplaygame.xyz/icons/icon-192x192.png';

const DISCORD_CLIENT_ID = process.env.DISCORD_CLIENT_ID || '1551541622599196753';

/**
 * Helper to format clean monospaced table
 */
function formatMonospaceTable(headers, rows) {
  const colWidths = headers.map((h, i) => {
    return Math.max(h.length, ...rows.map((r) => String(r[i] || '').length));
  });

  const headerLine = headers.map((h, i) => h.padEnd(colWidths[i])).join('   ');
  const dividerLine = colWidths.map((w) => '-'.repeat(w)).join('   ');
  const rowLines = rows.map((r) => r.map((c, i) => String(c || '').padEnd(colWidths[i])).join('   '));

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
    ? `Registered Base Wallet: \`${walletAddress.slice(0, 6)}...${walletAddress.slice(-4)}\` ✅`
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
            label: 'Withdraw 📦',
            custom_id: 'btn_withdraw',
            disabled: !isLinked || parseFloat(usdcBalance) <= 0,
          },
          {
            type: 2,
            style: 1, // Primary (Blurple/Blue)
            label: 'Deposit 💳',
            custom_id: 'btn_deposit',
          },
          {
            type: 2,
            style: 5, // Link (MUST be style 5 for URLs)
            label: isLinked ? 'Manage Profile ↗' : 'Register 🔗',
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
    ? `Your Discord account is connected to NexPlay!\n\n**Linked Address:** \`${walletAddress}\`\n**Network:** Base Mainnet (Chain ID 8453)\n**Status:** Verified ✅`
    : `Connect your Web3 wallet or create a NexPlay account to unlock onchain tournaments, wagers, daily check-in rewards, and ELO tracking.\n\nClick **Register with NexPlay** below to link in 1-click!`;

  return {
    embeds: [
      {
        title: `🛡️ NexPlay Account Registration • @${username}`,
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
        components: [
          {
            type: 2,
            style: 5,
            label: isLinked ? 'Manage Profile & Assets ↗' : 'Register with NexPlay 🔗',
            url: `${appUrl}/profile?link=discord`,
          },
        ],
      },
    ],
  };
}

/**
 * 3. /play — High-Aesthetic Arcade Hub Menu with Interactive Select Menu
 */
function createPlayEmbed(appUrl = 'https://www.nexplaygame.xyz') {
  return {
    embeds: [
      {
        title: '🎮 **NexPlay Arcade Hub • Base Arena**',
        description: 'Choose an arena game below to launch practice/AI matches or select a community action:',
        color: DEFAULT_COLOR_CYAN,
        thumbnail: { url: NEXPLAY_LOGO },
        fields: [
          { name: '♟️ Chess Masters', value: 'Practice tactical AI with Grandmaster engine.', inline: true },
          { name: '🔴 Checkers Royale', value: 'Classic 8x8 jumping, captures & kings.', inline: true },
          { name: '🎲 Ludo Superstars', value: '2-4 Player roll-and-race token battle.', inline: true },
        ],
        footer: {
          text: 'NexPlay GaaS • Play inside Discord Text & Voice Channels',
          icon_url: NEXPLAY_LOGO,
        },
      },
    ],
    components: [
      {
        type: 1, // ActionRow 1: Dropdown Select Menu
        components: [
          {
            type: 3, // String Select Menu
            custom_id: 'select_play_game',
            placeholder: '🎮 Select an Arena Game to launch...',
            options: [
              {
                label: 'Chess Arena (Practice & AI)',
                value: 'chess',
                description: 'Solo practice & tactical AI match with FEN validation',
                emoji: { name: '♟️' },
              },
              {
                label: 'Checkers Royale (Practice & AI)',
                value: 'checkers',
                description: 'Classic 8x8 jumping, captures & king crowning',
                emoji: { name: '🔴' },
              },
              {
                label: 'Ludo Superstars (Practice & AI)',
                value: 'ludo',
                description: '2-4 Player roll-and-race token battle against bot',
                emoji: { name: '🎲' },
              },
            ],
          },
        ],
      },
      {
        type: 1, // ActionRow 2: Neat Action Buttons
        components: [
          {
            type: 2,
            style: 3, // Success / Green
            label: '🎁 Claim Daily (+50 XP)',
            custom_id: 'btn_daily_checkin',
          },
          {
            type: 2,
            style: 2, // Secondary / Grey
            label: '📊 My Stats',
            custom_id: 'btn_arcade_stats',
          },
          {
            type: 2,
            style: 2, // Secondary / Grey
            label: '🥇 Leaderboards',
            custom_id: 'btn_arcade_leaderboards',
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
        title: '⚡ **NexPlay Live Arena • Ranked Matchmaking**',
        description: 'Queue up for real-time live multiplayer matches with on-chain Elo ratings & Base XP rewards.\n\nSelect a game below to jump directly into the live matchmaking queue:',
        color: DEFAULT_COLOR_CYAN,
        thumbnail: { url: NEXPLAY_LOGO },
        fields: [
          { name: '♟️ Chess Masters (Ranked)', value: 'Live 1v1 duels with blitz/rapid timers and FEN validation.', inline: true },
          { name: '🔴 Checkers Royale (Ranked)', value: 'Competitive 8x8 jumping, mandatory capture chains.', inline: true },
          { name: '🎲 Ludo Superstars (Live)', value: 'Multiplayer token race with real-time dice rolls.', inline: true },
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
            placeholder: '⚡ Select Live Ranked Game to enter matchmaking...',
            options: [
              {
                label: '♟️ Chess Ranked Matchmaking',
                value: 'live_chess',
                description: 'Enter live queue for 1v1 Ranked Chess match',
                emoji: { name: '♟️' },
              },
              {
                label: '🔴 Checkers Ranked Matchmaking',
                value: 'live_checkers',
                description: 'Enter live queue for 1v1 Ranked Checkers match',
                emoji: { name: '🔴' },
              },
              {
                label: '🎲 Ludo Multiplayer Matchmaking',
                value: 'live_ludo',
                description: 'Enter live queue for Multiplayer Ludo arena',
                emoji: { name: '🎲' },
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
            label: '🌐 Open Web Matchmaking',
            url: `${appUrl}/game?platform=discord&mode=live`,
          },
          {
            type: 2,
            style: 2,
            label: '📊 My Stats',
            custom_id: 'btn_arcade_stats',
          },
          {
            type: 2,
            style: 2,
            label: '🥇 Leaderboards',
            custom_id: 'btn_arcade_leaderboards',
          },
        ],
      },
    ],
  };
}

/**
 * 4. /leaderboards — High-Aesthetic Dual-Mode Leaderboard (Global Website vs Server-Isolated)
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
    ? `🌐 **NexPlay Global Arena Power Leaderboard**`
    : `🏆 **${guildName} Server Power Rankings • [${normalizedGame}]**`;

  let formattedContent = '';

  if (topGladiators.length > 0) {
    const medalIcons = ['🥇', '🥈', '🥉'];

    const topCards = topGladiators.slice(0, 5).map((g, idx) => {
      const medal = medalIcons[idx] || `\`#${idx + 1}\``;
      const cleanUsername = (g.username || 'Gladiator').replace(/^@+/, '');
      const elo = Number(g.elo || 1200).toLocaleString();
      const wins = g.wins || 0;
      const losses = g.losses || 0;
      const totalGames = wins + losses;
      const wr = totalGames > 0 ? Math.round((wins / totalGames) * 100) : 0;
      const lv = g.level || 1;

      return `${medal} **@${cleanUsername}** \`Lv.${lv}\`\n` +
        `   ⚡ **${elo} Elo**  •  🏆 **${wins}W / ${losses}L** (${wr}% WR)${g.xp ? `  •  ✨ **${Number(g.xp).toLocaleString()} XP**` : ''}`;
    });

    formattedContent = topCards.join('\n\n');

    if (topGladiators.length > 5) {
      const moreRows = topGladiators.slice(5, 10).map((g, i) => {
        const rank = i + 6;
        const cleanName = (g.username || 'Gladiator').replace(/^@+/, '').slice(0, 14);
        return `\`#${rank}\` **@${cleanName}** — ${g.elo || 1200} Elo (${g.wins || 0}W/${g.losses || 0}L)`;
      });
      formattedContent += `\n\n**Honorable Gladiators:**\n${moreRows.join('\n')}`;
    }
  } else {
    formattedContent = `\`\`\`fix\nNo ranked match records found in this category yet.\nType /live to queue for your first ranked match!\n\`\`\``;
  }

  return {
    embeds: [
      {
        title,
        description: `${formattedContent}\n\n*Synced directly with NexPlay Base L2 Arena*`,
        color: isGlobal ? DEFAULT_COLOR_CYAN : DEFAULT_COLOR_GOLD,
        thumbnail: { url: NEXPLAY_LOGO },
        footer: {
          text: isGlobal ? 'Global Base Network Rankings • Switch category below' : `${guildName} Server Elo • Switch category below`,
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
            placeholder: `🏅 Filter Rankings (Current: ${isGlobal ? 'Global' : normalizedGame})...`,
            options: [
              {
                label: '🌐 Global Power Leaderboard',
                value: 'VIEW_GLOBAL',
                description: 'Top gladiators across the entire NexPlay network on Base',
                emoji: { name: '🌐' },
                default: isGlobal,
              },
              {
                label: '⚡ Server Power Leaderboard (All Games)',
                value: 'VIEW_SERVER_ALL',
                description: `Overall power rating ranking for ${guildName.slice(0, 20)}`,
                emoji: { name: '👑' },
                default: !isGlobal && normalizedGame === 'ALL',
              },
              {
                label: '♟️ Chess Leaderboard [Server]',
                value: 'VIEW_SERVER_CHESS',
                description: `Top rated Chess players in ${guildName.slice(0, 20)}`,
                emoji: { name: '♟️' },
                default: !isGlobal && normalizedGame === 'CHESS',
              },
              {
                label: '🔴 Checkers Leaderboard [Server]',
                value: 'VIEW_SERVER_CHECKERS',
                description: `Top rated Checkers players in ${guildName.slice(0, 20)}`,
                emoji: { name: '🔴' },
                default: !isGlobal && normalizedGame === 'CHECKERS',
              },
              {
                label: '🎲 Ludo Leaderboard [Server]',
                value: 'VIEW_SERVER_LUDO',
                description: `Top rated Ludo champions in ${guildName.slice(0, 20)}`,
                emoji: { name: '🎲' },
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
            label: '⚡ Web Leaderboard ↗',
            url: `${appUrl}/leaderboard?platform=discord`,
          },
          {
            type: 2,
            style: 5,
            label: '🎮 Play Ranked Match',
            url: `${appUrl}/game?platform=discord&mode=live`,
          },
          {
            type: 2,
            style: 2,
            label: '📊 My Stats',
            custom_id: 'btn_arcade_stats',
          },
        ],
      },
    ],
  };
}

/**
 * 5. /stats — Clean Dual-Tier Stats Card (Local Server + Global Profile)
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

  const localTable = [
    '```',
    `📍 Server Record [${guildName.slice(0, 18)}]:`,
    `-----------------------------------------`,
    `♟️ Chess Server Elo   : ${chessRating}`,
    `🔴 Checkers Elo       : ${checkersRating}`,
    `🎲 Ludo Elo           : ${ludoRating}`,
    `Server W/L Record     : ${serverWins} Wins / ${serverLosses} Losses`,
    '```',
  ].join('\n');

  const globalWins = p.wins || 0;
  const globalLosses = p.losses || 0;
  const totalGames = globalWins + globalLosses;
  const winRate = totalGames > 0 ? Math.round((globalWins / totalGames) * 100) : 0;

  const globalTable = [
    '```',
    `🌐 Global Profile Rollup:`,
    `-----------------------------------------`,
    `Overall Level         : Level ${user.level || 1} (${p.xp || 0} XP)`,
    `Global Record         : ${globalWins} Wins / ${globalLosses} Losses`,
    `Global Win Rate       : ${winRate}%`,
    `Best Win Streak       : 🔥 ${p.longestStreak || p.currentStreak || 0} Wins`,
    `Base Wallet           : ${user.wallet ? `${user.wallet.slice(0, 6)}...${user.wallet.slice(-4)}` : 'Not Linked'}`,
    '```',
  ].join('\n');

  return {
    embeds: [
      {
        title: `⚔️ **Gladiator Combat Stats • @${username}**`,
        description: `${localTable}\n${globalTable}`,
        color: DEFAULT_COLOR_CYAN,
        thumbnail: { url: user.avatarUrl || NEXPLAY_LOGO },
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
            label: '🎁 Claim Daily (+50 XP)',
            custom_id: 'btn_daily_checkin',
          },
          {
            type: 2,
            style: 5,
            label: 'Manage Profile ↗',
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
function createTournamentsListEmbed({ tournaments = [], appUrl = 'https://www.nexplaygame.xyz' }) {
  let tableString;
  if (tournaments.length > 0) {
    const headers = ['ID', 'Tournament', 'Game', 'Prize', 'Players'];
    const rows = tournaments.slice(0, 5).map((t) => [
      (t.id || '').slice(-6),
      (t.name || t.title || 'Tournament').slice(0, 14),
      t.gameType || 'CHESS',
      t.prizePool || 'Free',
      `${t.participants?.length || 1}/${t.maxPlayers || 16}`,
    ]);
    tableString = formatMonospaceTable(headers, rows);
  } else {
    tableString = '```\nNo active tournaments currently open. Host one below!\n```';
  }

  return {
    embeds: [
      {
        title: `🏆 **NexPlay Community Tournaments [Base]**`,
        description: `${tableString}\nSelect an option below to view brackets or instantly host a community cup:`,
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
            placeholder: '🏆 Select Tournament Action or Quick Host...',
            options: [
              {
                label: '📋 Refresh Active Brackets',
                value: 'list_active',
                description: 'Browse ongoing brackets and open registrations across Discord & Web',
                emoji: { name: '📋' },
              },
              {
                label: '♟️ Host 8-Player Chess Cup',
                value: 'quick_create_chess',
                description: 'Create a casual 8-player community Chess bracket',
                emoji: { name: '♟️' },
              },
              {
                label: '🔴 Host 8-Player Checkers Cup',
                value: 'quick_create_checkers',
                description: 'Create a casual 8-player community Checkers bracket',
                emoji: { name: '🔴' },
              },
              {
                label: '🎲 Host 8-Player Ludo Cup',
                value: 'quick_create_ludo',
                description: 'Create a casual 8-player community Ludo bracket',
                emoji: { name: '🎲' },
              },
              {
                label: '🏆 Host 16-Player Grand Tournament',
                value: 'quick_create_grand_16',
                description: 'Create a 16-player single-elimination Championship bracket',
                emoji: { name: '👑' },
              },
            ],
          },
        ],
      },
      {
        type: 1, // ActionRow 2: Action Buttons
        components: [
          {
            type: 2,
            style: 5,
            label: 'Web Tournament Hub ↗',
            url: `${appUrl}/tournaments?platform=discord`,
          },
          {
            type: 2,
            style: 2,
            label: '📊 My Stats',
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
    '/tournaments        View active tournaments or host a prize bracket',
    '/leaderboards       View server ELO rankings table',
    '/stats              Check your combat stats, level, and win rate',
    '/deposit            Get your Base deposit address',
    '/withdraw           Withdraw funds to your connected wallet',
    '/about              Learn about NexPlay gaming on Base',
    '```',
  ].join('\n');

  return {
    embeds: [
      {
        title: '📖 **NexPlay Discord Bot Help & Commands**',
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
        title: '🎮 **About NexPlay on Base**',
        description: 'NexPlay is the premier onchain gaming arcade built on Base. Play real-time multiplayer Chess, Checkers, and Ludo directly inside Discord with cryptographic escrow, prize pools, and server rankings.',
        color: DEFAULT_COLOR_CYAN,
        fields: [
          { name: '⛓️ Network', value: 'Base Mainnet (L2)', inline: true },
          { name: '🔒 Security', value: 'Smart Contract Escrow', inline: true },
          { name: '⚡ Speed', value: 'Sub-second real-time moves', inline: true },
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
            label: 'Visit Website 🌐',
            url: appUrl,
          },
          {
            type: 2,
            style: 5,
            label: 'NexPlay Twitter 🐦',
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
  if (!success) {
    return {
      embeds: [
        {
          title: `⏳ **Already Checked In Today!** • @${username}`,
          description: `You have already claimed your daily reward!\n\n🔥 **Current Streak:** \`${currentStreak} Days\`\n🏆 **Best Streak:** \`${longestStreak} Days\`\n\n⏰ **Next Check-In Available In:** \`${nextCheckInHours} hours\``,
          color: DEFAULT_COLOR_GOLD,
          footer: {
            text: 'Daily Check-In resets every 24 hours • Base L2',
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
              label: 'My Stats 📊',
              custom_id: 'btn_arcade_stats',
            },
            {
              type: 2,
              style: 5,
              label: 'Visit Profile ↗',
              url: `${appUrl}/profile?link=discord`,
            },
          ],
        },
      ],
    };
  }

  return {
    embeds: [
      {
        title: `🎁 **Daily Check-In Claimed!** • @${username}`,
        description: `You claimed today's login reward and maintained your streak!\n\n✨ **Reward:** \`+${rewardXp} XP\`\n🔥 **Current Streak:** \`${currentStreak} Days\`\n🏆 **Best Streak:** \`${longestStreak} Days\`\n\n*Check in every 24 hours to keep your streak alive and unlock multiplier bonuses!*`,
        color: DEFAULT_COLOR_CYAN,
        footer: {
          text: `Next check-in unlocks in ${nextCheckInHours} hours • NexPlay on Base`,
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
            label: 'My Stats 📊',
            custom_id: 'btn_arcade_stats',
          },
          {
            type: 2,
            style: 5,
            label: 'Play Arcade 🎮',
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
  const table = [
    '```',
    `Challenger       : @${challengerUsername}`,
    `Challenged       : <@${opponentDiscordId}>`,
    `Arena Game       : ${game.toUpperCase()}`,
    `Time Control     : ${timeControl}`,
    `Status           : PENDING (Expires in 5 mins)`,
    '```',
  ].join('\n');

  return {
    content: `⚔️ <@${opponentDiscordId}>, you have been challenged to a **${game.toUpperCase()}** duel by **@${challengerUsername}**!`,
    embeds: [
      {
        title: `⚔️ **1v1 Arena Challenge • [${game.toUpperCase()}]**`,
        description: `${table}\nClick **Accept Duel** below to generate your private match room!`,
        color: DEFAULT_COLOR_CRIMSON,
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
            label: '⚔️ Accept Duel',
            custom_id: `btn_accept_challenge:${battleId}`,
          },
          {
            type: 2,
            style: 4, // Danger (Red)
            label: '❌ Decline',
            custom_id: `btn_decline_challenge:${battleId}`,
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

  const table = [
    '```',
    `Player 1 (${p1Side}) : @${challengerUsername}`,
    `Player 2 (${p2Side}) : @${opponentUsername}`,
    `Arena Game       : ${normGame}`,
    `Time Control     : ${timeControl}`,
    `Match Room       : #${roomId}`,
    `Status           : LIVE & READY`,
    '```',
  ].join('\n');

  const cleanChallenger = (challengerUsername || 'P1').slice(0, 10);
  const cleanOpponent = (opponentUsername || 'P2').slice(0, 10);

  return {
    content: `⚔️ **Challenge Accepted!** Both gladiators report to your assigned boards:`,
    embeds: [
      {
        title: `⚔️ **Duel Commencing • [${normGame}]**`,
        description: `${table}\nClick your designated player button below to launch the live arena:`,
        color: DEFAULT_COLOR_CYAN,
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
            label: `🏳️ @${cleanChallenger} (${p1Side})`,
            url: `${appUrl}/game/${game.toLowerCase()}/play?mode=live&matchId=${roomId}&side=${p1Side}&opponent=${encodeURIComponent(opponentUsername)}&platform=discord`,
          },
          {
            type: 2,
            style: 5,
            label: `🏴 @${cleanOpponent} (${p2Side})`,
            url: `${appUrl}/game/${game.toLowerCase()}/play?mode=live&matchId=${roomId}&side=${p2Side}&opponent=${encodeURIComponent(challengerUsername)}&platform=discord`,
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
    content: `❌ Match cancelled.`,
    embeds: [
      {
        title: `🛡️ **Challenge Declined**`,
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
            label: `❌ Declined by @${opponentUsername}`,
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
    content: `⏰ Match invitation expired.`,
    embeds: [
      {
        title: `⏰ **Challenge Expired**`,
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
            label: '⏰ Challenge Expired',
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
        title: `🏆 **Match Concluded • [${game.toUpperCase()}]**`,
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
            label: 'Play Again 🎮',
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
    `🎮 Game Arena Channel : ${gameChannelId ? `<#${gameChannelId}>` : 'All Channels (Default)'}`,
    `📢 Results Channel    : ${announcementChannelId ? `<#${announcementChannelId}>` : 'Same Channel (Default)'}`,
    `🏆 Tournament Host    : ${hostRoleId ? `<@&${hostRoleId}>` : 'Administrators Only'}`,
    `⚔️ Gladiator Role (1w): ${gladiatorRoleId ? `<@&${gladiatorRoleId}>` : 'None (Optional)'}`,
    `🎖️ Centurion Role(10w): ${centurionRoleId ? `<@&${centurionRoleId}>` : 'None (Optional)'}`,
    `⚡ Server Isolation   : Active (1200 Base Elo)`,
    '```',
  ].join('\n');

  return {
    embeds: [
      {
        title: `⚙️ **NexPlay Server Configuration Saved**`,
        description: `${settingsTable}\n✅ NexPlay is configured for **${guildName}**! Members can now type \`/play\` to enter the arena.`,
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

  const playerList = participants.length > 0
    ? participants.map((p, i) => `${i + 1}. @${p.username || p.userId || 'Gladiator'}`).join('\n')
    : 'No players registered yet. Be the first!';

  const detailsTable = [
    '```',
    `Tournament       : ${tournament.name || tournament.title}`,
    `Game Arena       : ${(tournament.gameType || 'CHESS').toUpperCase()}`,
    `Bracket Format   : ${tournament.format || `${max}-Player Single Elimination`}`,
    `Prize Pool       : ${tournament.prizePool || 'Free (XP & Roles)'}`,
    `Entry Type       : ${tournament.entryType || 'FREE'}`,
    `Registration     : ${count}/${max} Gladiators (${isFull ? 'CLOSED' : 'OPEN'})`,
    '```',
  ].join('\n');

  return {
    embeds: [
      {
        title: `🏆 **${tournament.name || tournament.title} [${(tournament.gameType || 'CHESS').toUpperCase()}]**`,
        description: `${detailsTable}\n**Registered Gladiators:**\n\`\`\`\n${playerList}\n\`\`\``,
        color: DEFAULT_COLOR_GOLD,
        thumbnail: { url: NEXPLAY_LOGO },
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
            label: isFull ? 'Bracket Full 🔒' : '🏆 Join Tournament',
            custom_id: `btn_join_tournament:${tournament.id}`,
            disabled: isFull,
          },
          {
            type: 2,
            style: 2,
            label: '📊 View Bracket',
            custom_id: `btn_view_bracket:${tournament.id}`,
          },
          {
            type: 2,
            style: 5,
            label: 'Web Arena ↗',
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
        title: `📊 **Tournament Bracket • ${tournament.name || tournament.title}**`,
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
