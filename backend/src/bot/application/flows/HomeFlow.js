const { BotFlow, ApplicationResult } = require('./BotFlow');
const HomeViewModel = require('../viewModels/HomeViewModel');
const { BotEvents } = require('../../core/BotEvents');
const { getDatabase } = require('../../../config/database.config');

/**
 * Default Curated Featured Games for Home Dashboard
 */
const DEFAULT_FEATURED_GAMES = [
  { id: 'chess', title: 'Chess Masters', desc: 'Tactical AI & Ranked Duels', emoji: '', activePlayers: 142, mode: 'Ranked' },
  { id: 'checkers', title: 'Checkers Royale', desc: '8x8 Jumping & Crown Kings', emoji: '', activePlayers: 89, mode: 'Ranked' },
  { id: 'ludo', title: 'Ludo Superstars', desc: '2-4 Player Roll & Race', emoji: '', activePlayers: 210, mode: 'Party' },
];

/**
 * Standard Home Semantic Actions
 */
const HOME_ACTIONS = [
  { id: 'play', event: BotEvents.OPEN_PLAY, label: 'Play', style: 'primary' },
  { id: 'challenge', event: BotEvents.CREATE_CHALLENGE, label: 'Challenge', style: 'secondary' },
  { id: 'tournaments', event: BotEvents.OPEN_TOURNAMENTS, label: 'Tournaments', style: 'secondary' },
  { id: 'leaderboard', event: BotEvents.OPEN_LEADERBOARD, label: 'Leaderboard', style: 'secondary' },
  { id: 'daily', event: BotEvents.CLAIM_DAILY, label: 'Claim Daily', style: 'success' },
  { id: 'profile', event: BotEvents.OPEN_PROFILE, label: 'Profile', style: 'secondary' },
  { id: 'wallet', event: BotEvents.OPEN_WALLET, label: 'Wallet', style: 'secondary' },
];

/**
 * NexPlay Home Application Flow
 *
 * Orchestrates user resolution, profile data loading, and generation of
 * platform-agnostic HomeViewModel. Does NOT construct Discord Embeds or Telegram Markups.
 */
class HomeFlow extends BotFlow {
  /**
   * @param {Object} [options]
   * @param {Object} [options.userService] - Optional injected UserService
   * @param {Object} [options.progressionService] - Optional injected ProgressionService
   */
  constructor({ userService = null, progressionService = null } = {}) {
    super({
      name: 'home',
      isSessionBound: false,
    });
    this.userService = userService;
    this.progressionService = progressionService;
  }

  /**
   * Resolve user document from database or linked social account
   */
  async _resolveUser(context) {
    try {
      // 1. Direct UserService if injected or required
      const UserService = this.userService || require('../../../services/UserService');
      if (context.userId) {
        const user = await UserService.findById(context.userId);
        if (user) return user;
      }

      // 2. Platform-specific resolution
      if (context.platform === 'discord' && context.platformUserId) {
        const { getLinkedNexPlayUser } = require('../../../discord/gatingEngine');
        const user = await getLinkedNexPlayUser(
          context.platformUserId,
          context.metadata?.username,
          context.metadata?.globalName
        );
        if (user) return user;
      }

      if (context.platform === 'telegram' && context.platformUserId) {
        const db = getDatabase();
        if (db) {
          const tgIdStr = String(context.platformUserId);
          const user = await db.collection('users').findOne({
            $or: [{ telegramId: tgIdStr }, { telegramId: Number(tgIdStr) || 0 }],
          });
          if (user) {
            return await UserService.findById(user.id || user._id);
          }
        }
      }

      return null;
    } catch (err) {
      console.warn('[HomeFlow] User resolution degraded fallback:', err.message);
      return null;
    }
  }

  /**
   * Check if daily login check-in is available
   */
  _canCheckIn(user) {
    if (!user) return true;
    const lastCheckIn = user.profile?.lastCheckIn || user.lastCheckIn;
    if (!lastCheckIn) return true;

    const lastTime = new Date(lastCheckIn).getTime();
    const now = Date.now();
    const hoursElapsed = (now - lastTime) / (1000 * 60 * 60);
    return hoursElapsed >= 20;
  }

  /**
   * Main flow handler
   *
   * @param {import('../../core/InteractionContext').InteractionContext} context
   * @returns {Promise<ApplicationResult>}
   */
  async handle(context) {
    const user = await this._resolveUser(context);

    const isLinked = Boolean(user);
    const username = user?.displayName || user?.username || context.metadata?.username || 'Gladiator';
    const level = user?.level || user?.profile?.level || 1;
    const xp = user?.xp || user?.profile?.xp || 0;
    const currentStreak = user?.currentStreak || user?.profile?.currentStreak || 0;
    const canCheckInToday = this._canCheckIn(user);
    const elo = user?.elo || user?.profile?.elo || { chess: 1200, checkers: 1200, ludo: 1200 };

    const appUrl = process.env.FRONTEND_URL || process.env.NEXT_PUBLIC_APP_URL || 'https://www.nexplaygame.xyz';

    const viewModel = new HomeViewModel({
      username,
      isLinked,
      level,
      xp,
      currentStreak,
      canCheckInToday,
      elo: typeof elo === 'number' ? { chess: elo, checkers: elo, ludo: elo } : elo,
      featuredGames: DEFAULT_FEATURED_GAMES,
      actions: HOME_ACTIONS,
      userQuickStats: {
        level,
        xp,
        currentStreak,
        elo: typeof elo === 'number' ? elo : (elo.chess || 1200),
      },
      appUrl,
    });

    return ApplicationResult.success({
      flow: this.name,
      state: 'idle',
      viewModel,
      metadata: {
        platform: context.platform,
        isLinked,
        resolvedAt: Date.now(),
      },
    });
  }
}

module.exports = HomeFlow;
