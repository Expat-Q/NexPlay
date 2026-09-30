const {
  SessionNotFoundError,
  SessionExpiredError,
  SessionCompletedError,
  SessionCancelledError,
  SessionForbiddenError,
  SessionVersionConflictError,
  InvalidSessionStateError,
} = require('./BotErrors');
const { InteractionSession, SessionStatus } = require('./InteractionSession');
const { defaultSessionRepository } = require('./SessionRepository');
const { defaultStateMachine } = require('./SessionStateMachine');

/**
 * Platform-Agnostic Interaction Session Manager
 *
 * Orchestrates multi-step session lifecycles, verifies ownership and expiry,
 * enforces optimistic concurrency, executes state machine transitions, and guarantees idempotency.
 */
class InteractionSessionManager {
  /**
   * @param {Object} [options]
   * @param {import('./SessionRepository').SessionRepository} [options.repository]
   * @param {import('./SessionStateMachine').SessionStateMachine} [options.stateMachine]
   * @param {number} [options.defaultTtlMs=300000] - 5 minutes default
   */
  constructor({
    repository = defaultSessionRepository,
    stateMachine = defaultStateMachine,
    defaultTtlMs = 300000,
  } = {}) {
    this.repository = repository;
    this.stateMachine = stateMachine;
    this.defaultTtlMs = defaultTtlMs;
  }

  /**
   * Register a flow definition with the state machine
   * @param {import('./SessionStateMachine').FlowDefinition|Object} flowDef
   */
  registerFlow(flowDef) {
    this.stateMachine.registerFlow(flowDef);
    return this;
  }

  /**
   * Create and persist a new InteractionSession
   *
   * @param {Object} params
   * @param {string} [params.userId] - Canonical NexPlay user ID
   * @param {'discord'|'telegram'|'web'} params.platform
   * @param {string} params.platformUserId
   * @param {string} params.flow
   * @param {string} [params.initialState='idle']
   * @param {Object} [params.initialData={}]
   * @param {number} [params.ttlMs]
   * @param {Object} [params.metadata={}]
   * @returns {Promise<InteractionSession>}
   */
  async createSession({
    userId = null,
    platform = 'discord',
    platformUserId = null,
    flow = 'DEFAULT_FLOW',
    initialState = 'idle',
    initialData = {},
    ttlMs = null,
    metadata = {},
  } = {}) {
    if (!platformUserId && !userId) {
      throw new Error('createSession requires at least a userId or platformUserId.');
    }

    const flowDef = this.stateMachine.getFlow(flow);
    const resolvedState = initialState || flowDef?.initialState || 'idle';
    const resolvedTtl = ttlMs || flowDef?.ttlMs || this.defaultTtlMs;

    const session = new InteractionSession({
      userId,
      platform,
      platformUserId,
      flow,
      state: resolvedState,
      data: initialData,
      version: 1,
      status: SessionStatus.ACTIVE,
      ttlMs: resolvedTtl,
      metadata: {
        stateHistory: [],
        ...metadata,
      },
    });

    const saved = await this.repository.create(session);
    return saved;
  }

  /**
   * Retrieve a session by its unique identifier
   * @param {string} sessionId
   * @returns {Promise<InteractionSession|null>}
   */
  async getSession(sessionId) {
    if (!sessionId) return null;
    return this.repository.findById(sessionId);
  }

  /**
   * Retrieve an active session for a canonical user
   * @param {string} userId
   * @param {string} [flow=null]
   * @returns {Promise<InteractionSession|null>}
   */
  async getActiveSession(userId, flow = null) {
    if (!userId) return null;
    return this.repository.findActiveByUserId(userId, flow);
  }

  /**
   * Retrieve an active session by platform user
   * @param {'discord'|'telegram'|'web'} platform
   * @param {string} platformUserId
   * @param {string} [flow=null]
   * @returns {Promise<InteractionSession|null>}
   */
  async getActiveSessionByPlatformUser(platform, platformUserId, flow = null) {
    return this.repository.findActiveByPlatformUser(platform, platformUserId, flow);
  }

  /**
   * Execute a guarded, concurrency-safe, idempotent state transition on a session
   *
   * @param {Object} params
   * @param {string} params.sessionId
   * @param {string} [params.userId=null]
   * @param {'discord'|'telegram'|'web'} [params.platform=null]
   * @param {string} [params.platformUserId=null]
   * @param {string} [params.interactionId=null]
   * @param {number} [params.expectedVersion=null]
   * @param {string} params.event
   * @param {Object} [params.payload={}]
   * @param {Object} [params.context={}]
   * @returns {Promise<{ session: InteractionSession, changed: boolean, state: string, previousState: string, idempotent?: boolean, viewModel?: any, effects: Array }>}
   */
  async transition({
    sessionId,
    userId = null,
    platform = null,
    platformUserId = null,
    interactionId = null,
    expectedVersion = null,
    event,
    payload = {},
    context = {},
  }) {
    if (!sessionId) {
      throw new SessionNotFoundError(null, 'Missing sessionId for transition.');
    }
    if (!event) {
      throw new Error('Transition requires a semantic event.');
    }

    // 1. Load session
    const session = await this.repository.findById(sessionId);
    if (!session) {
      throw new SessionNotFoundError(sessionId);
    }

    // 2. Validate Ownership & Platform Identity
    this._validateOwnership({ session, userId, platform, platformUserId });

    // 3. Validate Status & Lifecycle
    if (session.status === SessionStatus.COMPLETED) {
      throw new SessionCompletedError(sessionId);
    }
    if (session.status === SessionStatus.CANCELLED) {
      throw new SessionCancelledError(sessionId);
    }
    if (session.status !== SessionStatus.ACTIVE) {
      throw new InvalidSessionStateError(session.state, `Session is in non-active status "${session.status}".`);
    }

    // 4. Validate Expiry
    if (session.isExpired()) {
      await this.repository.save(session);
      throw new SessionExpiredError(sessionId);
    }

    // 5. Idempotency Check (Duplicate interaction payload replay)
    if (interactionId && session.lastInteractionId === String(interactionId)) {
      return {
        session,
        changed: false,
        idempotent: true,
        previousState: session.state,
        state: session.state,
        viewModel: null,
        effects: [],
      };
    }

    // 6. Optimistic Concurrency Check
    if (expectedVersion !== undefined && expectedVersion !== null && session.version !== Number(expectedVersion)) {
      throw new SessionVersionConflictError(expectedVersion, session.version);
    }

    // 7. Evaluate State Machine Transition & Guards
    const previousState = session.state;
    const { targetState, isTerminal } = await this.stateMachine.evaluateTransition({
      session,
      event,
      payload,
      context,
    });

    // 8. Prepare Next State Data & History
    let nextStatus = SessionStatus.ACTIVE;
    if (targetState === 'completed' || isTerminal && targetState === 'completed') {
      nextStatus = SessionStatus.COMPLETED;
    } else if (targetState === 'cancelled' || isTerminal && targetState === 'cancelled') {
      nextStatus = SessionStatus.CANCELLED;
    } else if (targetState === 'failed' || isTerminal && targetState === 'failed') {
      nextStatus = SessionStatus.FAILED;
    }

    const stateHistory = Array.isArray(session.metadata?.stateHistory) ? [...session.metadata.stateHistory] : [];
    if (previousState && previousState !== targetState) {
      stateHistory.push(previousState);
      if (stateHistory.length > 20) stateHistory.shift();
    }

    const nextMetadata = {
      ...session.metadata,
      stateHistory,
    };

    const nextData = {
      ...session.data,
      ...(payload.data || payload),
    };

    // 9. Atomic Persistence Update
    const updated = await this.repository.updateStateAtomic({
      sessionId: session.id,
      expectedVersion: expectedVersion !== null && expectedVersion !== undefined ? expectedVersion : session.version,
      nextState: targetState,
      nextData,
      nextStatus,
      lastInteractionId: interactionId,
      metadata: nextMetadata,
    });

    if (!updated) {
      // Race condition: another interaction updated the session version concurrently
      const current = await this.repository.findById(sessionId);
      throw new SessionVersionConflictError(expectedVersion || session.version, current?.version || 'unknown');
    }

    return {
      session: updated,
      changed: true,
      previousState,
      state: updated.state,
      viewModel: null,
      effects: [],
    };
  }

  /**
   * Cancel an active session
   */
  async cancelSession(sessionId, { userId = null, platform = null, platformUserId = null, reason = null } = {}) {
    const session = await this.repository.findById(sessionId);
    if (!session) throw new SessionNotFoundError(sessionId);

    this._validateOwnership({ session, userId, platform, platformUserId });
    session.cancel(reason);
    return this.repository.save(session);
  }

  /**
   * Complete an active session
   */
  async completeSession(sessionId, { userId = null, platform = null, platformUserId = null, finalData = {} } = {}) {
    const session = await this.repository.findById(sessionId);
    if (!session) throw new SessionNotFoundError(sessionId);

    this._validateOwnership({ session, userId, platform, platformUserId });
    session.complete(finalData);
    return this.repository.save(session);
  }

  /**
   * Expire an active session
   */
  async expireSession(sessionId) {
    const session = await this.repository.findById(sessionId);
    if (!session) return null;
    session.expire();
    return this.repository.save(session);
  }

  /**
   * Internal ownership and platform validator
   */
  _validateOwnership({ session, userId, platform, platformUserId }) {
    if (userId && session.userId && session.userId !== String(userId)) {
      throw new SessionForbiddenError(`User mismatch: session belongs to ${session.userId}, claimed by ${userId}`);
    }

    if (platform && session.platform && session.platform !== String(platform).toLowerCase()) {
      throw new SessionForbiddenError(`Platform mismatch: session belongs to ${session.platform}, claimed by ${platform}`);
    }

    if (platformUserId && session.platformUserId && session.platformUserId !== String(platformUserId)) {
      throw new SessionForbiddenError(`Platform user mismatch: session belongs to ${session.platformUserId}, claimed by ${platformUserId}`);
    }
  }
}

const defaultSessionManager = new InteractionSessionManager();

module.exports = {
  InteractionSessionManager,
  defaultSessionManager,
};
