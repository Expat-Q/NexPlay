const { v4: uuidv4 } = require('uuid');
const { BotFlow, ApplicationResult } = require('./BotFlow');
const DuelViewModel = require('../viewModels/DuelViewModel');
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

/**
 * Challenge State Machine Definition
 */
const ChallengeFlowDefinition = new FlowDefinition({
  flow: 'challenge',
  initialState: 'idle',
  states: {
    idle: {
      transitions: {
        START: 'select_game',
        CREATE_CHALLENGE: 'pending',
        DIRECT_CHALLENGE: 'pending',
        SELECT_GAME: 'select_opponent',
        SELECT_OPPONENT: 'select_opponent',
        ACCEPT_CHALLENGE: 'accepted',
        ACCEPT: 'accepted',
        DECLINE_CHALLENGE: 'declined',
        DECLINE: 'declined',
        CANCEL_CHALLENGE: 'cancelled',
        CANCEL: 'cancelled',
      },
    },
    select_game: {
      transitions: {
        START: 'select_game',
        CREATE_CHALLENGE: 'pending',
        DIRECT_CHALLENGE: 'pending',
        SELECT_GAME: 'select_opponent',
        CONFIRM: 'confirm',
        BACK: 'idle',
        CANCEL: 'cancelled',
      },
    },
    select_opponent: {
      transitions: {
        START: 'select_game',
        CREATE_CHALLENGE: 'pending',
        DIRECT_CHALLENGE: 'pending',
        SELECT_GAME: 'select_opponent',
        SELECT_OPPONENT: 'confirm',
        CONFIRM: 'confirm',
        BACK: 'select_game',
        CANCEL: 'cancelled',
      },
    },
    confirm: {
      transitions: {
        CREATE_CHALLENGE: 'pending',
        DIRECT_CHALLENGE: 'pending',
        SELECT_GAME: 'select_opponent',
        CONFIRM_CHALLENGE: 'pending',
        CONFIRM: 'pending',
        BACK: 'select_opponent',
        CANCEL: 'cancelled',
      },
    },
    pending: {
      transitions: {
        START: 'select_game',
        CREATE_CHALLENGE: 'pending',
        DIRECT_CHALLENGE: 'pending',
        ACCEPT_CHALLENGE: 'accepted',
        ACCEPT: 'accepted',
        DECLINE_CHALLENGE: 'declined',
        DECLINE: 'declined',
        CANCEL_CHALLENGE: 'cancelled',
        CANCEL: 'cancelled',
        EXPIRE: 'expired',
      },
    },
    accepted: {
      transitions: {
        START: 'select_game',
        CREATE_CHALLENGE: 'pending',
        DIRECT_CHALLENGE: 'pending',
      },
    },
    declined: {
      transitions: {
        START: 'select_game',
        CREATE_CHALLENGE: 'pending',
        DIRECT_CHALLENGE: 'pending',
      },
    },
    expired: {
      transitions: {
        START: 'select_game',
        CREATE_CHALLENGE: 'pending',
        DIRECT_CHALLENGE: 'pending',
      },
    },
    cancelled: {
      transitions: {
        START: 'select_game',
        CREATE_CHALLENGE: 'pending',
        DIRECT_CHALLENGE: 'pending',
      },
    },
    failed: {
      transitions: {
        START: 'select_game',
        CREATE_CHALLENGE: 'pending',
        DIRECT_CHALLENGE: 'pending',
      },
    },
  },
});

/**
 * ChallengeFlow — Platform-agnostic 1v1 Duel Orchestrator
 */
class ChallengeFlow extends BotFlow {
  /**
   * @param {Object} [options]
   * @param {Object} [options.userService]
   * @param {Object} [options.flowDefinition]
   * @param {Object} [options.db]
   */
  constructor({ userService = null, flowDefinition = ChallengeFlowDefinition, db = null } = {}) {
    super({
      name: 'challenge',
      isSessionBound: true,
      flowDefinition,
    });
    this.userService = userService;
    this.db = db;
  }

  /**
   * Primary entry point for Challenge execution
   *
   * @param {import('../../core/InteractionContext').InteractionContext} context
   * @param {import('../../core/InteractionSession').InteractionSession|null} session
   * @returns {Promise<ApplicationResult>}
   */
  async handle(context, session = null) {
    const event = context.event;
    const db = this.db || (databaseConfig.getDatabase ? databaseConfig.getDatabase() : null);
    const appUrl = process.env.FRONTEND_URL || process.env.NEXT_PUBLIC_APP_URL || 'https://www.nexplaygame.xyz';

    // 1. Handle Direct Slash / Action creation (/challenge opponent:@User game:chess)
    const hasOpponent = Boolean(context.payload?.opponentId || context.payload?.opponent);
    const isDirectCreation = hasOpponent && (event === BotEvents.CREATE_CHALLENGE || event === 'DIRECT_CHALLENGE' || ((!session || session.state === 'idle' || session.state === 'confirm') && event !== BotEvents.SELECT_OPPONENT));
    if (isDirectCreation) {
      return await this._handleCreateChallenge(context, session, db, appUrl);
    }

    // 2. Handle Acceptance of Pending Challenge
    if (event === BotEvents.ACCEPT_CHALLENGE || event === 'ACCEPT') {
      return await this._handleAcceptChallenge(context, db, appUrl);
    }

    // 3. Handle Decline of Pending Challenge
    if (event === BotEvents.DECLINE_CHALLENGE || event === 'DECLINE') {
      return await this._handleDeclineChallenge(context, db);
    }

    // 4. Handle Cancel of Pending Challenge
    if (event === BotEvents.CANCEL_CHALLENGE || event === BotEvents.CANCEL) {
      return await this._handleCancelChallenge(context, session, db);
    }

    // 5. Handle Step-by-Step UI wizard states
    const currentState = session?.state || 'idle';

    if (currentState === 'select_game') {
      const selectedGame = (context.payload?.gameType || context.payload?.selected || 'CHESS').toUpperCase();
      if (session) {
        session.updateData({ gameType: selectedGame });
      }

      const vm = new DuelViewModel({
        gameType: selectedGame,
        challengerUsername: context.metadata?.username || 'Challenger',
        status: 'SELECT_OPPONENT',
      });

      return ApplicationResult.success({
        flow: this.name,
        state: 'select_opponent',
        session,
        viewModel: vm,
      });
    }

    if (currentState === 'select_opponent') {
      const opponentId = context.payload?.opponentId || context.payload?.opponent;
      const opponentUsername = context.payload?.opponentUsername || 'Opponent';

      if (session) {
        session.updateData({ opponentId, opponentUsername });
      }

      const vm = new DuelViewModel({
        gameType: session?.data?.gameType || 'CHESS',
        challengerUsername: context.metadata?.username || 'Challenger',
        opponentId,
        opponentUsername,
        status: opponentId ? 'PENDING' : 'SELECT_OPPONENT',
      });

      return ApplicationResult.success({
        flow: this.name,
        state: opponentId ? 'confirm' : 'select_opponent',
        session,
        viewModel: vm,
      });
    }

    // Default Fallback: Prompt for Game Choice & Opponent
    const vm = new DuelViewModel({
      challengerUsername: context.metadata?.username || 'Challenger',
      gameType: session?.data?.gameType || 'CHESS',
      status: 'SELECT_OPPONENT',
    });

    return ApplicationResult.success({
      flow: this.name,
      state: currentState,
      session,
      viewModel: vm,
    });
  }

  /**
   * Handle Create & Post Battle Record
   */
  async _handleCreateChallenge(context, session, db, appUrl) {
    const challengerPlatformId = context.platformUserId;
    const challengerUsername = context.metadata?.username || 'Challenger';
    const opponentPlatformId = context.payload?.opponentId || context.payload?.opponent;
    const opponentUsername = context.payload?.opponentUsername || 'Opponent';
    const rawGame = context.payload?.game || context.payload?.gameType || session?.data?.gameType || 'CHESS';
    const game = String(rawGame).toUpperCase();
    const timeControlOption = context.payload?.time_control || context.payload?.timeControl || 'RAPID';

    // 1. Validation: Self-challenge check
    if (opponentPlatformId && String(opponentPlatformId) === String(challengerPlatformId)) {
      throw new ValidationError('You cannot challenge yourself to a duel!');
    }

    // 2. Validation: Supported games check
    const supported = ['CHESS', 'CHECKERS', 'LUDO'];
    if (!supported.includes(game)) {
      throw new ValidationError(`Unsupported game choice "${game}". Supported: Chess, Checkers, Ludo.`);
    }

    // 3. Validation: Duplicate active challenge check
    if (db && opponentPlatformId) {
      const existingPending = await db.collection('battles').findOne({
        challengerDiscordId: challengerPlatformId,
        opponentDiscordId: opponentPlatformId,
        status: 'PENDING',
        expiresAt: { $gt: new Date() },
      });

      if (existingPending) {
        throw new ConflictError('You already have an active pending challenge against this player.');
      }
    }

    // 4. Resolve Challenger Record
    let challengerUser = null;
    try {
      if (context.userId) {
        const UserService = this.userService || require('../../../services/UserService');
        challengerUser = await UserService.findById(context.userId);
      } else if (context.platform === 'discord' && challengerPlatformId) {
        const { getLinkedNexPlayUser } = require('../../../discord/gatingEngine');
        challengerUser = await getLinkedNexPlayUser(challengerPlatformId, challengerUsername);
      }
    } catch (_) {}

    const battleId = context.payload?.battleId || uuidv4();
    const timeControlLabel = timeControlOption === 'BLITZ' ? 'BLITZ (3m+2s)' : (timeControlOption === 'CLASSICAL' ? 'CLASSICAL (30m)' : 'RAPID (10m)');
    const timeLimitSecs = timeControlOption === 'BLITZ' ? 180 : (timeControlOption === 'CLASSICAL' ? 1800 : 600);
    const expiresAt = new Date(Date.now() + 300000); // 5 minutes

    if (db) {
      await db.collection('battles').updateOne(
        { id: battleId },
        {
          $setOnInsert: {
            id: battleId,
            battle_id: battleId,
            platform: context.platform || 'discord',
            guildId: context.guildId,
            channelId: context.channelId,
            challengerId: challengerUser?.id || `u_${challengerPlatformId}`,
            challengerDiscordId: challengerPlatformId,
            challengerUsername,
            challengerAddress: challengerUser?.wallet || null,
            opponentDiscordId: opponentPlatformId,
            opponentUsername,
            gameType: game,
            timeControl: timeControlLabel,
            timeLimitSecs,
            status: 'PENDING',
            expiresAt,
            createdAt: new Date(),
          },
        },
        { upsert: true }
      );
    }

    if (session) {
      session.updateData({
        battleId,
        gameType: game,
        opponentId: opponentPlatformId,
        opponentUsername,
        timeControl: timeControlLabel,
      });
    }

    const vm = new DuelViewModel({
      battleId,
      duelId: battleId,
      challengerId: challengerUser?.id || challengerPlatformId,
      challengerUsername,
      opponentId: opponentPlatformId,
      opponentUsername,
      gameType: game,
      timeControl: timeControlLabel,
      timeLimitSecs,
      status: 'PENDING',
      expiresAt,
    });

    const effects = [];
    if (opponentPlatformId) {
      effects.push({
        type: 'SEND_CHALLENGE_NOTIFICATION',
        payload: {
          recipientPlatformId: opponentPlatformId,
          challengerUsername,
          gameType: game,
          battleId,
          expiresAt,
        },
      });
    }

    return ApplicationResult.success({
      flow: this.name,
      state: 'pending',
      session,
      viewModel: vm,
      effects,
      metadata: {
        battleId,
        gameType: game,
      },
    });
  }

  /**
   * Handle Opponent Accepting Challenge
   */
  async _handleAcceptChallenge(context, db, appUrl) {
    const battleId = context.payload?.battleId || context.payload?.param;
    if (!battleId) {
      throw new InvalidInteractionError('Missing required battleId parameter to accept challenge.');
    }

    let battle = null;
    if (db) {
      battle = await db.collection('battles').findOne({
        $or: [{ id: battleId }, { battle_id: battleId }],
      });
    }

    if (!battle) {
      throw new NotFoundError('This battle challenge no longer exists.');
    }

    // 1. Expiration check
    const isExpired = battle.status === 'EXPIRED' || (battle.expiresAt && new Date(battle.expiresAt) < new Date());
    if (isExpired) {
      if (db && battle.status !== 'EXPIRED') {
        await db.collection('battles').updateOne({ _id: battle._id }, { $set: { status: 'EXPIRED' } });
      }
      throw new ValidationError('This challenge has expired.');
    }

    // 2. Terminal status checks
    if (battle.status === 'ACCEPTED' || battle.status === 'STARTED') {
      throw new ConflictError('This challenge has already been accepted.');
    }

    if (battle.status === 'DECLINED' || battle.status === 'CANCELLED') {
      throw new ConflictError(`This challenge has already been ${battle.status.toLowerCase()}.`);
    }

    // 3. Security: Challenger cannot accept their own challenge
    const isChallenger = (battle.challengerId && (battle.challengerId === context.userId || battle.challengerId === context.platformUserId)) ||
      (battle.challengerDiscordId && battle.challengerDiscordId === context.platformUserId) ||
      (battle.challengerTelegramId && battle.challengerTelegramId === context.platformUserId);

    if (isChallenger) {
      throw new ForbiddenError('You cannot accept your own challenge.');
    }

    // 4. Security: Only target opponent can accept
    const isOpponent = (!battle.opponentDiscordId && !battle.opponentTelegramId && !battle.opponentId) ||
      (battle.opponentId && (battle.opponentId === context.userId || battle.opponentId === context.platformUserId)) ||
      (battle.opponentDiscordId && (battle.opponentDiscordId === context.platformUserId || battle.opponentDiscordId === context.userId)) ||
      (battle.opponentTelegramId && (battle.opponentTelegramId === context.platformUserId || battle.opponentTelegramId === context.userId));

    if (!isOpponent) {
      throw new ForbiddenError('Only the challenged player can accept this duel.');
    }

    const roomId = battle.roomId || `${battle.gameType.toLowerCase()}-${battle.id.slice(0, 8)}`;
    const opponentUsername = context.metadata?.username || battle.opponentUsername || 'Opponent';

    if (db) {
      const updateFields = {
        status: 'ACCEPTED',
        roomId,
        opponentUsername,
        acceptedAt: new Date(),
      };
      if (context.platform === 'telegram') {
        updateFields.opponentTelegramId = context.platformUserId;
      } else {
        updateFields.opponentDiscordId = context.platformUserId;
      }
      if (context.userId) {
        updateFields.opponentId = context.userId;
      }

      await db.collection('battles').updateOne(
        { _id: battle._id, status: 'PENDING' },
        {
          $set: updateFields,
        }
      );

      // Upsert game_sessions record for real-time socket room
      await db.collection('game_sessions').updateOne(
        { id: roomId },
        {
          $set: {
            id: roomId,
            gameType: battle.gameType,
            mode: 'BATTLE',
            battleId: battle.id,
            guildId: battle.guildId || context.guildId,
            channelId: battle.channelId || context.channelId,
            status: 'WAITING',
            timeLimitSecs: battle.timeLimitSecs || 600,
            createdBy: battle.challengerId,
            createdAt: new Date(),
            updatedAt: new Date(),
          },
        },
        { upsert: true }
      );
    }

    const p1Url = `${appUrl}/game/${battle.gameType.toLowerCase()}/play?mode=live&matchId=${roomId}&side=WHITE&opponent=${encodeURIComponent(opponentUsername)}&platform=${context.platform || 'discord'}`;
    const p2Url = `${appUrl}/game/${battle.gameType.toLowerCase()}/play?mode=live&matchId=${roomId}&side=BLACK&opponent=${encodeURIComponent(battle.challengerUsername)}&platform=${context.platform || 'discord'}`;

    const vm = new DuelViewModel({
      battleId: battle.id,
      challengerUsername: battle.challengerUsername,
      opponentUsername,
      gameType: battle.gameType,
      status: 'ACCEPTED',
      roomId,
      p1Url,
      p2Url,
      timeControl: battle.timeControl,
    });

    const effects = [];
    if (battle.challengerDiscordId) {
      effects.push({
        type: 'SEND_DM_NOTIFICATION',
        payload: {
          recipientPlatformId: battle.challengerDiscordId,
          title: 'Challenge Accepted!',
          p1Url,
          roomId,
        },
      });
    }

    return ApplicationResult.success({
      flow: this.name,
      state: 'accepted',
      viewModel: vm,
      effects,
      metadata: {
        roomId,
        p1Url,
        p2Url,
      },
    });
  }

  /**
   * Handle Opponent Declining Challenge
   */
  async _handleDeclineChallenge(context, db) {
    const battleId = context.payload?.battleId || context.payload?.param;
    if (!battleId) {
      throw new InvalidInteractionError('Missing required battleId parameter to decline challenge.');
    }

    let battle = null;
    if (db) {
      battle = await db.collection('battles').findOne({
        $or: [{ id: battleId }, { battle_id: battleId }],
      });
    }

    if (!battle) {
      throw new NotFoundError('This battle challenge no longer exists.');
    }

    if (battle.status !== 'PENDING') {
      throw new ConflictError(`This challenge is already ${battle.status.toLowerCase()}.`);
    }

    // Security: Only challenged user can decline
    const isOpponent = (!battle.opponentDiscordId && !battle.opponentTelegramId && !battle.opponentId) ||
      (battle.opponentId && (battle.opponentId === context.userId || battle.opponentId === context.platformUserId)) ||
      (battle.opponentDiscordId && battle.opponentDiscordId === context.platformUserId) ||
      (battle.opponentTelegramId && battle.opponentTelegramId === context.platformUserId);

    if (!isOpponent) {
      throw new ForbiddenError('You are not authorized to decline this challenge.');
    }

    if (db) {
      await db.collection('battles').updateOne(
        { _id: battle._id, status: 'PENDING' },
        {
          $set: {
            status: 'DECLINED',
            declinedAt: new Date(),
          },
        }
      );
    }

    const vm = new DuelViewModel({
      battleId: battle.id,
      challengerUsername: battle.challengerUsername,
      opponentUsername: context.metadata?.username || battle.opponentUsername || 'Opponent',
      gameType: battle.gameType,
      status: 'DECLINED',
    });

    return ApplicationResult.success({
      flow: this.name,
      state: 'declined',
      viewModel: vm,
      metadata: {
        battleId: battle.id,
      },
    });
  }

  /**
   * Handle Challenger Cancelling Challenge
   */
  async _handleCancelChallenge(context, session, db) {
    const battleId = context.payload?.battleId || session?.data?.battleId;
    let battle = null;
    if (db) {
      battle = await db.collection('battles').findOne({
        $or: [{ id: battleId }, { battle_id: battleId }],
      });

      if (battle) {
        const isChallenger =
          (battle.challengerId && (battle.challengerId === context.userId || battle.challengerId === context.platformUserId)) ||
          (battle.challengerDiscordId && String(battle.challengerDiscordId) === String(context.platformUserId)) ||
          (battle.challengerTelegramId && String(battle.challengerTelegramId) === String(context.platformUserId));

        if (!isChallenger) {
          throw new ForbiddenError('Only the gladiator who issued this challenge can cancel it.');
        }

        if (battle.status !== 'PENDING') {
          throw new ConflictError(`This challenge is already ${battle.status.toLowerCase()}.`);
        }
      }

      await db.collection('battles').updateOne(
        {
          $or: [{ id: battleId }, { battle_id: battleId }],
          status: 'PENDING',
        },
        {
          $set: {
            status: 'CANCELLED',
            cancelledAt: new Date(),
          },
        }
      );
    }

    if (session) {
      session.abort('Challenge cancelled by user.');
    }

    const vm = new DuelViewModel({
      battleId,
      status: 'CANCELLED',
    });

    return ApplicationResult.success({
      flow: this.name,
      state: 'cancelled',
      session,
      viewModel: vm,
    });
  }
}

module.exports = {
  ChallengeFlow,
  ChallengeFlowDefinition,
};
