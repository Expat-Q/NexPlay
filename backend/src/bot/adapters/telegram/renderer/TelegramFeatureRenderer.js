const { Icons, BrandConfig } = require('../../../application/designSystem');
const {
  escape,
  bold,
  italic,
  code,
  pre,
} = require('./TelegramMarkdown');
const {
  createCallbackButton,
  createUrlButton,
  createWebAppButton,
  createInlineKeyboard,
} = require('./TelegramKeyboardBuilder');
const TelegramNavigation = require('./TelegramNavigation');

/**
 * Telegram Feature Renderer
 * Pure presentation boundary transforming Bot V2 View Models into Telegram messages & inline keyboards.
 * Contains ZERO database, network, or business logic.
 */
class TelegramFeatureRenderer {
  /**
   * 1. Home / Arcade Hub
   * @param {Object} vm - HomeViewModel instance or shape
   */
  static renderHome(vm) {
    const lines = [
      bold('NexPlay Arcade Hub • Base Arena'),
      '',
      `Welcome back, ${bold(vm.username || 'Gladiator')}\\!`,
      `Level: ${code(String(vm.level || 1))} • XP: ${code(String(vm.xp || 0))} • Streak: ${code(String(vm.currentStreak || 0))}`,
      '',
      `Tap below to launch instant gaming or join live ranked matchmaking on Base:`,
    ];

    const rows = [
      [
        createWebAppButton('Launch Game Arcade', `${BrandConfig.APP_URL}?tgWebAppPlatform=weba`),
      ],
      [
        createCallbackButton(
          vm.canCheckInToday ? 'Claim Daily (+50 XP)' : 'Daily Claimed',
          vm.canCheckInToday ? 'nx:daily:claim' : 'nx:noop'
        ),
        createCallbackButton('My Stats', 'nx:profile:view'),
      ],
      [
        createCallbackButton('Tournaments', 'nx:tourn:list'),
        createCallbackButton('Leaderboards', 'nx:lb:view'),
      ],
    ];

    return {
      text: lines.join('\n'),
      parse_mode: 'MarkdownV2',
      reply_markup: createInlineKeyboard(rows),
    };
  }

  /**
   * 1b. Play / Game Catalog
   * @param {Object} vm - PlayViewModel instance or shape
   */
  static renderPlay(vm) {
    if (vm.selectedGame) {
      return this.renderGame(vm.selectedGame);
    }
    const lines = [
      bold('NexPlay Arcade Games • Select an Arena'),
      '',
      'Choose a real-time multiplayer game to jump into matchmaking, duel friends, or play practice matches:',
      '',
    ];

    (vm.games || []).forEach((g) => {
      lines.push(`${bold(g.name || g.label)} • ${g.available ? 'Online' : 'Maintenance'}`);
      lines.push(`   ${escape(g.description || '')}`);
    });

    const rows = (vm.games || []).map((g) => [
      createCallbackButton(`Play ${g.name || g.label}`, `nx:game:${g.id}`),
    ]);

    rows.push([createCallbackButton('Arcade Hub', 'nx:nav:home')]);

    return {
      text: lines.join('\n'),
      parse_mode: 'MarkdownV2',
      reply_markup: createInlineKeyboard(rows),
    };
  }

  /**
   * 2. Game / Arena Details
   * @param {Object} vm - GameViewModel instance or shape
   */
  static renderGame(vm) {
    const lines = [
      bold(vm.title || 'NexPlay Arena'),
      '',
      `${escape(vm.description || 'Compete in live games with verifiable ELO rating.')}`,
      '',
      `Time Control: ${code(vm.timeControl || 'RAPID (10m)')}`,
      `Players: ${code(`${vm.minPlayers}-${vm.maxPlayers}`)}`,
      `Active Queue: ${code(String(vm.activeQueueCount || 0))} in queue`,
    ];

    const rows = [
      [
        createWebAppButton(
          'Launch Live Match',
          vm.matchUrl || `${BrandConfig.APP_URL}/game/${vm.gameKey}/play?mode=live`
        ),
      ],
      [
        createCallbackButton('Join Queue', `nx:queue:${vm.gameKey}`),
        createCallbackButton('Arcade Hub', 'nx:nav:home'),
      ],
    ];

    return {
      text: lines.join('\n'),
      parse_mode: 'MarkdownV2',
      reply_markup: createInlineKeyboard(rows),
    };
  }

  /**
   * 2b. Live Matchmaking & Queue Status
   * @param {Object} vm - MatchmakingViewModel instance or shape
   */
  static renderMatchmaking(vm) {
    // 1. Select Game / Idle
    if (vm.state === 'select_game' || vm.state === 'idle') {
      const lines = [
        bold('NexPlay Live Matchmaking Pool'),
        '',
        escape(vm.message || 'Choose a multiplayer game to search for active gladiators:'),
        '',
        `Mode: ${code('Ranked Live')}`,
        `Time Control: ${code('RAPID (10m)')}`,
      ];

      const rows = [
        [
          createCallbackButton('Chess Masters', 'nx:live:chess'),
          createCallbackButton('Checkers Royale', 'nx:live:checkers'),
        ],
        [
          createCallbackButton('Ludo Party', 'nx:live:ludo'),
          createCallbackButton('Arcade Hub', 'nx:nav:home'),
        ],
      ];

      return {
        text: lines.join('\n'),
        parse_mode: 'MarkdownV2',
        reply_markup: createInlineKeyboard(rows),
      };
    }

    // 2. Matched / Match Found
    if (vm.isMatched) {
      const opponentName = vm.opponent?.username || 'Gladiator';
      const roomId = vm.battle?.roomId || 'live-match';
      const lines = [
        bold('MATCH FOUND!'),
        '',
        `You have been paired against ${bold(`@${opponentName}`)}\\!`,
        '',
        `Arena: ${bold(vm.game)} \\(Ranked Live\\)`,
        `Room: ${code(`#${roomId}`)}`,
        `Time Control: ${code(vm.battle?.timeControl || vm.timeControl || 'RAPID (10m)')}`,
        '',
        'Tap below to enter the live arena immediately:',
      ];

      const matchUrl = vm.matchUrl || `${BrandConfig.APP_URL}/game/${vm.gameKey}/play?mode=live&matchId=${roomId}`;
      const rows = [
        [
          createWebAppButton(`Enter Match #${roomId.slice(-6)}`, matchUrl),
        ],
        [
          createCallbackButton('Opponent Profile', `nx:profile:view:${vm.opponent?.id || ''}`),
          createCallbackButton('Arcade Hub', 'nx:nav:home'),
        ],
      ];

      return {
        text: lines.join('\n'),
        parse_mode: 'MarkdownV2',
        reply_markup: createInlineKeyboard(rows),
      };
    }

    // 3. Cancelled
    if (vm.state === 'cancelled') {
      const lines = [
        bold('Matchmaking Cancelled'),
        '',
        `You left the ${bold(vm.game)} matchmaking queue\\. Type /live to search again anytime\\!`,
      ];

      const rows = [
        [
          createCallbackButton('Search Again', `nx:live:${vm.gameKey}`),
          createCallbackButton('Arcade Hub', 'nx:nav:home'),
        ],
      ];

      return {
        text: lines.join('\n'),
        parse_mode: 'MarkdownV2',
        reply_markup: createInlineKeyboard(rows),
      };
    }

    // 4. Expired
    if (vm.state === 'expired') {
      const lines = [
        bold('Matchmaking Timed Out'),
        '',
        `No opponent found in the ${bold(vm.game)} pool within 2 minutes\\. Tap below to search again:`,
      ];

      const rows = [
        [
          createCallbackButton('Search Again', `nx:live:${vm.gameKey}`),
          createCallbackButton('Arcade Hub', 'nx:nav:home'),
        ],
      ];

      return {
        text: lines.join('\n'),
        parse_mode: 'MarkdownV2',
        reply_markup: createInlineKeyboard(rows),
      };
    }

    // 5. Queued / In Pool (Default Active State)
    const lines = [
      bold(`Searching for ${vm.game} Opponent...`),
      '',
      `Arena: ${bold(vm.game)} \\(Ranked Live\\)`,
      `Status: ${code('In Queue')}`,
      `Position: ${code(`#${vm.queuePosition}`)} • Est\\. Wait: ${code(vm.estimatedWait)}`,
      '',
      '_When an opponent is found, you will be notified instantly!_',
    ];

    const webQueueUrl = `${BrandConfig.APP_URL}/game/${vm.gameKey}/matchmaking?mode=ranked&platform=telegram`;
    const rows = [
      [
        createWebAppButton('Launch Web Queue', webQueueUrl),
      ],
      [
        createCallbackButton('Refresh Status', `nx:live:refresh:${vm.gameKey}`),
        createCallbackButton('Cancel Queue', `nx:live:cancel:${vm.gameKey}`),
      ],
      [
        createCallbackButton('Arcade Hub', 'nx:nav:home'),
      ],
    ];

    return {
      text: lines.join('\n'),
      parse_mode: 'MarkdownV2',
      reply_markup: createInlineKeyboard(rows),
    };
  }

  /**
   * 3. Profile / Stats
   * @param {Object} vm - ProfileViewModel instance or shape
   */
  static renderProfile(vm) {
    const walletText = vm.isWalletLinked && vm.walletAddress
      ? code(vm.truncatedWallet || vm.walletAddress)
      : '_Not linked_';

    const stats = vm.stats || {};
    const lines = [
      bold(`NexPlay Profile • @${vm.username}`),
      '',
      `Gladiator: ${bold(vm.username)}`,
      `Base Wallet: ${walletText}`,
      `Level: ${code(`Lv. ${vm.level || 1}`)} \\(${escape(String(vm.xp || 0))} XP\\)`,
      `Daily Streak: ${code(`${vm.currentStreak || 0} Days`)}`,
      `Win Rate: ${code(`${stats.winRate || 0}%`)} \\(${escape(String(stats.wins || 0))}W / ${escape(String(stats.losses || 0))}L\\)`,
      `Rating: ${code(`${vm.serverStats?.rating || 1200} ELO`)}`,
    ];

    const rows = [
      [
        createWebAppButton(
          vm.isWalletLinked ? 'Manage Assets' : 'Link Web3 Wallet',
          `${BrandConfig.APP_URL}/profile?link=telegram`
        ),
      ],
      [
        createCallbackButton('Claim Daily', 'nx:daily:claim'),
        createCallbackButton('Main Menu', 'nx:nav:home'),
      ],
    ];

    return {
      text: lines.join('\n'),
      parse_mode: 'MarkdownV2',
      reply_markup: createInlineKeyboard(rows),
    };
  }

  /**
   * 4. 1v1 Duel Challenge
   * @param {Object} vm - DuelViewModel instance or shape
   */
  static renderDuel(vm) {
    let text = '';
    const rows = [];

    if (vm.isPending) {
      text = `${bold(`1v1 Challenge Issued • [${vm.game}]`)}\n\n` +
        `Gladiator ${bold(vm.challenger?.username || 'Challenger')} has challenged you to a duel\\!\n\n` +
        `Game: ${code(vm.game)}\n` +
        `Time Control: ${code(vm.timeControl || 'RAPID (10m)')}\n` +
        `Stakes: ${code(vm.wager || '0 XP')}\n\n` +
        `_Tap Accept below to enter the arena or Decline to reject\\._`;

      rows.push([
        createCallbackButton('Accept Duel', `nx:duel:acc:${vm.duelId || vm.battleId}`),
        createCallbackButton('Decline', `nx:duel:dec:${vm.duelId || vm.battleId}`),
      ]);
    } else if (vm.isAccepted) {
      text = `${bold(`Match Live: Room #${vm.roomId || 'room'}`)}\n\n` +
        `${bold(vm.challenger?.username)} vs ${bold(vm.challenged?.username)}\n\n` +
        `The live duel has commenced\\! Tap below to open your board:`;

      if (vm.p1Url) {
        rows.push([
          createWebAppButton('Enter Live Arena', vm.p1Url),
        ]);
      }
    } else if (vm.isDeclined) {
      text = `${bold('Challenge Declined')}\n\n` +
        `The challenge between ${bold(vm.challenger?.username)} and ${bold(vm.challenged?.username)} was declined\\.`;
    } else if (vm.isExpired) {
      text = `${bold('Challenge Expired')}\n\n` +
        `The duel challenge issued by ${bold(vm.challenger?.username)} expired without response\\.`;
    }

    return {
      text,
      parse_mode: 'MarkdownV2',
      reply_markup: createInlineKeyboard(rows),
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
      const lines = [
        bold('NexPlay Community Tournaments'),
        '',
        tournaments.length > 0
          ? tournaments
              .map((t, idx) => {
                const st = t.status === 'REGISTRATION_OPEN' ? 'Open' : (t.status === 'IN_PROGRESS' ? 'Live' : escape(t.status));
                const nft = t.isNftGated ? ' \\[NFT\\]' : '';
                return `${idx + 1}\\. ${bold(t.title)}${nft}\n` +
                  `${code(t.game)} • ${code(`${t.participantCount}/${t.maxParticipants}`)} • ${st}\n` +
                  `Prize: ${escape(t.prizePool)}`;
              })
              .join('\n\n')
          : '_No active tournaments found at this moment\\._',
        '',
        'Select an active tournament to enter or launch your own:',
      ];

      const rows = [
        [
          createWebAppButton('Tournaments Hub', `${BrandConfig.APP_URL}/tournaments`),
        ],
      ];

      const tournButtons = tournaments.slice(0, 4).map((t) =>
        createCallbackButton(t.title.slice(0, 20), `nx:tr:details:${t.id}`)
      );
      if (tournButtons.length > 0) {
        for (let i = 0; i < tournButtons.length; i += 2) {
          rows.push(tournButtons.slice(i, i + 2));
        }
      }

      rows.push([
        createCallbackButton('Create Tournament', 'nx:tr:create'),
        createCallbackButton('Arcade Hub', 'nx:nav:home'),
      ]);

      return {
        text: lines.join('\n'),
        parse_mode: 'MarkdownV2',
        reply_markup: createInlineKeyboard(rows),
      };
    }

    // 2. Bracket View
    if (viewState === 'bracket') {
      const rounds = vm.bracket?.rounds || vm.rounds || [];
      const lines = [
        bold(`Bracket Tree • ${vm.title || 'Tournament'}`),
        `Arena: ${code(vm.game)}`,
        '',
      ];

      if (rounds.length > 0) {
        rounds.forEach((r) => {
          lines.push(bold(r.name || `Round ${r.round}`));
          (r.matches || []).forEach((m) => {
            const p1 = m.player1?.username || m.playerOne?.username || 'TBD';
            const p2 = m.player2?.username || m.playerTwo?.username || 'TBD';
            const win = m.winner ? ` → ${bold(m.winner.username || m.winner)}` : '';
            const st = m.status === 'COMPLETED' ? '[Done]' : (m.status === 'READY' ? '[Ready]' : '[Wait]');
            lines.push(`  ${st} Match ${m.matchNumber}: ${escape(p1)} vs ${escape(p2)}${win}`);
          });
          lines.push('');
        });
      } else {
        lines.push('_Bracket pairings will generate automatically upon full capacity\\._\n');
      }

      const rows = [
        [
          createWebAppButton('Interactive Bracket', `${BrandConfig.APP_URL}/tournaments/${vm.tournamentId}?tab=bracket`),
        ],
        [
          createCallbackButton('Tournament Details', `nx:tr:details:${vm.tournamentId}`),
          createCallbackButton('Refresh Bracket', `nx:tr:brk:${vm.tournamentId}`),
        ],
        [
          createCallbackButton('Arcade Hub', 'nx:nav:home'),
        ],
      ];

      return {
        text: lines.filter(Boolean).join('\n'),
        parse_mode: 'MarkdownV2',
        reply_markup: createInlineKeyboard(rows),
      };
    }

    // 3. Details / Joined View (Default)
    const statusText = vm.isOpen ? 'Registration Open' : (vm.isFull ? 'Tournament Full' : escape(vm.status));
    const gatingText = vm.isNftGated
      ? `NFT Gate: ${code(vm.contractAddress ? `${vm.contractAddress.slice(0, 6)}...${vm.contractAddress.slice(-4)}` : 'Base Collection')}`
      : 'Entry: Open to all gladiators';

    const lines = [
      bold(vm.title || 'NexPlay Tournament'),
      '',
      `Format: ${code(vm.format)}`,
      `Game: ${code(vm.game)}`,
      `Prize Pool: ${code(vm.prizePool || '0 XP')}`,
      `Players: ${code(`${vm.currentParticipantCount} / ${vm.maxPlayers}`)}`,
      `Status: ${statusText}`,
      gatingText,
      '',
      vm.winnerUsername ? `Champion: ${bold(vm.winnerUsername)}\n` : '',
      vm.message ? `_${escape(vm.message)}_\n` : '',
    ];

    const rows = [
      [
        createWebAppButton('Open Tournaments Hub', `${BrandConfig.APP_URL}/tournaments/${vm.tournamentId}`),
      ],
    ];

    const actionRow = [];
    if (vm.user?.canJoin || (vm.isOpen && !vm.isFull && !vm.user?.isParticipant)) {
      actionRow.push(createCallbackButton('Join Bracket', `nx:tr:join:${vm.tournamentId}`));
    } else if (vm.user?.canLeave) {
      actionRow.push(createCallbackButton('Leave', `nx:tr:leave:${vm.tournamentId}`));
    }

    actionRow.push(createCallbackButton('View Bracket', `nx:tr:brk:${vm.tournamentId}`));
    rows.push(actionRow);

    rows.push(TelegramNavigation.createNavigationRow({
      back: 'nx:tr:browse',
      home: 'nx:nav:home',
      refresh: `nx:tr:ref:${vm.tournamentId}`,
    }));

    return {
      text: lines.filter(Boolean).join('\n'),
      parse_mode: 'MarkdownV2',
      reply_markup: createInlineKeyboard(rows),
    };
  }

  /**
   * 6. Leaderboard
   * @param {Object} vm - LeaderboardViewModel instance or shape
   */
  static renderLeaderboard(vm) {
    const scopeLabel = vm.scope === 'SERVER' ? `Server Rankings (${vm.scopeName})` : 'Global Base Leaderboard';
    const topEntries = (vm.entries || []).slice(0, 10);

    const entryLines = topEntries.map((e, idx) => {
      const medal = `${idx + 1}\\.`;
      return `${medal} ${bold(e.username || 'Gladiator')} — ${code(`${e.value || 1200} ELO`)}`;
    });

    const lines = [
      bold(`NexPlay Power Rankings • ${scopeLabel}`),
      `Game: ${code(vm.game || 'ALL')}`,
      '',
      entryLines.length > 0 ? entryLines.join('\n') : '_No ranked matches recorded yet\\._',
    ];

    const rows = [
      [
        createCallbackButton(
          vm.scope === 'SERVER' ? 'View Global' : 'View Server',
          vm.scope === 'SERVER' ? 'nx:lb:GLOBAL' : 'nx:lb:SERVER'
        ),
        createCallbackButton('My Rank', 'nx:profile:view'),
      ],
      TelegramNavigation.createNavigationRow({
        home: 'nx:nav:home',
        refresh: `nx:lb:ref:${vm.scope}`,
      }),
    ];

    return {
      text: lines.join('\n'),
      parse_mode: 'MarkdownV2',
      reply_markup: createInlineKeyboard(rows),
    };
  }

  /**
   * 7. Daily Check-in & Streaks
   * @param {Object} vm - DailyViewModel instance or shape
   */
  static renderDaily(vm) {
    const title = vm.success
      ? bold(`Daily Check-In Claimed! (+${vm.rewardXp || 50} XP)`)
      : bold('Daily Check-In On Cooldown');

    const lines = [
      title,
      '',
      escape(vm.message || ''),
      '',
      `Current Streak: ${code(`${vm.currentStreak || 1} Days`)}`,
      `Longest Streak: ${code(`${vm.longestStreak || 1} Days`)}`,
      `Reward: ${code(`+${vm.rewardXp || 50} XP`)}`,
      !vm.canCheckIn ? `Next Available: in ${code(`~${vm.nextCheckInHours || 20} hours`)}` : '',
    ];

    const rows = [
      [
        createCallbackButton('View Profile', 'nx:profile:view'),
        createCallbackButton('Play Arcade', 'nx:nav:home'),
      ],
    ];

    return {
      text: lines.filter(Boolean).join('\n'),
      parse_mode: 'MarkdownV2',
      reply_markup: createInlineKeyboard(rows),
    };
  }

  /**
   * 8. Wallet & Balances
   * @param {Object} vm - WalletViewModel instance or shape
   */
  static renderWallet(vm) {
    const balances = vm.balances || {};
    const addressText = vm.isLinked && vm.walletAddress
      ? code(vm.truncatedAddress || vm.walletAddress)
      : '_Not connected_';

    const lines = [
      bold('NexPlay Vault & Balances [Base]'),
      '',
      `Base Wallet: ${addressText}`,
      '',
      `USDC: ${code(balances.usdc || '0.00')}`,
      `ETH \\(Base\\): ${code(balances.eth || '0.000')}`,
      `NexPlay XP: ${code(String(balances.xp || 0))}`,
      '',
      vm.depositAddress ? `Deposit Address:\n${code(vm.depositAddress)}` : '',
    ];

    const rows = [
      [
        createWebAppButton('Deposit / Manage Wallet', `${BrandConfig.APP_URL}/profile`),
      ],
      TelegramNavigation.createNavigationRow({
        home: 'nx:nav:home',
        refresh: 'nx:wallet:refresh',
      }),
    ];

    return {
      text: lines.filter(Boolean).join('\n'),
      parse_mode: 'MarkdownV2',
      reply_markup: createInlineKeyboard(rows),
    };
  }
}

TelegramFeatureRenderer.TelegramFeatureRenderer = TelegramFeatureRenderer;
module.exports = TelegramFeatureRenderer;
