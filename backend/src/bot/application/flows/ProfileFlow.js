const { BotFlow, ApplicationResult } = require('./BotFlow');
const ProfileViewModel = require('../viewModels/ProfileViewModel');
const { getDatabase } = require('../../../config/database.config');

/**
 * ProfileFlow — Handles player stats, server-specific ratings, and progression profile
 */
class ProfileFlow extends BotFlow {
  /**
   * @param {Object} [options]
   * @param {Object} [options.userService]
   */
  constructor({ userService = null } = {}) {
    super({
      name: 'profile',
      isSessionBound: false,
    });
    this.userService = userService;
  }

  async handle(context) {
    const targetUserId = context.payload?.user || context.payload?.userId || context.userId || context.platformUserId;
    const username = context.metadata?.username || context.payload?.username || 'Gladiator';
    let userRecord = null;

    try {
      const UserService = this.userService || require('../../../services/UserService');
      if (context.userId) {
        userRecord = await UserService.findById(context.userId);
      }

      if (!userRecord && context.platform === 'discord' && context.platformUserId) {
        const { getLinkedNexPlayUser } = require('../../../discord/gatingEngine');
        userRecord = await getLinkedNexPlayUser(
          context.payload?.user || context.platformUserId,
          username
        );
      }
    } catch (err) {
      console.warn('[ProfileFlow] User resolution notice:', err.message);
    }

    const isLinked = Boolean(userRecord);
    const resolvedUsername = userRecord?.displayName || userRecord?.username || username;
    const level = userRecord?.level || userRecord?.profile?.level || 1;
    const xp = userRecord?.xp || userRecord?.profile?.xp || 0;
    const wins = userRecord?.profile?.wins || userRecord?.wins || 0;
    const losses = userRecord?.profile?.losses || userRecord?.losses || 0;
    const totalGames = wins + losses;
    const winRate = totalGames > 0 ? Number(((wins / totalGames) * 100).toFixed(1)) : 0;
    const elo = userRecord?.profile?.elo || userRecord?.elo || 1200;
    const walletAddress = userRecord?.wallet || userRecord?.wallets?.[0]?.address || null;
    const appUrl = process.env.FRONTEND_URL || process.env.NEXT_PUBLIC_APP_URL || 'https://www.nexplaygame.xyz';

    const vm = new ProfileViewModel({
      userId: userRecord?.id || targetUserId || 'u_guest',
      username: resolvedUsername,
      displayName: resolvedUsername,
      walletAddress,
      isWalletLinked: isLinked,
      level,
      xp,
      currentStreak: userRecord?.profile?.currentStreak || userRecord?.currentStreak || 0,
      stats: {
        totalGames,
        wins,
        losses,
        winRate,
      },
      serverStats: {
        rating: typeof elo === 'number' ? elo : (elo.chess || 1200),
      },
      globalRank: 1,
      appUrl,
    });

    return ApplicationResult.success({
      flow: this.name,
      state: 'idle',
      viewModel: vm,
      metadata: {
        isLinked,
        totalGames,
      },
    });
  }
}

module.exports = ProfileFlow;
