const {
  BrandColors,
  SemanticColors,
  Icons,
  BrandConfig,
  SemanticIntents,
} = require('../../../application/designSystem');
const {
  createEmbed,
  createSuccessEmbed,
  createWarningEmbed,
  createErrorEmbed,
  createInfoEmbed,
  createNeutralEmbed,
  formatMonospaceTable,
} = require('./DiscordEmbedBuilder');
const {
  createButton,
  createSelectMenu,
  createUserSelectMenu,
  createRoleSelectMenu,
  createChannelSelectMenu,
  createActionRow,
} = require('./DiscordActionRowBuilder');
const DiscordNavigation = require('./DiscordNavigation');

/**
 * Discord Feature Renderer
 * Pure presentation boundary transforming Bot V2 View Models into Discord embeds & action rows.
 * Contains ZERO database, network, or business logic.
 */
class DiscordFeatureRenderer {
  /**
   * 1. Home / Arcade Hub
   * @param {Object} vm - HomeViewModel instance or shape
   */
  static renderHome(vm) {
    const fields = (vm.featuredGames || []).map((game) => ({
      name: `${game.title || game.name || game.id}`,
      value: `Mode: ${game.mode || 'Ranked'} • Active: \`${game.activePlayers || 0}\``,
      inline: true,
    }));

    const description = `Welcome back, **${vm.username || 'Gladiator'}**!\n\n` +
      `Level: \`${vm.level || 1}\` • XP: \`${vm.xp || 0}\` • Streak: \`${vm.currentStreak || 0} Days\`\n\n` +
      `Select a game below to launch practice or compete in live ranked arenas:`;

    const selectOptions = (vm.featuredGames || [
      { id: 'chess', title: 'Chess Masters Arena', desc: 'Tactical AI & Ranked Duels' },
      { id: 'checkers', title: 'Checkers Royale', desc: '8x8 Jumping & Crown Kings' },
      { id: 'ludo', title: 'Ludo Superstars', desc: '2-4 Player Roll & Race' },
    ]).map((g) => ({
      label: g.title || g.name || g.id,
      value: g.id || g.key,
      description: g.desc || 'Enter arena matchmaking',
    }));

    const components = [
      createActionRow([
        createSelectMenu({
          customId: 'act:home:select_game',
          placeholder: 'Select an Arena Game to launch...',
          options: selectOptions,
        }),
      ]),
      createActionRow([
        createButton({
          label: vm.canCheckInToday ? 'Claim Daily (+50 XP)' : 'Daily Claimed',
          intent: vm.canCheckInToday ? SemanticIntents.SUCCESS : SemanticIntents.SECONDARY,
          customId: 'act:daily:claim',
          disabled: !vm.canCheckInToday,
        }),
        createButton({
          label: 'My Stats',
          intent: SemanticIntents.SECONDARY,
          customId: 'act:profile:view',
        }),
        createButton({
          label: 'Tournaments',
          intent: SemanticIntents.SECONDARY,
          customId: 'act:tournament:list',
        }),
      ]),
    ];

    return {
      embeds: [
        createEmbed({
          title: `**NexPlay Arcade Hub • Base Arena**`,
          description,
          color: SemanticColors.PRIMARY,
          thumbnailUrl: BrandConfig.LOGO_URL,
          fields,
          footerText: BrandConfig.FOOTER_DEFAULT,
        }),
      ],
      components,
    };
  }

  /**
   * 1b. Play / Game Catalog (AI Practice Mode)
   * @param {Object} vm - PlayViewModel instance or shape
   */
  static renderPlay(vm) {
    if (vm.selectedGame) {
      return this.renderGame(vm.selectedGame);
    }
    const selectOptions = (vm.games || []).map((g) => ({
      label: `${g.name || g.label} (AI Practice)`,
      value: g.id,
      description: (g.description || '').slice(0, 100),
    }));

    const fields = (vm.games || []).map((g) => ({
      name: `🎮 ${g.name || g.label}`,
      value: `${g.description || 'Solo tactical AI engine'}\n` +
        `**Mode:** \`AI Practice\` • Engine: \`Active\``,
      inline: true,
    }));

    const components = [
      createActionRow([
        createSelectMenu({
          customId: 'act:play:select_game',
          placeholder: 'Select a game for AI practice...',
          options: selectOptions,
        }),
      ]),
      createActionRow([
        createButton({
          label: '♟️ Play Chess (AI)',
          intent: SemanticIntents.LINK,
          url: `${BrandConfig.APP_URL}/game/chess/play?mode=ai&platform=discord`,
        }),
        createButton({
          label: '⚪ Play Checkers (AI)',
          intent: SemanticIntents.LINK,
          url: `${BrandConfig.APP_URL}/game/checkers/play?mode=ai&platform=discord`,
        }),
        createButton({
          label: '🎲 Play Ludo (AI)',
          intent: SemanticIntents.LINK,
          url: `${BrandConfig.APP_URL}/game/ludo/play?mode=ai&platform=discord`,
        }),
      ]),
    ];

    return {
      embeds: [
        createEmbed({
          title: `**NexPlay Practice Arena • Solo AI Mode**`,
          description: 'Sharpen your tactics and master board strategies in solo practice mode against intelligent AI engines.',
          color: SemanticColors.PRIMARY,
          thumbnailUrl: BrandConfig.LOGO_URL,
          fields,
          footerText: 'NexPlay Practice Mode • AI Match Engine',
        }),
      ],
      components,
    };
  }

  /**
   * 2. Game / Arena Details (AI Practice Mode)
   * @param {Object} vm - GameViewModel instance or shape
   */
  static renderGame(vm) {
    const gameName = vm.title || vm.name || 'NexPlay Arena';
    const description = `Solo practice arena with tactical AI engine & move validation.\n\n` +
      `**Mode:** \`AI Practice\`\n` +
      `**Engine:** \`Tactical AI (Smart Solo)\`\n` +
      `**Time Control:** \`${vm.timeControl || 'UNTIMED PRACTICE'}\``;

    const components = [
      createActionRow([
        createButton({
          label: `Play ${gameName} (AI Practice)`,
          intent: SemanticIntents.LINK,
          url: vm.matchUrl || `${BrandConfig.APP_URL}/game/${vm.gameKey}/play?mode=ai&platform=discord`,
        }),
        createButton({
          label: 'My Stats',
          intent: SemanticIntents.SECONDARY,
          customId: 'act:profile:view',
        }),
      ]),
    ];

    return {
      embeds: [
        createEmbed({
          title: `**${gameName} • AI Practice**`,
          description,
          color: SemanticColors.PRIMARY,
          thumbnailUrl: vm.iconUrl || BrandConfig.LOGO_URL,
          footerText: 'NexPlay Practice Mode • AI Match Engine',
        }),
      ],
      components,
    };
  }

  /**
   * 2b. Live Matchmaking & Queue Status
   * @param {Object} vm - MatchmakingViewModel instance or shape
   */
  static renderMatchmaking(vm) {
    // 1. Select Game / Idle
    if (vm.state === 'select_game' || vm.state === 'idle') {
      const selectOptions = [
        { label: 'Chess Masters', value: 'chess', description: 'Real-time tactical board duel' },
        { label: 'Checkers Royale', value: 'checkers', description: 'Fast 8x8 jumping arena' },
        { label: 'Ludo Party', value: 'ludo', description: '4-color roll & race arena' },
      ];

      const components = [
        createActionRow([
          createSelectMenu({
            customId: 'act:matchmaking:join',
            placeholder: 'Select an Arena to queue for live match...',
            options: selectOptions,
          }),
        ]),
        createActionRow([
          createButton({
            label: 'My Stats',
            intent: SemanticIntents.SECONDARY,
            customId: 'act:profile:view',
          }),
          createButton({
            label: 'Leaderboards',
            intent: SemanticIntents.SECONDARY,
            customId: 'act:lb:view:SERVER',
          }),
        ]),
      ];

      return {
        embeds: [
          createEmbed({
            title: `**NexPlay Live Matchmaking Pool**`,
            description: vm.message || 'Choose a multiplayer game to search for active Discord & Web gladiators:',
            color: SemanticColors.PRIMARY,
            thumbnailUrl: BrandConfig.LOGO_URL,
            footerText: BrandConfig.FOOTER_LIVE,
          }),
        ],
        components,
      };
    }

    // 2. Matched / Match Found
    if (vm.isMatched) {
      const opponentName = vm.opponent?.username || 'Gladiator';
      const roomId = vm.battle?.roomId || 'live-match';
      const description = `**Opponent Found!** You have been paired against **@${opponentName}**!\n\n` +
        `**Arena:** ${vm.game} (Ranked Live)\n` +
        `**Room:** \`#${roomId}\`\n` +
        `**Time Control:** ${vm.battle?.timeControl || vm.timeControl || 'RAPID (10m)'}\n\n` +
        `Click below to enter the live arena immediately:`;

      const components = [
        createActionRow([
          createButton({
            label: `Enter Live Match #${roomId.slice(-6)}`,
            intent: SemanticIntents.LINK,
            url: vm.matchUrl || `${BrandConfig.APP_URL}/game/${vm.gameKey}/play?mode=live&matchId=${roomId}`,
          }),
          createButton({
            label: 'Opponent Profile',
            intent: SemanticIntents.SECONDARY,
            customId: `act:profile:view:${vm.opponent?.id || ''}`,
          }),
        ]),
      ];

      return {
        embeds: [
          createSuccessEmbed({
            title: `**Live Match Found! • [${vm.game}]**`,
            description,
            thumbnailUrl: BrandConfig.LOGO_URL,
            footerText: BrandConfig.FOOTER_LIVE,
          }),
        ],
        components,
      };
    }

    // 3. Cancelled
    if (vm.state === 'cancelled') {
      const components = [
        createActionRow([
          createButton({
            label: 'Search Again',
            intent: SemanticIntents.PRIMARY,
            customId: `act:matchmaking:join:${vm.gameKey}`,
          }),
          createButton({
            label: 'My Stats',
            intent: SemanticIntents.SECONDARY,
            customId: 'act:profile:view',
          }),
        ]),
      ];

      return {
        embeds: [
          createWarningEmbed({
            title: `**Matchmaking Cancelled**`,
            description: `You left the **${vm.game}** matchmaking queue. Type \`/live\` to search again anytime!`,
            thumbnailUrl: BrandConfig.LOGO_URL,
            footerText: BrandConfig.FOOTER_LIVE,
          }),
        ],
        components,
      };
    }

    // 4. Expired
    if (vm.state === 'expired') {
      const components = [
        createActionRow([
          createButton({
            label: 'Search Again',
            intent: SemanticIntents.PRIMARY,
            customId: `act:matchmaking:join:${vm.gameKey}`,
          }),
          createButton({
            label: 'My Stats',
            intent: SemanticIntents.SECONDARY,
            customId: 'act:profile:view',
          }),
        ]),
      ];

      return {
        embeds: [
          createWarningEmbed({
            title: `**Matchmaking Timed Out**`,
            description: `No opponent found in the **${vm.game}** pool within 2 minutes. Click below to search again:`,
            thumbnailUrl: BrandConfig.LOGO_URL,
            footerText: BrandConfig.FOOTER_LIVE,
          }),
        ],
        components,
      };
    }

    // 5. Queued / In Pool (Default Active State)
    const webQueueUrl = `${BrandConfig.APP_URL}/game/${vm.gameKey}/matchmaking?mode=ranked&platform=discord`;
    const description = `**Arena:** ${vm.game} (Ranked Live)\n` +
      `**Status:** In queue (Searching active Discord & Web players)\n` +
      `**Queue Position:** \`#${vm.queuePosition}\` • **Est. Wait:** \`${vm.estimatedWait}\`\n\n` +
      `*When an opponent is found, you will be notified instantly with your private game room link!*`;

    const components = [
      createActionRow([
        createButton({
          label: 'Launch Web Queue',
          intent: SemanticIntents.LINK,
          url: webQueueUrl,
        }),
        createButton({
          label: 'Refresh Status',
          intent: SemanticIntents.SECONDARY,
          customId: `act:matchmaking:refresh:${vm.gameKey}`,
        }),
        createButton({
          label: 'Cancel Queue',
          intent: SemanticIntents.DANGER,
          customId: `act:matchmaking:cancel:${vm.gameKey}`,
        }),
      ]),
    ];

    return {
      embeds: [
        createEmbed({
          title: `**Searching for ${vm.game} Opponent...**`,
          description,
          color: SemanticColors.PRIMARY,
          thumbnailUrl: BrandConfig.LOGO_URL,
          footerText: BrandConfig.FOOTER_LIVE,
        }),
      ],
      components,
    };
  }

  /**
   * 3. Profile / Stats
   * @param {Object} vm - ProfileViewModel instance or shape
   */
  static renderProfile(vm) {
    const stats = vm.stats || {};
    const chessElo = vm.serverStats?.ratings?.chess || vm.ratings?.chess || 1200;
    const checkersElo = vm.serverStats?.ratings?.checkers || vm.ratings?.checkers || 1200;
    const ludoElo = vm.serverStats?.ratings?.ludo || vm.ratings?.ludo || 1200;
    const currentXp = vm.xp || 0;
    const level = vm.level || 1;
    const nextLevelXp = level * 250;
    const ratio = Math.min(Math.max((currentXp % 250) / 250, 0), 1);
    const filled = Math.round(ratio * 10);
    const progressBar = '█'.repeat(filled) + '░'.repeat(Math.max(0, 10 - filled));

    const fields = [
      {
        name: '⚔️ Arena Ratings',
        value: `♟️ Chess: **${chessElo}**  •  ⚪ Checkers: **${checkersElo}**  •  🎲 Ludo: **${ludoElo}**`,
        inline: false,
      },
      {
        name: '🏆 Combat Record',
        value: `**${stats.wins || 0}W / ${stats.losses || 0}L** (${stats.winRate || 0}% Win Rate • ${stats.totalGames || 0} matches)`,
        inline: false,
      },
      {
        name: `📈 Level ${level} Progression`,
        value: `\`[${progressBar}]\` **${currentXp} XP** (Next: ${nextLevelXp} XP) • 🔥 **${vm.currentStreak || 0} Day Streak**`,
        inline: false,
      },
      {
        name: '🔗 Base Wallet',
        value: vm.isWalletLinked && vm.walletAddress ? `\`${vm.truncatedWallet || vm.walletAddress}\` • Base Mainnet` : '_Not linked yet (type /register)_',
        inline: false,
      },
    ];

    const components = [
      createActionRow([
        createButton({
          label: vm.isWalletLinked ? 'Manage Wallet' : 'Link Web3 Wallet',
          intent: SemanticIntents.LINK,
          url: `${BrandConfig.APP_URL}/profile?link=discord`,
        }),
        createButton({
          label: 'Claim Daily',
          intent: SemanticIntents.SUCCESS,
          customId: 'act:daily:claim',
        }),
        createButton({
          label: 'Refresh',
          intent: SemanticIntents.SECONDARY,
          customId: `act:profile:refresh:${vm.userId}`,
        }),
      ]),
    ];

    return {
      embeds: [
        createEmbed({
          title: `👑 **My Profile • @${vm.username}**`,
          description: `Verified combat record and rating stats on Base L2 Arena.`,
          color: BrandColors.PURPLE,
          thumbnailUrl: vm.avatarUrl || BrandConfig.LOGO_URL,
          fields,
          footerText: BrandConfig.FOOTER_DEFAULT,
        }),
      ],
      components,
    };
  }

  /**
   * 4. 1v1 Duel Challenge
   * @param {Object} vm - DuelViewModel instance or shape
   */
  static renderDuel(vm) {
    let title = `⚔️ **1v1 Challenge Issued • [${vm.game}]**`;
    let color = SemanticColors.PRIMARY;
    let description = '';
    const components = [];
    let fields = [];

    if (vm.isPending) {
      title = `⚔️ **1v1 Arena Challenge • [${(vm.game || 'CHESS').toUpperCase()}]**`;
      color = SemanticColors.DANGER;
      description = `Step onto the field of battle! Accept below to enter the live arena.`;

      fields = [
        {
          name: '🔴 Challenger',
          value: `**@${vm.challenger?.username || 'Challenger'}**`,
          inline: true,
        },
        {
          name: '⚔️ VERSUS ⚔️',
          value: `**1v1 DUEL**`,
          inline: true,
        },
        {
          name: '🔵 Opponent',
          value: `<@${vm.challenged?.userId || vm.opponentId}>`,
          inline: true,
        },
        {
          name: '🎮 Arena Game',
          value: `**${(vm.game || 'CHESS').toUpperCase()}**`,
          inline: true,
        },
        {
          name: '⏱️ Time Control',
          value: `\`${vm.timeControl || 'RAPID (10m)'}\``,
          inline: true,
        },
        {
          name: '⏳ Duel Status',
          value: `🟡 **PENDING (5m expiry)**`,
          inline: true,
        },
      ];

      components.push(
        createActionRow([
          createButton({
            label: 'Accept Duel',
            intent: SemanticIntents.SUCCESS,
            customId: `act:duel:accept:${vm.duelId || vm.battleId}`,
          }),
          createButton({
            label: 'Decline',
            intent: SemanticIntents.DANGER,
            customId: `act:duel:decline:${vm.duelId || vm.battleId}`,
          }),
        ])
      );
    } else if (vm.isAccepted) {
      title = `🔥 **Match Live: Arena Room #${vm.roomId || 'room'}**`;
      color = SemanticColors.SUCCESS;
      description = `Both gladiators have checked in! Click below to enter the live board:`;

      fields = [
        {
          name: '🔴 Player 1',
          value: `**@${vm.challenger?.username || 'Challenger'}**`,
          inline: true,
        },
        {
          name: '⚔️ MATCH READY ⚔️',
          value: `**Room #${(vm.roomId || '').slice(-6)}**`,
          inline: true,
        },
        {
          name: '🔵 Player 2',
          value: `**@${vm.challenged?.username || 'Opponent'}**`,
          inline: true,
        },
      ];

      if (vm.p1Url) {
        components.push(
          createActionRow([
            createButton({
              label: 'Enter Live Arena',
              intent: SemanticIntents.LINK,
              url: vm.p1Url,
            }),
          ])
        );
      }
    } else if (vm.isDeclined) {
      title = `❌ **Challenge Declined**`;
      color = SemanticColors.DANGER;
      description = `The challenge between **@${vm.challenger?.username}** and **@${vm.challenged?.username}** was declined.`;
    } else if (vm.isExpired) {
      title = `⏳ **Challenge Expired**`;
      color = SemanticColors.NEUTRAL;
      description = `The challenge issued by **@${vm.challenger?.username}** expired without a response.`;
    } else {
      title = `⚔️ **Direct 1v1 Challenge**`;
      color = SemanticColors.PRIMARY;
      description = `Challenge any server member to a direct live battle with on-chain ELO tracking.\n\n` +
        `**1.** Select your opponent below\n` +
        `**2.** Choose your arena game (Chess, Checkers, or Ludo)`;

      components.push(
        createActionRow([
          createUserSelectMenu({
            customId: 'act:duel:select_opponent',
            placeholder: 'Select a server member to challenge...',
          }),
        ]),
        createActionRow([
          createButton({
            label: '♟️ Chess Duel',
            intent: SemanticIntents.PRIMARY,
            customId: 'act:duel:game:chess',
          }),
          createButton({
            label: '⚪ Checkers Duel',
            intent: SemanticIntents.PRIMARY,
            customId: 'act:duel:game:checkers',
          }),
          createButton({
            label: '🎲 Ludo Duel',
            intent: SemanticIntents.PRIMARY,
            customId: 'act:duel:game:ludo',
          }),
        ])
      );
    }

    return {
      embeds: [
        createEmbed({
          title,
          description,
          color,
          fields: fields.length > 0 ? fields : undefined,
          footerText: BrandConfig.FOOTER_LIVE,
        }),
      ],
      components,
    };
  }

  /**
   * 5. Tournament
   * @param {Object} vm - TournamentViewModel instance or shape
   */
  static renderTournament(vm) {
    const viewState = vm.viewState || (vm.tournaments?.length > 0 ? 'browse' : 'details');

    // 1. Browse / Discovery View
    if (viewState === 'browse') {
      const tournaments = vm.tournaments || [];
      const listDescription = tournaments.length > 0
        ? tournaments
            .map((t, i) => {
              const status = t.status === 'REGISTRATION_OPEN' ? '🟢 Registration Open' : (t.status === 'IN_PROGRESS' ? '⚔️ Live & Running' : `🟡 ${t.status}`);
              const nftBadge = t.isNftGated ? ' `[NFT Gated]`' : '';
              return `🏆 **${i + 1}. ${t.title || t.name}**${nftBadge}\n` +
                `• **Game:** ${t.game || t.gameType || 'CHESS'}\n` +
                `• **Capacity:** \`${t.participantCount || t.participants?.length || 1}/${t.maxParticipants || t.maxPlayers || 16}\` Players\n` +
                `• **Prize Pool:** \`${t.prizePool || 'XP & Roles'}\`\n` +
                `• **Status:** ${status}`;
            })
            .join('\n\n')
        : '_No active tournaments found at this moment. You can launch one below!_';

      const selectOptions = tournaments.slice(0, 5).map((t) => ({
        label: t.title.slice(0, 50),
        value: `view_${t.id}`,
        description: `${t.game} • ${t.participantCount}/${t.maxParticipants} Players • ${t.prizePool}`.slice(0, 100),
      }));

      const components = [];
      if (selectOptions.length > 0) {
        components.push(
          createActionRow([
            createSelectMenu({
              customId: 'act:tourn:select_view',
              placeholder: 'Select a tournament to view details & enter...',
              options: selectOptions,
            }),
          ])
        );
      }

      components.push(
        createActionRow([
          createButton({
            label: 'Create Tournament',
            intent: SemanticIntents.PRIMARY,
            customId: 'act:tourn:create',
          }),
          createButton({
            label: 'Tournaments Hub',
            intent: SemanticIntents.LINK,
            url: `${BrandConfig.APP_URL}/tournaments`,
          }),
          createButton({
            label: 'Refresh',
            intent: SemanticIntents.SECONDARY,
            customId: 'act:tourn:refresh',
          }),
        ])
      );

      return {
        embeds: [
          createEmbed({
            title: `**NexPlay Community Tournaments**`,
            description: listDescription,
            color: BrandColors.GOLD,
            thumbnailUrl: BrandConfig.LOGO_URL,
            footerText: BrandConfig.FOOTER_TOURNAMENT,
          }),
        ],
        components,
      };
    }

    // 2. Bracket View
    if (viewState === 'bracket') {
      const rounds = vm.bracket?.rounds || vm.rounds || [];
      let bracketText = '';

      if (rounds.length > 0) {
        bracketText = rounds
          .map((r) => {
            const matchLines = (r.matches || [])
              .map((m) => {
                const p1 = m.player1?.username || m.playerOne?.username || 'TBD';
                const p2 = m.player2?.username || m.playerTwo?.username || 'TBD';
                const win = m.winner ? ` -> Winner: **@${m.winner.username || m.winner}**` : '';
                const st = m.status === 'COMPLETED' ? '[DONE]' : (m.status === 'READY' ? '[READY]' : '[PENDING]');
                return `  ${st} **Match ${m.matchNumber}:** @${p1} vs @${p2}${win}`;
              })
              .join('\n');
            return `**${r.name || `Round ${r.round}`}**\n${matchLines || '  _Awaiting previous round outcomes_'}`;
          })
          .join('\n\n');
      } else {
        bracketText = '_Bracket pairings will generate automatically when tournament registration reaches capacity._';
      }

      const components = [
        createActionRow([
          createButton({
            label: 'Tournament Details',
            intent: SemanticIntents.SECONDARY,
            customId: `act:tourn:details:${vm.tournamentId}`,
          }),
          createButton({
            label: 'Interactive Bracket',
            intent: SemanticIntents.LINK,
            url: `${BrandConfig.APP_URL}/tournaments/${vm.tournamentId}?tab=bracket`,
          }),
          createButton({
            label: 'Refresh',
            intent: SemanticIntents.SECONDARY,
            customId: `act:tourn:bracket:${vm.tournamentId}`,
          }),
        ]),
      ];

      return {
        embeds: [
          createEmbed({
            title: `**Bracket Tree • ${vm.title || 'Tournament'}**`,
            description: bracketText,
            color: SemanticColors.PRIMARY,
            thumbnailUrl: BrandConfig.LOGO_URL,
            footerText: BrandConfig.FOOTER_TOURNAMENT,
          }),
        ],
        components,
      };
    }

    // 3. Create / Configure Wizard View
    if (viewState === 'create' || viewState === 'configure' || viewState === 'confirm') {
      const components = [
        createActionRow([
          createSelectMenu({
            customId: 'act:tourn:select_game_format',
            placeholder: '🎮 Select Game & Format...',
            options: [
              { label: '♟️ Chess (Bracket Elimination)', value: 'chess_bracket', description: 'Single-elimination 1v1 tactical chess bracket' },
              { label: '⚪ Checkers (Bracket Elimination)', value: 'checkers_bracket', description: '8x8 jumping rules tournament bracket' },
              { label: '🎲 Ludo (Bracket Elimination)', value: 'ludo_bracket', description: 'Multiplayer race bracket tournament' },
            ],
          }),
        ]),
        createActionRow([
          createSelectMenu({
            customId: 'act:tourn:select_bracket_size',
            placeholder: '👥 Select Bracket Size (Player Slots)...',
            options: [
              { label: '4 Players (Semifinals -> Finals)', value: 'size_4', description: '2 Rounds • Fast 30-minute tournament' },
              { label: '8 Players (Quarterfinals -> Finals)', value: 'size_8', description: '3 Rounds • Standard community tournament' },
              { label: '16 Players (Grand Cup Championship)', value: 'size_16', description: '4 Rounds • Major server championship' },
              { label: '32 Players (Mega Arena Cup)', value: 'size_32', description: '5 Rounds • Server-wide mega bracket' },
            ],
          }),
        ]),
        createActionRow([
          createButton({ label: '⚡ Quick Chess (8p)', intent: SemanticIntents.PRIMARY, customId: 'act:tourn:configure:chess:8' }),
          createButton({ label: '⚡ Quick Checkers (8p)', intent: SemanticIntents.PRIMARY, customId: 'act:tourn:configure:checkers:8' }),
          createButton({ label: '⚡ Quick Ludo (8p)', intent: SemanticIntents.PRIMARY, customId: 'act:tourn:configure:ludo:8' }),
          createButton({ label: '❌ Cancel', intent: SemanticIntents.DANGER, customId: 'act:tourn:cancel' }),
        ]),
      ];

      return {
        embeds: [
          createEmbed({
            title: `🏆 **Host Community Tournament • Base Arena**`,
            description: vm.message || `Configure your tournament bracket settings below using the interactive selectors:\n\n` +
              `**1.** Choose the **Game & Format**\n` +
              `**2.** Select **Bracket Size** (4, 8, 16, or 32 players)\n` +
              `**3.** Instant registration opens in your channel immediately.`,
            color: BrandColors.GOLD,
            thumbnailUrl: BrandConfig.LOGO_URL,
            footerText: BrandConfig.FOOTER_TOURNAMENT,
          }),
        ],
        components,
      };
    }

    // 4. Details / Joined Default View
    const statusText = vm.isOpen ? '🟢 Registration Open' : (vm.isFull ? '🔴 Tournament Full' : `${vm.status}`);
    const gatingText = vm.isNftGated
      ? `Required (${vm.contractAddress ? `\`${vm.contractAddress.slice(0, 6)}...${vm.contractAddress.slice(-4)}\`` : 'Base Collection'})`
      : 'Open to all members';
    
    let userEligibilityNote = '';
    if (vm.user?.eligibility && !vm.user.eligibility.isEligible && !vm.user.isParticipant) {
      userEligibilityNote = `\n⚠️ **Eligibility Note:** ${vm.user.eligibility.reason}\n`;
    }

    const fields = [
      {
        name: '🎮 Arena Game',
        value: `**${vm.game || 'CHESS'}**`,
        inline: true,
      },
      {
        name: '👥 Slots / Capacity',
        value: `**${vm.currentParticipantCount} / ${vm.maxPlayers}** Players`,
        inline: true,
      },
      {
        name: '💰 Prize Pool',
        value: `**${vm.prizePool || '0 XP'}**`,
        inline: true,
      },
      {
        name: '🏆 Format',
        value: `\`${vm.format || 'Single Elimination'}\``,
        inline: true,
      },
      {
        name: '⚡ Status',
        value: `**${statusText}**`,
        inline: true,
      },
      {
        name: '🛡️ Access Policy',
        value: `${gatingText}`,
        inline: true,
      },
    ];

    if (vm.winnerUsername) {
      fields.push({
        name: '👑 Champion',
        value: `**@${vm.winnerUsername}**`,
        inline: false,
      });
    }

    const description = `Official competitive bracket on NexPlay on Base.${userEligibilityNote}${vm.message ? `\n_${vm.message}_\n` : ''}`;

    const actionButtons = [];

    if (vm.user?.canJoin || (vm.isOpen && !vm.isFull && !vm.user?.isParticipant)) {
      actionButtons.push(
        createButton({
          label: 'Join Tournament',
          intent: SemanticIntents.SUCCESS,
          customId: `act:tourn:join:${vm.tournamentId}`,
        })
      );
    } else if (vm.user?.canLeave) {
      actionButtons.push(
        createButton({
          label: 'Leave Tournament',
          intent: SemanticIntents.DANGER,
          customId: `act:tourn:leave:${vm.tournamentId}`,
        })
      );
    }

    actionButtons.push(
      createButton({
        label: 'View Bracket',
        intent: SemanticIntents.PRIMARY,
        customId: `act:tourn:bracket:${vm.tournamentId}`,
      }),
      createButton({
        label: 'Open WebApp',
        intent: SemanticIntents.LINK,
        url: `${BrandConfig.APP_URL}/tournaments/${vm.tournamentId}`,
      }),
      createButton({
        label: 'Browse All',
        intent: SemanticIntents.SECONDARY,
        customId: 'act:tourn:browse',
      })
    );

    const components = [createActionRow(actionButtons)];

    return {
      embeds: [
        createEmbed({
          title: `🏆 **${vm.title || 'NexPlay Tournament'}**`,
          description,
          color: BrandColors.GOLD,
          thumbnailUrl: BrandConfig.LOGO_URL,
          fields,
          footerText: BrandConfig.FOOTER_TOURNAMENT,
        }),
      ],
      components,
    };
  }

  /**
   * 6. Leaderboard
   * @param {Object} vm - LeaderboardViewModel instance or shape
   */
  static renderLeaderboard(vm) {
    const medalIcons = ['🥇', '🥈', '🥉'];
    const lines = (vm.entries || []).map((e, idx) => {
      const medal = medalIcons[idx] || `**#${e.rank || idx + 1}**`;
      const rawName = (e.username || 'Gladiator').replace(/^@+/, '');
      const cleanName = rawName.length > 18 ? rawName.slice(0, 17) + '…' : rawName;
      const rating = e.value || e.elo || e.rating || 1200;
      const wins = e.wins || 0;
      const losses = e.losses || 0;
      const record = e.wins !== undefined ? `${wins}W-${losses}L` : '-';
      const xp = e.xp ? `${Number(e.xp).toLocaleString()} XP` : `${wins * 100} XP`;

      return `${medal} **${cleanName}** — **${rating}** Rating • ${record} • ${xp}`;
    });

    const description = lines.length > 0
      ? lines.join('\n')
      : '_No games recorded yet in this category. Be the first to claim victory!_';

    const pageText = vm.totalPages > 1 ? ` • Page ${vm.page || 1}/${vm.totalPages}` : ' • Page 1/1';
    const footerText = `${vm.scope === 'SERVER' ? `${vm.scopeName || 'Server'} Rankings` : 'Global Base Network Rankings'}${pageText}`;

    const buttonRow = [
      createButton({
        label: vm.scope === 'SERVER' ? 'View Global' : 'View Server',
        intent: SemanticIntents.PRIMARY,
        customId: vm.scope === 'SERVER' ? 'act:lb:scope:GLOBAL' : 'act:lb:scope:SERVER',
      }),
    ];

    if (vm.totalPages && vm.totalPages > 1) {
      if (vm.page > 1) {
        buttonRow.push(
          createButton({
            label: '◀ Prev',
            intent: SemanticIntents.SECONDARY,
            customId: `act:lb:page:${vm.scope}:${vm.game}:${vm.page - 1}`,
          })
        );
      }
      if (vm.page < vm.totalPages) {
        buttonRow.push(
          createButton({
            label: 'Next ▶',
            intent: SemanticIntents.SECONDARY,
            customId: `act:lb:page:${vm.scope}:${vm.game}:${vm.page + 1}`,
          })
        );
      }
    }

    buttonRow.push(
      createButton({
        label: 'My Stats',
        intent: SemanticIntents.SECONDARY,
        customId: 'act:profile:view',
      }),
      createButton({
        label: 'Refresh',
        intent: SemanticIntents.SECONDARY,
        customId: `act:lb:refresh:${vm.scope}`,
      })
    );

    const components = [createActionRow(buttonRow)];

    const embedTitle = vm.scope === 'SERVER'
      ? `**${vm.scopeName || 'Server'} Leaderboard**`
      : `**Global Leaderboard**`;

    return {
      embeds: [
        createEmbed({
          title: embedTitle,
          description,
          color: BrandColors.GOLD,
          thumbnailUrl: BrandConfig.LOGO_URL,
          footerText,
        }),
      ],
      components,
    };
  }

  /**
   * 7. Daily Check-in & Streaks
   * @param {Object} vm - DailyViewModel instance or shape
   */
  static renderDaily(vm) {
    const title = vm.success
      ? `🎉 **Daily Check-In Claimed! (+${vm.rewardXp || 50} XP)**`
      : `⏳ **Daily Check-In On Cooldown**`;

    const fields = [
      {
        name: '🔥 Current Streak',
        value: `**${vm.currentStreak || 1} Days**`,
        inline: true,
      },
      {
        name: '⭐ Best Streak',
        value: `**${vm.longestStreak || 1} Days**`,
        inline: true,
      },
      {
        name: '🎁 Reward XP',
        value: `**+${vm.rewardXp || 50} XP**`,
        inline: true,
      },
      {
        name: '⏳ Next Check-In Window',
        value: vm.success ? `Unlocks in **~${vm.nextCheckInHours || 20} hours**` : `Available in **${vm.nextCheckInHours || 20} hours**`,
        inline: false,
      },
    ];

    const description = vm.success
      ? `You claimed today's login reward and maintained your streak! Keep checking in every 24 hours to earn multiplier bonuses.`
      : `You have already claimed your daily reward today. Return tomorrow to maintain your active streak!`;

    const components = [
      createActionRow([
        createButton({
          label: 'View Profile',
          intent: SemanticIntents.PRIMARY,
          customId: 'act:profile:view',
        }),
        createButton({
          label: 'Leaderboards',
          intent: SemanticIntents.SECONDARY,
          customId: 'act:lb:view:SERVER',
        }),
      ]),
    ];

    return {
      embeds: [
        createEmbed({
          title,
          description,
          color: vm.success ? SemanticColors.SUCCESS : SemanticColors.WARNING,
          thumbnailUrl: BrandConfig.LOGO_URL,
          fields,
          footerText: BrandConfig.FOOTER_DEFAULT,
        }),
      ],
      components,
      flags: 64, // Ephemeral by default
    };
  }

  /**
   * 8. Wallet & Balances
   * @param {Object} vm - WalletViewModel instance or shape
   */
  static renderWallet(vm) {
    const balances = vm.balances || {};
    const table = formatMonospaceTable(
      ['Asset', 'Balance'],
      [
        ['USDC', `${balances.usdc || '0.00'}`],
        ['ETH (Base)', `${balances.eth || '0.000'}`],
        ['NexPlay XP', `${balances.xp || 0} XP`],
      ]
    );

    const addressText = vm.isLinked && vm.walletAddress
      ? `\`${vm.truncatedAddress || vm.walletAddress}\``
      : `_Not connected_`;

    const description = `**Base Wallet:** ${addressText}\n\n` +
      `${table}\n` +
      (vm.depositAddress ? `**Deposit Address:** \`${vm.depositAddress}\`\n` : '');

    const components = [
      createActionRow([
        createButton({
          label: 'Deposit',
          intent: SemanticIntents.PRIMARY,
          customId: 'act:wallet:deposit',
        }),
        createButton({
          label: 'Withdraw',
          intent: SemanticIntents.SECONDARY,
          customId: 'act:wallet:withdraw',
          disabled: !vm.isLinked,
        }),
        createButton({
          label: vm.isLinked ? 'Manage Profile' : 'Link Wallet',
          intent: SemanticIntents.LINK,
          url: `${BrandConfig.APP_URL}/profile?link=discord`,
        }),
        createButton({
          label: 'Refresh',
          intent: SemanticIntents.SECONDARY,
          customId: 'act:wallet:refresh',
        }),
      ]),
    ];

    return {
      embeds: [
        createEmbed({
          title: `**NexPlay Vault & Balances [Base]**`,
          description,
          color: BrandColors.DARK,
          thumbnailUrl: BrandConfig.LOGO_URL,
          footerText: BrandConfig.FOOTER_DEFAULT,
        }),
      ],
      components,
      flags: 64, // Ephemeral
    };
  }

  /**
   * 8. Community Server Setup & NFT Gating
   * @param {Object} vm - SetupViewModel instance or shape
   */
  static renderSetup(vm) {
    const isConfigured = Boolean(vm.setupComplete || vm.gameChannelId || vm.announcementChannelId || vm.hostRoleId);
    const fields = [
      {
        name: '🎮 Arena Game Channel',
        value: vm.gameChannelId ? `<#${vm.gameChannelId}>` : '`Not Set`',
        inline: true,
      },
      {
        name: '📢 Announcements Channel',
        value: vm.announcementChannelId ? `<#${vm.announcementChannelId}>` : '`Not Set`',
        inline: true,
      },
      {
        name: '🛡️ Host / Organizer Role',
        value: vm.hostRoleId ? `<@&${vm.hostRoleId}>` : '`Admins Only`',
        inline: true,
      },
      {
        name: '⚔️ Gladiator Milestone Role',
        value: vm.gladiatorRoleId ? `<@&${vm.gladiatorRoleId}>` : '`Not Set`',
        inline: true,
      },
      {
        name: '👑 Centurion Milestone Role',
        value: vm.centurionRoleId ? `<@&${vm.centurionRoleId}>` : '`Not Set`',
        inline: true,
      },
      {
        name: '💎 Community NFT Gate',
        value: vm.nftGate?.enabled
          ? `**Enabled**\n• Chain: \`${vm.nftGate.chainName || vm.nftGate.chainId || '8453'}\`\n• Contract: \`${vm.nftGate.contractAddress}\`\n• Role: ${vm.nftGate.roleId ? `<@&${vm.nftGate.roleId}>` : '`None`'}`
          : '`Disabled`',
        inline: false,
      },
    ];

    const title = isConfigured
      ? `✅ **NexPlay Community Configuration is Active**`
      : `⚙️ **NexPlay Community Server Setup**`;

    const description = isConfigured
      ? `Server: **${vm.guildName || 'Discord Community'}**\n\nNexPlay arena routing and tournament permissions are active for this server. Use the dropdown selectors below to change your designated channels or roles anytime:`
      : `Server: **${vm.guildName || 'Discord Community'}**\n\nConfigure your NexPlay community arena, automated milestone roles, and NFT gating requirements using the dropdown menus below:`;

    const components = [
      createActionRow([
        createChannelSelectMenu({
          customId: 'act:setup:select_game_channel',
          placeholder: 'Select Arena Game Channel...',
        }),
      ]),
      createActionRow([
        createRoleSelectMenu({
          customId: 'act:setup:select_host_role',
          placeholder: 'Select Tournament Host / Organizer Role...',
        }),
      ]),
      createActionRow([
        createButton({
          label: 'Verify My NFT',
          intent: SemanticIntents.PRIMARY,
          customId: 'act:setup:verify_nft',
        }),
        createButton({
          label: 'Documentation',
          intent: SemanticIntents.LINK,
          url: `${BrandConfig.APP_URL}/docs/discord`,
        }),
        createButton({
          label: 'Refresh',
          intent: SemanticIntents.SECONDARY,
          customId: 'act:setup:view',
        }),
      ]),
    ];

    return {
      embeds: [
        createEmbed({
          title,
          description,
          color: isConfigured ? SemanticColors.SUCCESS : SemanticColors.PRIMARY,
          fields,
          footerText: BrandConfig.FOOTER_DEFAULT,
        }),
      ],
      components,
    };
  }
}

DiscordFeatureRenderer.DiscordFeatureRenderer = DiscordFeatureRenderer;
module.exports = DiscordFeatureRenderer;
