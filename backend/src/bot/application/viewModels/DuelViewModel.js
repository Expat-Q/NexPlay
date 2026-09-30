/**
 * Platform-Agnostic 1v1 Duel Challenge View Model
 * Pure data representation of challenge creation, acceptance, and conclusion.
 */
class DuelViewModel {
  /**
   * @param {Object} params
   * @param {string} [params.duelId]
   * @param {string} [params.battleId]
   * @param {Object|string} [params.challenger]
   * @param {string} [params.challengerId]
   * @param {string} [params.challengerUsername]
   * @param {Object|string} [params.challenged]
   * @param {string} [params.opponentId]
   * @param {string} [params.opponentUsername]
   * @param {string} [params.game]
   * @param {string} [params.gameType='CHESS']
   * @param {string} [params.wager='0 XP']
   * @param {string} [params.timeControl='RAPID (10m)']
   * @param {number} [params.timeLimitSecs=600]
   * @param {'PENDING'|'ACCEPTED'|'DECLINED'|'EXPIRED'|'STARTED'|'COMPLETED'|'CANCELLED'} [params.status='PENDING']
   * @param {string} [params.roomId]
   * @param {string} [params.p1Url]
   * @param {string} [params.p2Url]
   * @param {Date|string} [params.expiresAt]
   * @param {Object} [params.result] - Result outcome details if completed
   */
  constructor({
    duelId = null,
    battleId = null,
    challenger = null,
    challengerId = null,
    challengerUsername = 'Challenger',
    challenged = null,
    opponentId = null,
    opponentUsername = 'Opponent',
    game = null,
    gameType = 'CHESS',
    wager = '0 XP',
    timeControl = 'RAPID (10m)',
    timeLimitSecs = 600,
    status = 'PENDING',
    roomId = null,
    p1Url = null,
    p2Url = null,
    expiresAt = null,
    result = null,
  } = {}) {
    this.type = 'duel';
    this.duelId = duelId || battleId || `duel_${Date.now()}`;
    this.battleId = this.duelId;

    if (challenger && typeof challenger === 'object') {
      this.challenger = {
        userId: challenger.userId || challenger.id || challengerId,
        username: challenger.username || challengerUsername,
      };
    } else {
      this.challenger = {
        userId: challengerId,
        username: challengerUsername,
      };
    }

    if (challenged && typeof challenged === 'object') {
      this.challenged = {
        userId: challenged.userId || challenged.id || opponentId,
        username: challenged.username || opponentUsername,
      };
    } else {
      this.challenged = {
        userId: opponentId,
        username: opponentUsername,
      };
    }

    this.challengerId = this.challenger.userId;
    this.challengerUsername = this.challenger.username;
    this.opponentId = this.challenged.userId;
    this.opponentUsername = this.challenged.username;

    this.game = (game || gameType || 'CHESS').toUpperCase();
    this.gameType = this.game;
    this.wager = wager;
    this.timeControl = timeControl;
    this.timeLimitSecs = Number(timeLimitSecs) || 600;
    this.status = (status || 'PENDING').toUpperCase();
    this.roomId = roomId;
    this.p1Url = p1Url;
    this.p2Url = p2Url;
    this.expiresAt = expiresAt ? (expiresAt instanceof Date ? expiresAt.toISOString() : expiresAt) : null;
    this.result = result;
  }

  get isPending() {
    return this.status === 'PENDING';
  }

  get isAccepted() {
    return this.status === 'ACCEPTED' || this.status === 'STARTED';
  }

  get isDeclined() {
    return this.status === 'DECLINED' || this.status === 'CANCELLED';
  }

  get isExpired() {
    return this.status === 'EXPIRED';
  }

  toJSON() {
    return {
      duelId: this.duelId,
      battleId: this.battleId,
      challenger: this.challenger,
      challenged: this.challenged,
      challengerId: this.challengerId,
      challengerUsername: this.challengerUsername,
      opponentId: this.opponentId,
      opponentUsername: this.opponentUsername,
      game: this.game,
      gameType: this.gameType,
      wager: this.wager,
      timeControl: this.timeControl,
      timeLimitSecs: this.timeLimitSecs,
      status: this.status,
      roomId: this.roomId,
      p1Url: this.p1Url,
      p2Url: this.p2Url,
      expiresAt: this.expiresAt,
      result: this.result,
      isPending: this.isPending,
      isAccepted: this.isAccepted,
      isDeclined: this.isDeclined,
      isExpired: this.isExpired,
    };
  }
}

module.exports = DuelViewModel;
