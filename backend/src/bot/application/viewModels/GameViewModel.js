/**
 * Platform-Agnostic Game & Arena View Model
 * Pure data representation of game catalog, modes, and matchmaking status.
 */
class GameViewModel {
  /**
   * @param {Object} params
   * @param {string} [params.gameId]
   * @param {string} [params.gameKey='chess'] - 'chess', 'checkers', 'ludo'
   * @param {string} [params.title='Chess Masters'] - Formatted name
   * @param {string} [params.description='']
   * @param {string} [params.category='BOARD']
   * @param {'PRACTICE'|'RANKED'|'LIVE'|'TOURNAMENT'} [params.mode='RANKED']
   * @param {number} [params.minPlayers=2]
   * @param {number} [params.maxPlayers=2]
   * @param {string} [params.iconUrl=null]
   * @param {number} [params.activeQueueCount=0]
   * @param {number} [params.activeRoomsCount=0]
   * @param {string} [params.matchUrl=null]
   * @param {string} [params.timeControl='RAPID (10m)']
   */
  constructor({
    gameId = null,
    gameKey = 'chess',
    title = 'Chess Masters',
    description = '',
    category = 'BOARD',
    mode = 'RANKED',
    minPlayers = 2,
    maxPlayers = 2,
    iconUrl = null,
    activeQueueCount = 0,
    activeRoomsCount = 0,
    matchUrl = null,
    timeControl = 'RAPID (10m)',
  } = {}) {
    this.type = 'game';
    this.gameId = gameId || gameKey.toLowerCase();
    this.gameKey = (gameKey || this.gameId).toLowerCase();
    this.title = title;
    this.description = description;
    this.category = category;
    this.mode = mode.toUpperCase();
    this.minPlayers = Number(minPlayers) || 2;
    this.maxPlayers = Number(maxPlayers) || 2;
    this.iconUrl = iconUrl;
    this.activeQueueCount = Number(activeQueueCount) || 0;
    this.activeRoomsCount = Number(activeRoomsCount) || this.activeQueueCount;
    this.matchUrl = matchUrl;
    this.timeControl = timeControl;
  }

  toJSON() {
    return {
      gameId: this.gameId,
      gameKey: this.gameKey,
      title: this.title,
      description: this.description,
      category: this.category,
      mode: this.mode,
      minPlayers: this.minPlayers,
      maxPlayers: this.maxPlayers,
      iconUrl: this.iconUrl,
      activeQueueCount: this.activeQueueCount,
      activeRoomsCount: this.activeRoomsCount,
      matchUrl: this.matchUrl,
      timeControl: this.timeControl,
    };
  }
}

module.exports = GameViewModel;
