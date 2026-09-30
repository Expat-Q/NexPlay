const { BotFlow, ApplicationResult } = require('./BotFlow');
const LeaderboardViewModel = require('../viewModels/LeaderboardViewModel');
const {
  getServerLeaderboard,
  getGlobalWebsiteLeaderboard,
} = require('../../../discord/serverIsolationService');

/**
 * LeaderboardFlow — Handles power rankings presentation (Global & Server isolated)
 */
class LeaderboardFlow extends BotFlow {
  constructor() {
    super({
      name: 'leaderboard',
      isSessionBound: false,
    });
  }

  async handle(context) {
    const game = (context.payload?.game || context.payload?.gameType || 'ALL').toUpperCase();
    const viewMode = context.payload?.viewMode || (context.payload?.scope === 'GLOBAL' ? 'GLOBAL' : (context.payload?.scope === 'SERVER' ? 'SERVER' : (context.guildId ? 'SERVER' : 'GLOBAL')));
    const guildId = context.guildId;
    const username = context.metadata?.username || 'Gladiator';
    const page = Math.max(1, parseInt(context.payload?.page || 1, 10));
    const pageSize = 10;

    let entries = [];
    let totalCount = 0;
    const scope = viewMode;

    try {
      if (viewMode === 'GLOBAL') {
        const rawGlobal = await getGlobalWebsiteLeaderboard(game, 200);
        totalCount = (rawGlobal || []).length;
        const pagedGlobal = (rawGlobal || []).slice((page - 1) * pageSize, page * pageSize);
        entries = pagedGlobal.map((r, i) => ({
          rank: (page - 1) * pageSize + i + 1,
          username: r.username || 'Gladiator',
          elo: r.elo || 1200,
          wins: r.wins || 0,
          losses: r.losses || 0,
          xp: r.xp || 0,
          isCaller: r.username === username,
        }));
      } else {
        const rawServer = guildId ? await getServerLeaderboard(guildId, game, 200) : [];
        totalCount = (rawServer || []).length;
        const pagedServer = (rawServer || []).slice((page - 1) * pageSize, page * pageSize);
        entries = pagedServer.map((r, i) => ({
          rank: (page - 1) * pageSize + i + 1,
          username: r.username || 'Gladiator',
          elo: r.serverElo || 1200,
          wins: r.wins || 0,
          losses: r.losses || 0,
          xp: (r.wins || 0) * 100,
          isCaller: r.username === username,
        }));
      }
    } catch (err) {
      console.warn('[LeaderboardFlow] Data fetch notice:', err.message);
    }

    const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));

    const vm = new LeaderboardViewModel({
      title: scope === 'GLOBAL' ? `Global Leaderboard • [${game}]` : `Server Leaderboard • [${game}]`,
      scopeName: scope === 'GLOBAL' ? 'Global Base' : 'Server',
      game,
      scope,
      entries,
      page,
      totalPages,
    });

    return ApplicationResult.success({
      flow: this.name,
      state: 'view',
      viewModel: vm,
      metadata: {
        game,
        scope,
        entryCount: entries.length,
        totalCount,
        page,
        totalPages,
      },
    });
  }
}

module.exports = LeaderboardFlow;

