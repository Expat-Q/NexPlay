/**
 * ProfileViewModel - Platform-agnostic view model for User Profiles
 * Pure data contract with no Discord/Telegram or DB dependencies.
 */
class ProfileViewModel {
  /**
   * @param {Object} data
   * @param {string} data.userId
   * @param {string} data.username
   * @param {string} [data.displayName]
   * @param {string} [data.avatarUrl]
   * @param {number} [data.level=1]
   * @param {number} [data.xp=0]
   * @param {number} [data.xpToNextLevel=100]
   * @param {number} [data.currentStreak=0]
   * @param {string} [data.walletAddress=null]
   * @param {boolean} [data.isWalletLinked=false]
   * @param {Object} [data.stats={}]
   * @param {number} [data.stats.totalGames=0]
   * @param {number} [data.stats.wins=0]
   * @param {number} [data.stats.losses=0]
   * @param {number} [data.stats.draws=0]
   * @param {number} [data.stats.winRate=0]
   * @param {Object} [data.serverStats=null]
   * @param {string} [data.serverStats.guildName]
   * @param {number} [data.serverStats.rating=1000]
   * @param {number} [data.serverStats.rank]
   * @param {Array<string>} [data.badges=[]]
   */
  constructor({
    userId,
    username,
    displayName = null,
    avatarUrl = null,
    level = 1,
    xp = 0,
    xpToNextLevel = 100,
    currentStreak = 0,
    walletAddress = null,
    isWalletLinked = false,
    stats = {},
    serverStats = null,
    badges = [],
  }) {
    this.type = 'profile';
    this.userId = userId;
    this.username = username;
    this.displayName = displayName || username;
    this.avatarUrl = avatarUrl;
    this.level = level;
    this.xp = xp;
    this.xpToNextLevel = xpToNextLevel;
    this.currentStreak = currentStreak;
    this.walletAddress = walletAddress;
    this.isWalletLinked = isWalletLinked || !!walletAddress;
    this.stats = {
      totalGames: stats.totalGames || 0,
      wins: stats.wins || 0,
      losses: stats.losses || 0,
      draws: stats.draws || 0,
      winRate: stats.winRate || (stats.totalGames ? Math.round((stats.wins / stats.totalGames) * 100) : 0),
    };
    this.serverStats = serverStats ? {
      guildName: serverStats.guildName || 'Server',
      rating: serverStats.rating || 1000,
      rank: serverStats.rank || null,
      wins: serverStats.wins || 0,
      losses: serverStats.losses || 0,
    } : null;
    this.badges = badges;
  }

  get truncatedWallet() {
    if (!this.walletAddress) return 'Not Linked';
    if (this.walletAddress.length < 10) return this.walletAddress;
    return `${this.walletAddress.slice(0, 6)}...${this.walletAddress.slice(-4)}`;
  }

  toJSON() {
    return {
      userId: this.userId,
      username: this.username,
      displayName: this.displayName,
      avatarUrl: this.avatarUrl,
      level: this.level,
      xp: this.xp,
      xpToNextLevel: this.xpToNextLevel,
      currentStreak: this.currentStreak,
      walletAddress: this.walletAddress,
      isWalletLinked: this.isWalletLinked,
      truncatedWallet: this.truncatedWallet,
      stats: this.stats,
      serverStats: this.serverStats,
      badges: this.badges,
    };
  }
}

module.exports = ProfileViewModel;
