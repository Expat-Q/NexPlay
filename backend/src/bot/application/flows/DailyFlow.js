const { BotFlow, ApplicationResult } = require('./BotFlow');
const DailyViewModel = require('../viewModels/DailyViewModel');
const ProgressionService = require('../../../services/ProgressionService');

/**
 * DailyFlow — Handles daily login streak rewards & check-in processing
 */
class DailyFlow extends BotFlow {
  /**
   * @param {Object} [options]
   * @param {Object} [options.progressionService]
   * @param {Object} [options.userService]
   */
  constructor({ progressionService = null, userService = null } = {}) {
    super({
      name: 'daily',
      isSessionBound: false,
    });
    this.progressionService = progressionService;
    this.userService = userService;
  }

  async handle(context) {
    const username = context.metadata?.username || 'Gladiator';
    let linkedUser = context.userId ? { id: context.userId, username } : null;

    try {
      if (context.userId) {
        const UserService = this.userService || require('../../../services/UserService');
        const found = await UserService.findById(context.userId);
        if (found) linkedUser = found;
      } else if (context.platform === 'discord' && context.platformUserId) {
        const { getLinkedNexPlayUser } = require('../../../discord/gatingEngine');
        linkedUser = await getLinkedNexPlayUser(context.platformUserId, username);
      }
    } catch (err) {
      console.warn('[DailyFlow] User checkin lookup warning:', err.message);
    }

    if (!linkedUser) {
      const vm = new DailyViewModel({
        userId: context.platformUserId || 'guest',
        username,
        success: false,
        canCheckIn: false,
        message: 'You must link your NexPlay account to claim daily streak rewards.',
      });

      return ApplicationResult.success({
        flow: this.name,
        state: 'unlinked',
        viewModel: vm,
        metadata: { isLinked: false },
      });
    }

    try {
      const Progression = this.progressionService || require('../../../services/ProgressionService');
      const checkInResult = await Progression.handleDailyCheckIn(linkedUser.id);
      const vm = new DailyViewModel({
        userId: linkedUser.id,
        username: linkedUser.displayName || linkedUser.username || username,
        success: checkInResult.success,
        rewardXp: 50,
        currentStreak: checkInResult.currentStreak || 1,
        longestStreak: checkInResult.longestStreak || 1,
        nextCheckInHours: checkInResult.nextCheckInHours || 20,
        canCheckIn: checkInResult.success,
        message: checkInResult.message || (checkInResult.success ? 'Daily reward claimed!' : 'Daily check-in on cooldown.'),
      });

      const effects = checkInResult.success
        ? [{ type: 'AWARD_XP', payload: { userId: linkedUser.id, xp: 50, streak: checkInResult.currentStreak } }]
        : [];

      return ApplicationResult.success({
        flow: this.name,
        state: checkInResult.success ? 'claimed' : 'cooldown',
        viewModel: vm,
        effects,
        metadata: {
          isLinked: true,
          streak: checkInResult.currentStreak,
        },
      });
    } catch (checkInErr) {
      const vm = new DailyViewModel({
        userId: linkedUser.id,
        username,
        success: false,
        message: checkInErr.message || 'Failed to claim daily reward. Please try again.',
      });

      return ApplicationResult.success({
        flow: this.name,
        state: 'error',
        viewModel: vm,
      });
    }
  }
}

module.exports = DailyFlow;
