/**
 * Platform-Agnostic Home View Model
 * Pure data representation of the NexPlay user home dashboard.
 */
class HomeViewModel {
  /**
   * @param {Object} params
   * @param {string} [params.username='Gladiator']
   * @param {boolean} [params.isLinked=false]
   * @param {number} [params.level=1]
   * @param {number} [params.xp=0]
   * @param {number} [params.currentStreak=0]
   * @param {boolean} [params.canCheckInToday=true]
   * @param {Array<{ id: string, name: string, activePlayers: number }>} [params.featuredGames=[]]
   * @param {Array<{ id: string, title: string, gameType: string, prizePool: string, status: string }>} [params.activeTournaments=[]]
   * @param {Array<{ id: string, gameType: string, opponent: string, status: string, roomId: string }>} [params.pendingMatches=[]]
   * @param {Object} [params.userQuickStats=null]
   * @param {string} [params.appUrl='https://www.nexplaygame.xyz']
   */
  constructor({
    username = 'Gladiator',
    isLinked = false,
    level = 1,
    xp = 0,
    currentStreak = 0,
    canCheckInToday = true,
    elo = { chess: 1200, checkers: 1200, ludo: 1200 },
    actions = [],
    sections = [],
    featuredGames = [],
    activeTournaments = [],
    pendingMatches = [],
    userQuickStats = null,
    appUrl = 'https://www.nexplaygame.xyz',
  } = {}) {
    this.type = 'home';
    this.username = username;
    this.isLinked = Boolean(isLinked);
    this.level = Number(level) || 1;
    this.xp = Number(xp) || 0;
    this.currentStreak = Number(currentStreak) || 0;
    this.canCheckInToday = Boolean(canCheckInToday);
    this.elo = elo || { chess: 1200, checkers: 1200, ludo: 1200 };
    this.actions = Array.isArray(actions) ? actions : [];
    this.sections = Array.isArray(sections) ? sections : [];
    this.featuredGames = Array.isArray(featuredGames) ? featuredGames : [];
    this.activeTournaments = Array.isArray(activeTournaments) ? activeTournaments : [];
    this.pendingMatches = Array.isArray(pendingMatches) ? pendingMatches : [];
    this.userQuickStats = userQuickStats || {
      level: this.level,
      xp: this.xp,
      currentStreak: this.currentStreak,
      elo: typeof this.elo === 'number' ? this.elo : (this.elo.chess || 1200),
    };
    this.appUrl = appUrl;
  }

  toJSON() {
    return {
      username: this.username,
      isLinked: this.isLinked,
      level: this.level,
      xp: this.xp,
      currentStreak: this.currentStreak,
      canCheckInToday: this.canCheckInToday,
      elo: this.elo,
      actions: this.actions,
      sections: this.sections,
      featuredGames: this.featuredGames,
      activeTournaments: this.activeTournaments,
      pendingMatches: this.pendingMatches,
      userQuickStats: this.userQuickStats,
      appUrl: this.appUrl,
    };
  }
}

module.exports = HomeViewModel;
