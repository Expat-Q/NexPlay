/**
 * Platform-Agnostic Matchmaking View Model
 * Pure serializable data representation of live queue and match found states.
 * Contains ZERO Discord, Telegram, or database objects.
 */
class MatchmakingViewModel {
  /**
   * @param {Object} params
   * @param {'idle'|'select_game'|'confirm'|'joining_queue'|'queued'|'match_found'|'starting_match'|'matched'|'cancelled'|'expired'|'failed'} [params.state='idle']
   * @param {string} [params.game='CHESS']
   * @param {string} [params.gameKey='chess']
   * @param {string} [params.title='Chess Masters']
   * @param {number} [params.queuePosition=1]
   * @param {string} [params.estimatedWait='~30s']
   * @param {Object} [params.opponent=null]
   * @param {Object} [params.battle=null]
   * @param {string} [params.matchUrl=null]
   * @param {string[]} [params.actions=[]]
   * @param {string} [params.message='']
   * @param {number|Date} [params.joinedAt=null]
   * @param {string} [params.timeControl='RAPID (10m)']
   * @param {string} [params.guildId=null]
   * @param {string} [params.channelId=null]
   */
  constructor({
    state = 'idle',
    game = 'CHESS',
    gameKey = null,
    title = null,
    queuePosition = 1,
    estimatedWait = '~30s',
    opponent = null,
    battle = null,
    matchUrl = null,
    actions = [],
    message = '',
    joinedAt = null,
    timeControl = 'RAPID (10m)',
    guildId = null,
    channelId = null,
  } = {}) {
    this.type = 'matchmaking';
    this.state = state;
    this.game = (game || 'CHESS').toUpperCase();
    this.gameKey = (gameKey || this.game).toLowerCase();
    this.title = title || (this.gameKey === 'chess' ? 'Chess Masters' : (this.gameKey === 'checkers' ? 'Checkers Royale' : 'Ludo Party'));
    this.queuePosition = Number(queuePosition) || 1;
    this.estimatedWait = estimatedWait || '~30s';
    this.opponent = opponent || null;
    this.battle = battle || null;
    this.matchUrl = matchUrl || null;
    this.actions = Array.isArray(actions) && actions.length > 0 ? actions : this._defaultActionsForState(state);
    this.message = message || '';
    this.joinedAt = joinedAt || Date.now();
    this.timeControl = timeControl || 'RAPID (10m)';
    this.guildId = guildId || null;
    this.channelId = channelId || null;
  }

  _defaultActionsForState(state) {
    switch (state) {
      case 'idle':
      case 'select_game':
        return ['SELECT_GAME', 'HOME'];
      case 'confirm':
        return ['JOIN_QUEUE', 'CANCEL', 'HOME'];
      case 'joining_queue':
      case 'queued':
        return ['REFRESH_QUEUE', 'CANCEL_QUEUE', 'HOME'];
      case 'match_found':
      case 'matched':
      case 'starting_match':
        return ['OPEN_MATCH', 'VIEW_PROFILE', 'HOME'];
      case 'cancelled':
      case 'expired':
      case 'failed':
        return ['START_MATCHMAKING', 'HOME'];
      default:
        return ['HOME'];
    }
  }

  get isMatched() {
    return this.state === 'match_found' || this.state === 'matched' || this.state === 'starting_match';
  }

  get isQueued() {
    return this.state === 'queued' || this.state === 'joining_queue';
  }

  get isTerminal() {
    return this.state === 'cancelled' || this.state === 'expired' || this.state === 'failed';
  }

  toJSON() {
    return {
      type: this.type,
      state: this.state,
      game: this.game,
      gameKey: this.gameKey,
      title: this.title,
      queuePosition: this.queuePosition,
      estimatedWait: this.estimatedWait,
      opponent: this.opponent,
      battle: this.battle,
      matchUrl: this.matchUrl,
      actions: this.actions,
      message: this.message,
      joinedAt: this.joinedAt,
      timeControl: this.timeControl,
      guildId: this.guildId,
      channelId: this.channelId,
      isMatched: this.isMatched,
      isQueued: this.isQueued,
      isTerminal: this.isTerminal,
    };
  }
}

module.exports = MatchmakingViewModel;
