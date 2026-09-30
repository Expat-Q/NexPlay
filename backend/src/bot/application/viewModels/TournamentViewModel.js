/**
 * TournamentViewModel - Platform-agnostic View Model for NexPlay Tournaments
 * Pure data contract with no Discord/Telegram SDK or Mongo-specific presentation logic.
 */
class TournamentViewModel {
  /**
   * @param {Object} [params]
   * @param {string} [params.viewState='browse'] - 'browse' | 'details' | 'bracket' | 'create' | 'configure' | 'confirm' | 'created' | 'joined' | 'completed' | 'cancelled' | 'error'
   * @param {string} [params.tournamentId]
   * @param {string} [params.id]
   * @param {string} [params.title]
   * @param {string} [params.name]
   * @param {string} [params.game] - e.g. 'CHESS', 'CHECKERS', 'LUDO'
   * @param {string} [params.gameType]
   * @param {string} [params.gameKey]
   * @param {string} [params.format='Single Elimination']
   * @param {string} [params.mode='SINGLE_ELIMINATION']
   * @param {string} [params.status='REGISTRATION_OPEN']
   * @param {string} [params.prizePool='Free (XP & Role Rewards)']
   * @param {string|number} [params.entryFee=0]
   * @param {number} [params.maxPlayers=16]
   * @param {number} [params.maxParticipants]
   * @param {number} [params.minPlayers=8]
   * @param {Array<Object>} [params.participants=[]]
   * @param {Array<Object>} [params.rounds=[]]
   * @param {Array<Object>} [params.matches=[]]
   * @param {Object} [params.bracket=null]
   * @param {string} [params.guildId=null]
   * @param {string} [params.hostUsername=null]
   * @param {string} [params.createdBy=null]
   * @param {Date|string} [params.startTime=null]
   * @param {Date|string} [params.startsAt=null]
   * @param {Date|string} [params.endsAt=null]
   * @param {string} [params.winnerUsername=null]
   * @param {Object} [params.champion=null]
   * @param {boolean} [params.isNftGated=false]
   * @param {string} [params.contractAddress='']
   * @param {string} [params.openSeaUrl='']
   * @param {boolean} [params.isDiscordGated=false]
   * @param {string} [params.discordServerId='']
   * @param {string} [params.appUrl='https://www.nexplaygame.xyz']
   * @param {Array<Object>} [params.tournaments=[]] - List of tournaments for browse view
   * @param {Object} [params.user] - User-specific context and eligibility
   * @param {Array<string>} [params.actions=[]]
   * @param {string} [params.message='']
   */
  constructor({
    viewState = null,
    tournamentId = null,
    id = null,
    title = null,
    name = null,
    game = 'CHESS',
    gameType = null,
    gameKey = null,
    format = 'Single Elimination',
    mode = 'SINGLE_ELIMINATION',
    status = 'REGISTRATION_OPEN',
    prizePool = 'Free (XP & Role Rewards)',
    entryFee = 0,
    maxPlayers = 16,
    maxParticipants = null,
    minPlayers = 8,
    participants = [],
    rounds = [],
    matches = [],
    bracket = null,
    guildId = null,
    hostUsername = null,
    createdBy = null,
    startTime = null,
    startsAt = null,
    endsAt = null,
    winnerUsername = null,
    champion = null,
    isNftGated = false,
    contractAddress = '',
    openSeaUrl = '',
    isDiscordGated = false,
    discordServerId = '',
    appUrl = 'https://www.nexplaygame.xyz',
    tournaments = [],
    user = null,
    actions = [],
    message = '',
  } = {}) {
    this.type = 'tournament';
    this.viewState = viewState || (tournaments && tournaments.length > 0 ? 'browse' : (tournamentId || title || name ? 'details' : 'browse'));
    this.tournamentId = tournamentId || id || (tournaments[0]?.id) || 't_general';
    this.id = this.tournamentId;
    this.title = title || name || 'NexPlay Championship';
    this.name = this.title;
    
    const resolvedGame = (gameType || game || 'CHESS').toUpperCase();
    this.game = resolvedGame;
    this.gameType = resolvedGame;
    this.gameKey = gameKey || resolvedGame.toLowerCase();

    this.format = format;
    this.mode = mode;
    this.status = status;
    this.prizePool = typeof prizePool === 'number' ? `${prizePool} USDC` : prizePool;
    this.entryFee = entryFee;
    this.maxPlayers = Number(maxParticipants || maxPlayers || 16);
    this.maxParticipants = this.maxPlayers;
    this.minPlayers = Number(minPlayers || 8);
    this.participants = Array.isArray(participants) ? participants : [];
    this.currentParticipantCount = this.participants.length;
    this.participantCount = this.currentParticipantCount;
    this.currentPlayers = this.currentParticipantCount;

    this.rounds = Array.isArray(rounds) ? rounds : [];
    this.matches = Array.isArray(matches) ? matches : [];
    this.bracket = bracket || {
      totalRounds: this.rounds.length || Math.ceil(Math.log2(Math.max(2, this.maxPlayers))),
      currentRound: 1,
      rounds: this.rounds,
      matches: this.matches,
    };

    this.guildId = guildId;
    this.hostUsername = hostUsername || createdBy || 'Community Founder';
    this.createdBy = this.hostUsername;
    this.startTime = startTime || startsAt || null;
    this.startsAt = this.startTime;
    this.endsAt = endsAt;
    this.winnerUsername = winnerUsername || champion?.username || null;
    this.champion = champion || (this.winnerUsername ? { username: this.winnerUsername } : null);

    this.isNftGated = Boolean(isNftGated);
    this.contractAddress = contractAddress || '';
    this.openSeaUrl = openSeaUrl || '';
    this.isDiscordGated = Boolean(isDiscordGated);
    this.discordServerId = discordServerId || '';
    this.appUrl = appUrl;

    this.tournaments = Array.isArray(tournaments) ? tournaments : [];
    this.user = user || {
      isParticipant: false,
      canJoin: this.isOpen,
      canLeave: false,
      canManage: false,
      eligibility: {
        isEligible: true,
        reason: 'Eligible to enter',
        verificationStatus: 'verified',
      },
    };

    this.actions = Array.isArray(actions) && actions.length > 0
      ? actions
      : this._deriveDefaultActions();
    this.message = message;
  }

  get isFull() {
    return this.currentParticipantCount >= this.maxPlayers || this.status === 'FULL';
  }

  get isOpen() {
    return (
      (this.status === 'REGISTRATION_OPEN' || this.status === 'UPCOMING' || this.status === 'OPEN') &&
      !this.isFull
    );
  }

  get isCompleted() {
    return this.status === 'COMPLETED' || Boolean(this.winnerUsername);
  }

  get isDraft() {
    return this.status === 'DRAFT';
  }

  get tournament() {
    return {
      id: this.tournamentId,
      name: this.title,
      title: this.title,
      game: this.game,
      gameType: this.gameType,
      gameKey: this.gameKey,
      status: this.status,
      participantCount: this.currentParticipantCount,
      maxParticipants: this.maxPlayers,
      maxPlayers: this.maxPlayers,
      startsAt: this.startTime,
      startTime: this.startTime,
      endsAt: this.endsAt,
      creator: this.hostUsername,
      createdBy: this.createdBy,
      guildId: this.guildId,
      isNftGated: this.isNftGated,
      contractAddress: this.contractAddress,
      openSeaUrl: this.openSeaUrl,
      prizePool: this.prizePool,
      entryFee: this.entryFee,
      format: this.format,
      mode: this.mode,
      gatingSummary: this.isNftGated
        ? `NFT Gated (${this.contractAddress ? this.contractAddress.slice(0, 6) + '...' : 'Collection'})`
        : 'Open to All Community Members',
    };
  }

  _deriveDefaultActions() {
    const act = [];
    if (this.viewState === 'browse') {
      act.push('VIEW_DETAILS', 'CREATE_TOURNAMENT', 'HOME', 'REFRESH');
    } else if (this.viewState === 'details') {
      if (this.user?.canJoin) act.push('JOIN');
      if (this.user?.canLeave) act.push('LEAVE');
      act.push('BRACKET', 'OPEN_MINIAPP', 'BACK', 'HOME');
    } else if (this.viewState === 'bracket') {
      act.push('DETAILS', 'OPEN_MINIAPP', 'BACK', 'HOME');
    } else if (this.viewState === 'create' || this.viewState === 'configure') {
      act.push('CONFIRM', 'CANCEL', 'BACK');
    } else {
      act.push('DETAILS', 'HOME', 'REFRESH');
    }
    return act;
  }

  toJSON() {
    return {
      viewState: this.viewState,
      tournamentId: this.tournamentId,
      id: this.id,
      title: this.title,
      name: this.name,
      game: this.game,
      gameType: this.gameType,
      gameKey: this.gameKey,
      format: this.format,
      mode: this.mode,
      status: this.status,
      prizePool: this.prizePool,
      entryFee: this.entryFee,
      maxPlayers: this.maxPlayers,
      maxParticipants: this.maxParticipants,
      minPlayers: this.minPlayers,
      currentParticipantCount: this.currentParticipantCount,
      participantCount: this.participantCount,
      participants: this.participants,
      rounds: this.rounds,
      matches: this.matches,
      bracket: this.bracket,
      guildId: this.guildId,
      hostUsername: this.hostUsername,
      createdBy: this.createdBy,
      startTime: this.startTime,
      startsAt: this.startsAt,
      endsAt: this.endsAt,
      winnerUsername: this.winnerUsername,
      champion: this.champion,
      isNftGated: this.isNftGated,
      contractAddress: this.contractAddress,
      openSeaUrl: this.openSeaUrl,
      isDiscordGated: this.isDiscordGated,
      discordServerId: this.discordServerId,
      appUrl: this.appUrl,
      tournaments: this.tournaments,
      user: this.user,
      tournament: this.tournament,
      actions: this.actions,
      message: this.message,
      isFull: this.isFull,
      isOpen: this.isOpen,
      isCompleted: this.isCompleted,
    };
  }
}

module.exports = TournamentViewModel;
