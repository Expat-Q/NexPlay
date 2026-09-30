/**
 * DailyViewModel - Platform-agnostic view model for Daily Check-ins / Streaks
 * Pure data contract with no Discord/Telegram or DB dependencies.
 */
class DailyViewModel {
  /**
   * @param {Object} data
   * @param {string} data.userId
   * @param {string} data.username
   * @param {boolean} data.success - Whether today's checkin was processed or viewed
   * @param {number} [data.currentStreak=1]
   * @param {number} [data.longestStreak=1]
   * @param {number} [data.rewardXp=50]
   * @param {boolean} [data.canCheckIn=true]
   * @param {number} [data.nextCheckInHours=0]
   * @param {string} [data.message]
   * @param {Array<{day: number, xp: number, claimed: boolean, isCurrent: boolean}>} [data.streakSchedule=[]]
   */
  constructor({
    userId,
    username,
    success = true,
    currentStreak = 1,
    longestStreak = 1,
    rewardXp = 50,
    canCheckIn = true,
    nextCheckInHours = 0,
    message = null,
    streakSchedule = [],
  }) {
    this.type = 'daily';
    this.userId = userId;
    this.username = username;
    this.success = success;
    this.currentStreak = currentStreak;
    this.longestStreak = longestStreak;
    this.rewardXp = rewardXp;
    this.canCheckIn = canCheckIn;
    this.nextCheckInHours = nextCheckInHours;
    this.message = message;
    this.streakSchedule = streakSchedule;
  }

  toJSON() {
    return {
      userId: this.userId,
      username: this.username,
      success: this.success,
      currentStreak: this.currentStreak,
      longestStreak: this.longestStreak,
      rewardXp: this.rewardXp,
      canCheckIn: this.canCheckIn,
      nextCheckInHours: this.nextCheckInHours,
      message: this.message,
      streakSchedule: this.streakSchedule,
    };
  }
}

module.exports = DailyViewModel;
