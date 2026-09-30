const { v4: uuidv4 } = require('uuid');
const { BotFlow, ApplicationResult } = require('./BotFlow');
const TournamentViewModel = require('../viewModels/TournamentViewModel');
const { FlowDefinition } = require('../../core/SessionStateMachine');
const { BotEvents } = require('../../core/BotEvents');
const {
  ValidationError,
  ForbiddenError,
  NotFoundError,
  ConflictError,
  InvalidInteractionError,
} = require('../../core/BotErrors');
const databaseConfig = require('../../../config/database.config');
const NFTEligibilityService = require('../../../services/NFTEligibilityService');

/**
 * Tournament State Machine Definition
 */
const TournamentFlowDefinition = new FlowDefinition({
  flow: 'tournament',
  initialState: 'idle',
  states: {
    idle: {
      transitions: {
        START: 'create',
        CREATE_TOURNAMENT: 'create',
        OPEN_HOST_TOURNAMENTS: 'create',
        HOST_TOURNAMENTS: 'create',
        HOST_TOURNAMENT: 'create',
        VIEW_DETAILS: 'view_details',
        VIEW_TOURNAMENT_DETAILS: 'view_details',
        VIEW_BRACKET: 'bracket',
        JOIN_TOURNAMENT: 'joined',
        JOIN: 'joined',
        REFRESH: 'idle',
        HOME: 'idle',
        CANCEL: 'cancelled',
      },
    },
    browse: {
      transitions: {
        START: 'create',
        CREATE_TOURNAMENT: 'create',
        VIEW_DETAILS: 'view_details',
        VIEW_TOURNAMENT_DETAILS: 'view_details',
        VIEW_BRACKET: 'bracket',
        JOIN_TOURNAMENT: 'joined',
        JOIN: 'joined',
        REFRESH: 'browse',
        HOME: 'idle',
        CANCEL: 'cancelled',
      },
    },
    view_details: {
      transitions: {
        JOIN_TOURNAMENT: 'joined',
        JOIN: 'joined',
        LEAVE_TOURNAMENT: 'left',
        LEAVE: 'left',
        VIEW_BRACKET: 'bracket',
        REFRESH: 'view_details',
        BACK: 'idle',
        HOME: 'idle',
        CANCEL: 'cancelled',
      },
    },
    bracket: {
      transitions: {
        VIEW_DETAILS: 'view_details',
        VIEW_TOURNAMENT_DETAILS: 'view_details',
        DETAILS: 'view_details',
        REFRESH: 'bracket',
        BACK: 'view_details',
        HOME: 'idle',
      },
    },
    create: {
      transitions: {
        SELECT_GAME: 'configure',
        CONFIGURE: 'configure',
        CONFIGURE_TOURNAMENT: 'configure',
        CONFIRM: 'confirm_create',
        SUBMIT: 'confirm_create',
        CANCEL: 'cancelled',
        BACK: 'idle',
        HOME: 'idle',
      },
    },
    configure: {
      transitions: {
        SELECT_GAME: 'configure',
        CONFIGURE: 'configure',
        CONFIRM: 'confirm_create',
        CONFIRM_CREATE_TOURNAMENT: 'confirm_create',
        SUBMIT: 'confirm_create',
        CREATE_TOURNAMENT: 'created',
        CANCEL: 'cancelled',
        BACK: 'create',
        HOME: 'idle',
      },
    },
    confirm_create: {
      transitions: {
        CONFIRM: 'created',
        SUBMIT: 'created',
        CREATE_TOURNAMENT: 'created',
        CANCEL: 'cancelled',
        BACK: 'configure',
        HOME: 'idle',
      },
    },
    created: {
      transitions: {
        VIEW_DETAILS: 'view_details',
        VIEW_BRACKET: 'bracket',
        START: 'create',
        REFRESH: 'idle',
        HOME: 'idle',
      },
    },
    joined: {
      transitions: {
        VIEW_DETAILS: 'view_details',
        VIEW_BRACKET: 'bracket',
        LEAVE: 'left',
        REFRESH: 'view_details',
        HOME: 'idle',
      },
    },
    left: {
      transitions: {
        VIEW_DETAILS: 'view_details',
        JOIN: 'joined',
        REFRESH: 'idle',
        HOME: 'idle',
      },
    },
    completed: {
      transitions: {
        VIEW_DETAILS: 'view_details',
        VIEW_BRACKET: 'bracket',
        REFRESH: 'idle',
        HOME: 'idle',
      },
    },
    cancelled: {
      transitions: {
        START: 'create',
        REFRESH: 'idle',
        HOME: 'idle',
      },
    },
    failed: {
      transitions: {
        START: 'idle',
        REFRESH: 'idle',
        HOME: 'idle',
      },
    },
  },
});

/**
 * TournamentFlow — Platform-Agnostic Tournament Orchestrator
 */
class TournamentFlow extends BotFlow {
  /**
   * @param {Object} [options]
   * @param {Object} [options.tournamentService]
   * @param {Object} [options.userService]
   * @param {Object} [options.blockchainService]
   * @param {Object} [options.flowDefinition]
   * @param {Object} [options.db]
   */
  constructor({
    tournamentService = null,
    userService = null,
    blockchainService = null,
    nftEligibilityService = null,
    flowDefinition = TournamentFlowDefinition,
    db = null,
  } = {}) {
    super({
      name: 'tournament',
      isSessionBound: true,
      flowDefinition,
    });
    this.tournamentService = tournamentService;
    this.userService = userService;
    this.blockchainService = blockchainService;
    this.nftEligibilityService = nftEligibilityService || NFTEligibilityService;
    this.db = db;
  }

  /**
   * Primary Entry Point for Tournament Interaction Pipeline
   *
   * @param {import('../../core/InteractionContext').InteractionContext} context
   * @param {import('../../core/InteractionSession').InteractionSession|null} session
   * @returns {Promise<ApplicationResult>}
   */
  async handle(context, session = null) {
    const event = context.event;
    const db = this.db || (databaseConfig.getDatabase ? databaseConfig.getDatabase() : null);
    const tournamentService = this.tournamentService || require('../../../services/TournamentService');
    const appUrl = process.env.FRONTEND_URL || process.env.NEXT_PUBLIC_APP_URL || 'https://www.nexplaygame.xyz';

    // 1. Handle View Tournament Details
    if (
      event === BotEvents.VIEW_TOURNAMENT_DETAILS ||
      event === 'VIEW_DETAILS' ||
      event === 'DETAILS' ||
      (context.payload?.tournamentId && (event === BotEvents.SELECT || event === 'VIEW'))
    ) {
      return await this._handleViewDetails(context, db, appUrl);
    }

    // 2. Handle View Bracket
    if (event === BotEvents.VIEW_BRACKET || event === 'VIEW_BRACKET' || event === 'BRACKET') {
      return await this._handleViewBracket(context, db, appUrl);
    }

    // 3. Handle Join Tournament
    if (event === BotEvents.JOIN_TOURNAMENT || event === 'JOIN' || event === 'JOIN_TOURNAMENT') {
      return await this._handleJoinTournament(context, session, db, tournamentService, appUrl);
    }

    // 4. Handle Leave Tournament
    if (event === BotEvents.LEAVE_TOURNAMENT || event === 'LEAVE') {
      return await this._handleLeaveTournament(context, session, db, tournamentService, appUrl);
    }

    // 5. Handle Guided Tournament Creation Flow
    if (
      event === BotEvents.CREATE_TOURNAMENT ||
      event === BotEvents.OPEN_HOST_TOURNAMENTS ||
      event === BotEvents.HOST_TOURNAMENTS ||
      event === BotEvents.HOST_TOURNAMENT ||
      event === 'OPEN_HOST_TOURNAMENTS' ||
      event === 'HOST_TOURNAMENTS' ||
      event === 'HOST_TOURNAMENT' ||
      event === 'CREATE' ||
      event === 'START' ||
      event === BotEvents.CONFIGURE_TOURNAMENT ||
      event === BotEvents.CONFIRM_CREATE_TOURNAMENT ||
      session?.state === 'create' ||
      session?.state === 'configure' ||
      session?.state === 'confirm_create'
    ) {
      return await this._handleCreationWizard(context, session, db, tournamentService, appUrl);
    }

    // 6. Handle Tournament Discovery / List (Default Entry)
    return await this._handleBrowseTournaments(context, db, appUrl);
  }

  /**
   * 1. Browse / List Active Tournaments
   */
  async _handleBrowseTournaments(context, db, appUrl) {
    let tournaments = [];
    const guildId = context.guildId;

    if (db) {
      try {
        const query = guildId
          ? {
              $or: [
                { discordServerId: guildId },
                { discordServerId: { $in: ['', null] } },
                { isDiscordGated: false },
              ],
            }
          : {};
        tournaments = await db
          .collection('tournaments')
          .find(query)
          .sort({ createdAt: -1 })
          .limit(10)
          .toArray();

        if (tournaments.length === 0) {
          tournaments = await db.collection('tournaments').find({}).sort({ createdAt: -1 }).limit(10).toArray();
        }
      } catch (err) {
        console.warn('[TournamentFlow] Browse fetch notice:', err.message);
      }
    }

    const summaries = tournaments.map((t) => ({
      id: t.id,
      tournamentId: t.id,
      title: t.name || t.title || 'NexPlay Tournament',
      name: t.name || t.title || 'NexPlay Tournament',
      game: (t.gameType || t.game || 'CHESS').toUpperCase(),
      gameType: (t.gameType || t.game || 'CHESS').toUpperCase(),
      status: t.status || 'REGISTRATION_OPEN',
      participantCount: t.currentPlayers || t.registeredCount || (t.participants?.length || 0),
      maxParticipants: t.maxPlayers || 16,
      maxPlayers: t.maxPlayers || 16,
      prizePool: t.prizePool || 'Free (XP & Roles)',
      isNftGated: Boolean(t.isNftGated),
      contractAddress: t.contractAddress || '',
      startTime: t.startTime,
    }));

    const vm = new TournamentViewModel({
      viewState: 'browse',
      tournaments: summaries,
      appUrl,
      guildId,
    });

    return ApplicationResult.success({
      flow: this.name,
      state: 'browse',
      viewModel: vm,
      metadata: { count: summaries.length },
    });
  }

  /**
   * 2. View Tournament Details & Evaluate User Eligibility
   */
  async _handleViewDetails(context, db, appUrl) {
    const tournamentId = context.payload?.tournamentId || context.payload?.id || context.payload?.param;
    if (!tournamentId) {
      throw new InvalidInteractionError('Missing required tournament ID parameter.');
    }

    let tournament = null;
    let participants = [];

    if (db) {
      tournament = await db.collection('tournaments').findOne({
        $or: [{ id: tournamentId }, { slug: tournamentId }],
      });
      if (tournament) {
        participants = await db.collection('tournament_participants').find({ tournamentId: tournament.id }).toArray();
      }
    }

    if (!tournament) {
      throw new NotFoundError(`Tournament "${tournamentId}" was not found.`);
    }

    // Resolve caller identity and eligibility
    const { isParticipant, canJoin, canLeave, canManage, eligibility } = await this._evaluateEligibility(
      tournament,
      participants,
      context,
      db
    );

    const vm = new TournamentViewModel({
      viewState: 'details',
      tournamentId: tournament.id,
      id: tournament.id,
      title: tournament.name || tournament.title,
      name: tournament.name || tournament.title,
      game: tournament.gameType || tournament.game || 'CHESS',
      gameType: tournament.gameType || tournament.game || 'CHESS',
      format: tournament.format || 'Single Elimination',
      mode: tournament.mode || 'SINGLE_ELIMINATION',
      status: tournament.status || 'REGISTRATION_OPEN',
      prizePool: tournament.prizePool || 'Free (XP & Role Rewards)',
      entryFee: tournament.entryFee || 0,
      maxPlayers: tournament.maxPlayers || 16,
      minPlayers: tournament.minPlayers || 8,
      participants,
      rounds: tournament.matches || [],
      guildId: tournament.discordServerId || context.guildId,
      hostUsername: tournament.organizerName || tournament.createdBy || 'NexPlay Arena',
      createdBy: tournament.createdBy || 'NexPlay Arena',
      startTime: tournament.startTime,
      winnerUsername: tournament.champion?.username || tournament.winnerUsername || null,
      champion: tournament.champion || null,
      isNftGated: Boolean(tournament.isNftGated),
      contractAddress: tournament.contractAddress || '',
      openSeaUrl: tournament.openSeaUrl || '',
      isDiscordGated: Boolean(tournament.isDiscordGated),
      discordServerId: tournament.discordServerId || '',
      appUrl,
      user: {
        isParticipant,
        canJoin,
        canLeave,
        canManage,
        eligibility,
      },
    });

    return ApplicationResult.success({
      flow: this.name,
      state: 'view_details',
      viewModel: vm,
      metadata: {
        tournamentId: tournament.id,
        canJoin,
        isParticipant,
      },
    });
  }

  /**
   * 3. View Tournament Bracket
   */
  async _handleViewBracket(context, db, appUrl) {
    const tournamentId = context.payload?.tournamentId || context.payload?.id || context.payload?.param;
    if (!tournamentId) {
      throw new InvalidInteractionError('Missing required tournament ID parameter.');
    }

    let tournament = null;
    let matches = [];

    if (db) {
      tournament = await db.collection('tournaments').findOne({
        $or: [{ id: tournamentId }, { slug: tournamentId }],
      });
      if (tournament) {
        matches = await db.collection('tournament_matches').find({ tournamentId: tournament.id }).toArray();
      }
    }

    if (!tournament) {
      throw new NotFoundError(`Tournament "${tournamentId}" was not found.`);
    }

    // Structure matches into rounds
    const roundsMap = new Map();
    matches.forEach((m) => {
      const roundNum = Number(m.round) || 1;
      if (!roundsMap.has(roundNum)) {
        roundsMap.set(roundNum, {
          round: roundNum,
          name: roundNum === 1 ? 'Round 1' : (roundNum === 2 ? 'Quarterfinals' : (roundNum === 3 ? 'Semifinals' : 'Finals')),
          matches: [],
        });
      }
      roundsMap.get(roundNum).matches.push({
        id: m.id || `m_${m.round}_${m.matchNumber}`,
        matchNumber: m.matchNumber,
        player1: m.playerOne || null,
        player2: m.playerTwo || null,
        winner: m.winner || null,
        status: m.status || 'PENDING',
        score1: m.score1 || 0,
        score2: m.score2 || 0,
      });
    });

    const structuredRounds = Array.from(roundsMap.values()).sort((a, b) => a.round - b.round);

    const vm = new TournamentViewModel({
      viewState: 'bracket',
      tournamentId: tournament.id,
      title: tournament.name || tournament.title,
      game: tournament.gameType || tournament.game || 'CHESS',
      status: tournament.status || 'IN_PROGRESS',
      maxPlayers: tournament.maxPlayers || 16,
      matches,
      rounds: structuredRounds,
      bracket: {
        totalRounds: structuredRounds.length || 1,
        currentRound: tournament.currentRound || 1,
        rounds: structuredRounds,
        matches,
      },
      winnerUsername: tournament.champion?.username || null,
      appUrl,
    });

    return ApplicationResult.success({
      flow: this.name,
      state: 'bracket',
      viewModel: vm,
      metadata: { tournamentId: tournament.id, matchCount: matches.length },
    });
  }

  /**
   * 4. Join Tournament & Idempotent Atomic Registration
   */
  async _handleJoinTournament(context, session, db, tournamentService, appUrl) {
    const tournamentId = context.payload?.tournamentId || context.payload?.id || context.payload?.param;
    if (!tournamentId) {
      throw new InvalidInteractionError('Missing required tournament ID parameter.');
    }

    let tournament = null;
    let participants = [];

    if (db) {
      tournament = await db.collection('tournaments').findOne({
        $or: [{ id: tournamentId }, { slug: tournamentId }],
      });
      if (tournament) {
        participants = await db.collection('tournament_participants').find({ tournamentId: tournament.id }).toArray();
      }
    }

    if (!tournament) {
      throw new NotFoundError(`Tournament "${tournamentId}" was not found.`);
    }

    // 1. Status check
    if (tournament.status === 'CANCELLED') {
      throw new ConflictError('This tournament has been cancelled.');
    }
    if (tournament.status === 'COMPLETED') {
      throw new ConflictError('This tournament has already ended.');
    }

    // 2. Resolve caller user record
    const username = context.metadata?.username || 'Gladiator';
    let userRecord = null;
    try {
      if (context.userId) {
        const UserService = this.userService || require('../../../services/UserService');
        userRecord = await UserService.findById(context.userId);
      } else if (context.platform === 'discord' && context.platformUserId) {
        const { getLinkedNexPlayUser } = require('../../../discord/gatingEngine');
        userRecord = await getLinkedNexPlayUser(context.platformUserId, username);
      }
    } catch (_) {}

    const effectiveUserId = userRecord?.id || context.userId || context.platformUserId;

    // 3. Eligibility & Gating Verification
    const { isParticipant, canJoin, eligibility } = await this._evaluateEligibility(
      tournament,
      participants,
      context,
      db,
      userRecord
    );

    if (isParticipant) {
      // Idempotent duplicate join
      const vm = new TournamentViewModel({
        viewState: 'joined',
        tournamentId: tournament.id,
        title: tournament.name || tournament.title,
        game: tournament.gameType || tournament.game,
        status: tournament.status,
        participants,
        maxPlayers: tournament.maxPlayers || 16,
        appUrl,
        message: 'You are already registered for this tournament!',
        user: { isParticipant: true, canJoin: false, canLeave: tournament.status === 'REGISTRATION_OPEN', eligibility },
      });

      return ApplicationResult.success({
        flow: this.name,
        state: 'joined',
        session,
        viewModel: vm,
        metadata: { tournamentId: tournament.id, isDuplicate: true },
      });
    }

    if (!canJoin) {
      if (eligibility.verificationStatus === 'unavailable') {
        throw new ValidationError(`NFT verification unavailable: ${eligibility.reason}`);
      }
      throw new ForbiddenError(eligibility.reason || 'You are not eligible to enter this tournament.');
    }

    // 4. Atomic Registration via TournamentService
    const participantDoc = await tournamentService.registerParticipant(
      tournament.id,
      effectiveUserId,
      userRecord?.displayName || userRecord?.username || username,
      userRecord?.avatarUrl || null
    );

    // Refresh state after registration
    let updatedTournament = tournament;
    let updatedParticipants = [...participants, participantDoc];
    let autoStarted = false;

    if (db) {
      updatedTournament = await db.collection('tournaments').findOne({ id: tournament.id }) || tournament;
      updatedParticipants = await db.collection('tournament_participants').find({ tournamentId: tournament.id }).toArray();

      // Check auto-start if bracket reached capacity
      if (
        updatedParticipants.length >= (updatedTournament.maxPlayers || 16) &&
        (updatedTournament.status === 'REGISTRATION_OPEN' || updatedTournament.status === 'FULL')
      ) {
        const bracket = tournamentService.generateBracket(updatedParticipants);
        await db.collection('tournaments').updateOne(
          { id: tournament.id },
          { $set: { status: 'IN_PROGRESS', matches: bracket.matches, currentRound: 1, startedAt: new Date() } }
        );
        if (bracket.matches?.length > 0) {
          await db.collection('tournament_matches').insertMany(
            bracket.matches.map((m) => ({ tournamentId: tournament.id, ...m }))
          );
        }
        updatedTournament.status = 'IN_PROGRESS';
        autoStarted = true;
      }
    }

    const effects = [
      {
        type: 'SEND_TOURNAMENT_NOTIFICATION',
        payload: {
          recipientPlatformId: context.platformUserId,
          tournamentId: tournament.id,
          title: `Registered for ${tournament.name || tournament.title}!`,
          game: tournament.gameType || tournament.game,
          slotsFilled: `${updatedParticipants.length}/${tournament.maxPlayers || 16}`,
          prizePool: tournament.prizePool,
        },
      },
    ];

    if (autoStarted) {
      effects.push({
        type: 'SEND_COMMUNITY_ANNOUNCEMENT',
        payload: {
          guildId: tournament.discordServerId || context.guildId,
          title: `Bracket Live: ${tournament.name || tournament.title}!`,
          message: `Tournament has reached full capacity (${updatedTournament.maxPlayers} players) and Round 1 matches are underway!`,
        },
      });
    }

    const vm = new TournamentViewModel({
      viewState: 'joined',
      tournamentId: tournament.id,
      title: tournament.name || tournament.title,
      game: tournament.gameType || tournament.game,
      status: updatedTournament.status,
      participants: updatedParticipants,
      maxPlayers: tournament.maxPlayers || 16,
      appUrl,
      message: `Registration confirmed! You secured Slot #${updatedParticipants.length}.`,
      user: { isParticipant: true, canJoin: false, canLeave: updatedTournament.status === 'REGISTRATION_OPEN', eligibility },
    });

    return ApplicationResult.success({
      flow: this.name,
      state: 'joined',
      session,
      viewModel: vm,
      effects,
      metadata: { tournamentId: tournament.id, autoStarted },
    });
  }

  /**
   * 5. Leave Tournament
   */
  async _handleLeaveTournament(context, session, db, tournamentService, appUrl) {
    const tournamentId = context.payload?.tournamentId || context.payload?.id || context.payload?.param;
    if (!tournamentId) {
      throw new InvalidInteractionError('Missing required tournament ID parameter.');
    }

    let tournament = null;
    if (db) {
      tournament = await db.collection('tournaments').findOne({
        $or: [{ id: tournamentId }, { slug: tournamentId }],
      });
    }

    if (!tournament) throw new NotFoundError('Tournament not found.');

    if (tournament.status !== 'REGISTRATION_OPEN' && tournament.status !== 'UPCOMING') {
      throw new ConflictError('Cannot leave a tournament that has already started or completed.');
    }

    const userId = context.userId || context.platformUserId;

    if (db) {
      const deleted = await db.collection('tournament_participants').deleteOne({
        tournamentId: tournament.id,
        $or: [{ userId }, { userId: context.platformUserId }],
      });

      if (deleted.deletedCount > 0) {
        await db.collection('tournaments').updateOne(
          { id: tournament.id, currentPlayers: { $gt: 0 } },
          { $inc: { currentPlayers: -1 } }
        );
      }
    }

    const vm = new TournamentViewModel({
      viewState: 'left',
      tournamentId: tournament.id,
      title: tournament.name || tournament.title,
      game: tournament.gameType || tournament.game,
      status: tournament.status,
      appUrl,
      message: 'You have left this tournament.',
      user: { isParticipant: false, canJoin: true, canLeave: false },
    });

    return ApplicationResult.success({
      flow: this.name,
      state: 'left',
      session,
      viewModel: vm,
    });
  }

  /**
   * 6. Guided Tournament Creation Flow
   */
  async _handleCreationWizard(context, session, db, tournamentService, appUrl) {
    const currentState = session?.state || 'idle';
    const username = context.metadata?.username || 'Host';
    const guildId = context.guildId;

    // Verify creator authority
    const hasPermission = await this._verifyHostPermission(context, db);
    if (!hasPermission) {
      throw new ForbiddenError('Tournament creation is restricted to server administrators or designated tournament hosts.');
    }

    // Step D: Execute Creation
    if (context.event === BotEvents.CONFIRM_CREATE_TOURNAMENT || (currentState === 'confirm_create' && (context.event === BotEvents.CONFIRM || context.event === 'CONFIRM'))) {
      const gameType = session?.data?.gameType || context.payload?.gameType || 'CHESS';
      const maxPlayers = Number(session?.data?.maxPlayers || context.payload?.maxPlayers || 8);
      const isNftGated = Boolean(session?.data?.isNftGated || context.payload?.isNftGated);
      const contractAddress = session?.data?.contractAddress || context.payload?.contractAddress || '';
      const title = context.payload?.title || session?.data?.title || `${maxPlayers}-Player ${gameType} Championship`;

      const createdDoc = await tournamentService.createTournament({
        title,
        name: title,
        gameType,
        maxPlayers,
        entryType: 'FREE',
        prizePool: 'Free (XP & Role Rewards)',
        discordServerId: guildId,
        discordChannelId: context.channelId,
        createdBy: username,
        isDiscordGated: Boolean(guildId),
        isNftGated,
        contractAddress,
      });

      if (session) {
        session.complete({ tournamentId: createdDoc.id });
      }

      const vm = new TournamentViewModel({
        viewState: 'created',
        tournamentId: createdDoc.id,
        title,
        game: gameType,
        maxPlayers,
        isNftGated,
        contractAddress,
        prizePool: 'Free (XP & Role Rewards)',
        appUrl,
        message: `Tournament "${title}" has been successfully initialized!`,
      });

      return ApplicationResult.success({
        flow: this.name,
        state: 'created',
        session,
        viewModel: vm,
        metadata: { tournamentId: createdDoc.id },
      });
    }

    // Step C: Confirm & Review Configuration
    if (context.event === BotEvents.CONFIGURE_TOURNAMENT || currentState === 'configure') {
      const gameType = session?.data?.gameType || context.payload?.gameType || context.payload?.game || 'CHESS';
      const maxPlayers = Number(context.payload?.maxPlayers || session?.data?.maxPlayers || 8);
      const isNftGated = Boolean(context.payload?.isNftGated || session?.data?.isNftGated);
      const contractAddress = context.payload?.contractAddress || session?.data?.contractAddress || '';

      if (session) {
        session.updateData({ gameType, maxPlayers, isNftGated, contractAddress });
      }

      const title = context.payload?.title || context.payload?.name || `${maxPlayers}-Player ${gameType} Championship`;
      const vm = new TournamentViewModel({
        viewState: 'confirm',
        title,
        game: gameType,
        maxPlayers,
        isNftGated,
        contractAddress,
        prizePool: 'Free (XP & Role Rewards)',
        appUrl,
        message: 'Step 3/3: Review tournament configuration and confirm launch:',
      });

      return ApplicationResult.success({
        flow: this.name,
        state: 'confirm_create',
        session,
        viewModel: vm,
      });
    }

    // Step B: Configure Parameters (Game selected, select Player Count & Gating)
    if (context.event === BotEvents.SELECT_GAME || currentState === 'create') {
      const selectedGame = (context.payload?.gameType || context.payload?.game || 'CHESS').toUpperCase();
      if (session) {
        session.updateData({ gameType: selectedGame });
      }

      const vm = new TournamentViewModel({
        viewState: 'configure',
        title: `Create ${selectedGame} Tournament`,
        game: selectedGame,
        appUrl,
        message: `Step 2/3: Configure tournament bracket size and entry format:`,
      });

      return ApplicationResult.success({
        flow: this.name,
        state: 'configure',
        session,
        viewModel: vm,
      });
    }

    // Step A: Prompt Game Selection (Default Entry)
    const vm = new TournamentViewModel({
      viewState: 'create',
      title: 'Create Community Tournament',
      appUrl,
      message: 'Step 1/3: Choose the game arena for your tournament bracket:',
    });

    return ApplicationResult.success({
      flow: this.name,
      state: 'create',
      session,
      viewModel: vm,
    });
  }

  /**
   * Evaluate User Eligibility & Gating Rules
   */
  async _evaluateEligibility(tournament, participants, context, db, userRecord = null) {
    const userId = context.userId || context.platformUserId;
    const platformUserId = context.platformUserId;

    // 1. Is Participant Check
    const isParticipant = participants.some((p) => {
      return (
        (userId && p.userId === String(userId)) ||
        (platformUserId && (p.userId === String(platformUserId) || p.discordId === String(platformUserId)))
      );
    });

    // 2. Capacity Check
    const isFull = (tournament.currentPlayers || participants.length) >= (tournament.maxPlayers || 16);
    const isOpen = (tournament.status === 'REGISTRATION_OPEN' || tournament.status === 'UPCOMING') && !isFull;

    let isEligible = true;
    let reason = 'Eligible to enter';
    let verificationStatus = 'verified';

    // 3. NFT Gating Check
    if (tournament.isNftGated && tournament.contractAddress) {
      const eligibilityService = this.nftEligibilityService || require('../../../services/NFTEligibilityService');
      const chainId = tournament.chainId || 8453;
      const standard = tournament.nftStandard || (tournament.tokenId ? 'ERC1155' : 'ERC721');
      const minBalance = tournament.minNftBalance || 1;

      const eligibilityResult = await eligibilityService.checkEligibility({
        user: userRecord,
        userId: userRecord?.id || userId,
        chainId,
        contractAddress: tournament.contractAddress,
        standard,
        tokenId: tournament.tokenId || null,
        minBalance,
      });

      if (!eligibilityResult.eligible) {
        isEligible = false;
        verificationStatus = eligibilityResult.status;
        reason = eligibilityResult.reason || `You must hold at least ${minBalance} NFT from collection (${tournament.contractAddress.slice(0, 6)}...${tournament.contractAddress.slice(-4)}) to enter.`;
      }
    }

    // 4. Discord Community Gating Check
    if (tournament.isDiscordGated && tournament.discordServerId && context.guildId) {
      if (String(tournament.discordServerId) !== String(context.guildId)) {
        isEligible = false;
        reason = 'This tournament is exclusive to members of its host Discord server.';
      }
    }

    const canJoin = isOpen && !isParticipant && isEligible;
    const canLeave = isParticipant && (tournament.status === 'REGISTRATION_OPEN' || tournament.status === 'UPCOMING');
    const canManage = Boolean(tournament.createdBy && (tournament.createdBy === context.metadata?.username || tournament.createdBy === userId));

    return {
      isParticipant,
      canJoin,
      canLeave,
      canManage,
      eligibility: {
        isEligible,
        reason,
        verificationStatus,
      },
    };
  }

  /**
   * Verify Host / Creation Authority
   */
  async _verifyHostPermission(context, db) {
    if (!context.guildId) return true; // Direct Telegram or standalone context
    if (context.platform !== 'discord') return true;

    try {
      const { getServerConfig } = require('../../../discord/serverIsolationService');
      const serverConfig = await getServerConfig(context.guildId);

      // Check Administrator / ManageGuild permissions
      const perms = context.rawInteraction?.member?.permissions;
      if (perms) {
        if (typeof perms.has === 'function' && (perms.has('Administrator') || perms.has('ManageGuild'))) {
          return true;
        }
        const permNum = BigInt(perms);
        const ADMIN_FLAG = BigInt(0x8);
        const MANAGE_GUILD_FLAG = BigInt(0x20);
        if ((permNum & ADMIN_FLAG) === ADMIN_FLAG || (permNum & MANAGE_GUILD_FLAG) === MANAGE_GUILD_FLAG) {
          return true;
        }
      }

      // Check Host Role if configured
      if (serverConfig?.hostRoleId) {
        const roles = context.rawInteraction?.member?.roles || [];
        if (roles.includes(serverConfig.hostRoleId)) return true;
        return false;
      }

      return true;
    } catch (_) {
      return true;
    }
  }
}

module.exports = {
  TournamentFlow,
  TournamentFlowDefinition,
};
