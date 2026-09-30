/**
 * LeaderboardViewModel - Platform-agnostic view model for Leaderboards
 * Pure data contract with no Discord/Telegram or DB dependencies.
 */
class LeaderboardViewModel {
  /**
   * @param {Object} data
   * @param {'SERVER' | 'GLOBAL'} [data.scope='SERVER']
   * @param {string} [data.scopeName='Global']
   * @param {string} [data.game='all']
   * @param {'RATING' | 'XP' | 'STREAK' | 'WINS'} [data.metric='RATING']
   * @param {Array<{rank: number, userId: string, username: string, value: number | string, level?: number, avatarUrl?: string}>} [data.entries=[]]
   * @param {Object} [data.userEntry=null]
   * @param {number} [data.page=1]
   * @param {number} [data.totalPages=1]
   */
  constructor({
    scope = 'SERVER',
    scopeName = 'Global',
    game = 'all',
    metric = 'RATING',
    entries = [],
    userEntry = null,
    page = 1,
    totalPages = 1,
  }) {
    this.type = 'leaderboard';
    this.scope = scope;
    this.scopeName = scopeName;
    this.game = game;
    this.metric = metric;
    this.entries = entries;
    this.userEntry = userEntry;
    this.page = page;
    this.totalPages = totalPages;
  }

  toJSON() {
    return {
      scope: this.scope,
      scopeName: this.scopeName,
      game: this.game,
      metric: this.metric,
      entries: this.entries,
      userEntry: this.userEntry,
      page: this.page,
      totalPages: this.totalPages,
    };
  }
}

module.exports = LeaderboardViewModel;
