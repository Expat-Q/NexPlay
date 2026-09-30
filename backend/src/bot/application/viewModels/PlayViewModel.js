/**
 * Platform-Agnostic Play & Game Selection View Model
 * Pure data representation of game catalog selection for practice & live arenas.
 */
class PlayViewModel {
  /**
   * @param {Object} params
   * @param {Array<{ id: string, label: string, name: string, description: string, emoji: string, activePlayers: number, available: boolean }>} [params.games=[]]
   * @param {Object} [params.selectedGame=null]
   * @param {Object} [params.navigation={ back: true, home: true }]
   * @param {string} [params.appUrl='https://www.nexplaygame.xyz']
   */
  constructor({
    games = [],
    selectedGame = null,
    navigation = { back: true, home: true },
    appUrl = 'https://www.nexplaygame.xyz',
  } = {}) {
    this.type = 'play';
    this.games = Array.isArray(games) ? games : [];
    this.selectedGame = selectedGame || null;
    this.navigation = navigation;
    this.appUrl = appUrl;
  }

  toJSON() {
    return {
      type: this.type,
      games: this.games,
      selectedGame: this.selectedGame,
      navigation: this.navigation,
      appUrl: this.appUrl,
    };
  }
}

module.exports = PlayViewModel;
