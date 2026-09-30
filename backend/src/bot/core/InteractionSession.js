const { v4: uuidv4 } = require('uuid');

/**
 * Valid session statuses (lowercase canonical per Phase 3 contract)
 */
const SessionStatus = Object.freeze({
  ACTIVE: 'active',
  COMPLETED: 'completed',
  CANCELLED: 'cancelled',
  EXPIRED: 'expired',
  FAILED: 'failed',
  ABORTED: 'cancelled',
});

/**
 * NexPlay Bot V2 Persistent Interaction Session
 *
 * Represents the platform-agnostic conversational state of an ongoing multi-step interaction
 * (e.g. tournament wizard, challenge negotiation, wager confirmation, server setup).
 */
class InteractionSession {
  /**
   * @param {Object} params
   * @param {string} [params.id] - Unique session identifier
   * @param {string} [params.sessionId] - Alias for id
   * @param {string} [params.userId] - Canonical NexPlay user ID (Primary application identity)
   * @param {'discord'|'telegram'|'web'} [params.platform='discord'] - Host interaction platform
   * @param {string} [params.platformUserId] - Platform-specific snowflake / user ID
   * @param {string} [params.flow] - Flow identifier (e.g. 'challenge', 'tournament', 'setup')
   * @param {string} [params.flowType] - Alias for flow
   * @param {string} [params.state='INIT'] - Current state within the state machine
   * @param {string} [params.step] - Alias for state
   * @param {Object} [params.data={}] - Serializable flow-specific data payload
   * @param {Object} [params.payload={}] - Alias for data
   * @param {number} [params.version=1] - Optimistic concurrency version
   * @param {'active'|'completed'|'cancelled'|'expired'|'failed'|'ACTIVE'|'COMPLETED'|'CANCELLED'|'EXPIRED'|'FAILED'|'ABORTED'} [params.status='active']
   * @param {Date|string|number} [params.createdAt]
   * @param {Date|string|number} [params.updatedAt]
   * @param {Date|string|number} [params.expiresAt]
   * @param {number} [params.ttlMs=300000] - Default TTL in ms (5 minutes)
   * @param {string} [params.lastInteractionId=null] - Last processed interaction ID (for idempotency)
   * @param {Object} [params.metadata={}] - Non-flow-specific context metadata (e.g. stateHistory)
   */
  constructor({
    id = null,
    sessionId = null,
    userId = null,
    platform = 'discord',
    platformUserId = null,
    flow = null,
    flowType = null,
    state = null,
    step = null,
    data = {},
    payload = {},
    version = 1,
    status = 'active',
    createdAt = new Date(),
    updatedAt = new Date(),
    expiresAt = null,
    ttlMs = 300000,
    lastInteractionId = null,
    metadata = {},
  } = {}) {
    const rawId = id || sessionId || `sess_${uuidv4()}`;
    this.id = rawId.startsWith('sess_') ? rawId : `sess_${rawId}`;
    this.userId = userId ? String(userId) : null;
    this.platform = (platform || 'discord').toLowerCase();
    this.platformUserId = platformUserId ? String(platformUserId) : null;
    this.flow = flow || flowType || 'DEFAULT_FLOW';
    this.state = state || step || 'INIT';
    this.data = { ...payload, ...data };
    this.version = Number.isInteger(version) && version >= 1 ? version : 1;
    this.status = this._normalizeStatus(status);
    this.lastInteractionId = lastInteractionId ? String(lastInteractionId) : null;
    this.metadata = { stateHistory: [], ...(metadata || {}) };

    this.createdAt = createdAt instanceof Date ? createdAt : new Date(createdAt || Date.now());
    this.updatedAt = updatedAt instanceof Date ? updatedAt : new Date(updatedAt || Date.now());
    this.expiresAt = expiresAt
      ? (expiresAt instanceof Date ? expiresAt : new Date(expiresAt))
      : new Date(Date.now() + (Number(ttlMs) || 300000));
  }

  // ==========================================
  // Backward Compatibility Accessors & Aliases
  // ==========================================

  get sessionId() {
    return this.id;
  }

  set sessionId(val) {
    this.id = val;
  }

  get flowType() {
    return this.flow;
  }

  set flowType(val) {
    this.flow = val;
  }

  get step() {
    return this.state;
  }

  set step(val) {
    this.state = val;
  }

  get payload() {
    return this.data;
  }

  set payload(val) {
    this.data = val;
  }

  // ==========================================
  // Lifecycle Checks
  // ==========================================

  isExpired() {
    return this.status === SessionStatus.EXPIRED || Date.now() > this.expiresAt.getTime();
  }

  isActive() {
    return this.status === SessionStatus.ACTIVE && !this.isExpired();
  }

  isTerminal() {
    return (
      this.status === SessionStatus.COMPLETED ||
      this.status === SessionStatus.CANCELLED ||
      this.status === SessionStatus.EXPIRED ||
      this.status === SessionStatus.FAILED ||
      this.isExpired()
    );
  }

  // ==========================================
  // State Transitions & Mutators
  // ==========================================

  /**
   * Execute a state transition
   * @param {string} nextState - Target state
   * @param {Object} [nextData={}] - Data updates to merge
   * @param {string} [interactionId=null] - Triggering interaction ID
   * @returns {InteractionSession}
   */
  transition(nextState, nextData = {}, interactionId = null) {
    if (!nextState || typeof nextState !== 'string') {
      throw new Error(`Invalid next state "${nextState}"`);
    }

    // Record history for back navigation
    if (!Array.isArray(this.metadata.stateHistory)) {
      this.metadata.stateHistory = [];
    }
    if (this.state && this.state !== nextState) {
      this.metadata.stateHistory.push(this.state);
      // Bound history length to 20
      if (this.metadata.stateHistory.length > 20) {
        this.metadata.stateHistory.shift();
      }
    }

    this.state = nextState;
    this.data = { ...this.data, ...nextData };
    this.version += 1;
    this.updatedAt = new Date();
    if (interactionId) {
      this.lastInteractionId = String(interactionId);
    }
    return this;
  }

  advance(nextState, additionalData = {}) {
    return this.transition(nextState, additionalData);
  }

  advanceStep(nextStep, additionalPayload = {}) {
    return this.transition(nextStep, additionalPayload);
  }

  updateData(updates = {}) {
    this.data = { ...this.data, ...updates };
    this.updatedAt = new Date();
    return this;
  }

  complete(finalData = {}) {
    this.status = SessionStatus.COMPLETED;
    this.data = { ...this.data, ...finalData };
    this.version += 1;
    this.updatedAt = new Date();
    return this;
  }

  cancel(reason = null) {
    this.status = SessionStatus.CANCELLED;
    if (reason) {
      this.data.cancelReason = reason;
    }
    this.version += 1;
    this.updatedAt = new Date();
    return this;
  }

  abort(reason = null) {
    this.status = SessionStatus.CANCELLED;
    if (reason) {
      this.data.abortReason = reason;
    }
    this.version += 1;
    this.updatedAt = new Date();
    return this;
  }

  expire() {
    this.status = SessionStatus.EXPIRED;
    this.updatedAt = new Date();
    return this;
  }

  fail(reason = null) {
    this.status = SessionStatus.FAILED;
    if (reason) {
      this.data.failReason = reason;
    }
    this.version += 1;
    this.updatedAt = new Date();
    return this;
  }

  // ==========================================
  // Serialization & Factories
  // ==========================================

  _normalizeStatus(st) {
    if (!st) return SessionStatus.ACTIVE;
    const lower = String(st).toLowerCase();
    if (lower === 'aborted') return SessionStatus.CANCELLED;
    if (['active', 'completed', 'cancelled', 'expired', 'failed'].includes(lower)) {
      return lower;
    }
    return SessionStatus.ACTIVE;
  }

  toJSON() {
    return {
      id: this.id,
      sessionId: this.id,
      userId: this.userId,
      platform: this.platform,
      platformUserId: this.platformUserId,
      flow: this.flow,
      flowType: this.flow,
      state: this.state,
      step: this.state,
      data: this.data,
      payload: this.data,
      version: this.version,
      status: this.status,
      createdAt: this.createdAt.toISOString(),
      updatedAt: this.updatedAt.toISOString(),
      expiresAt: this.expiresAt.toISOString(),
      lastInteractionId: this.lastInteractionId,
      metadata: this.metadata,
    };
  }

  toDocument() {
    return {
      _id: this.id,
      id: this.id,
      userId: this.userId,
      platform: this.platform,
      platformUserId: this.platformUserId,
      flow: this.flow,
      state: this.state,
      data: this.data,
      version: this.version,
      status: this.status,
      createdAt: this.createdAt,
      updatedAt: this.updatedAt,
      expiresAt: this.expiresAt,
      lastInteractionId: this.lastInteractionId,
      metadata: this.metadata,
    };
  }

  static fromDocument(doc) {
    if (!doc) return null;
    if (doc instanceof InteractionSession) return doc;

    return new InteractionSession({
      id: doc.id || doc._id,
      userId: doc.userId,
      platform: doc.platform,
      platformUserId: doc.platformUserId,
      flow: doc.flow || doc.flowType,
      state: doc.state || doc.step,
      data: doc.data || doc.payload,
      version: doc.version,
      status: doc.status,
      createdAt: doc.createdAt,
      updatedAt: doc.updatedAt,
      expiresAt: doc.expiresAt,
      lastInteractionId: doc.lastInteractionId,
      metadata: doc.metadata,
    });
  }
}

/**
 * In-Memory Session Store Reference for Phase 1 Compatibility
 */
class InMemorySessionStore {
  constructor() {
    this.sessions = new Map();
  }

  async save(session) {
    const s = session instanceof InteractionSession ? session : new InteractionSession(session);
    this.sessions.set(s.sessionId, s);
    return s;
  }

  async create(sessionData) {
    return this.save(sessionData);
  }

  async get(sessionId) {
    const session = this.sessions.get(sessionId);
    if (!session) return null;
    if (session.isExpired()) {
      session.status = SessionStatus.EXPIRED;
      return session;
    }
    return session;
  }

  async getByUser(userId) {
    this.cleanupStale();
    const results = [];
    for (const session of this.sessions.values()) {
      if (session.userId === userId && session.isActive()) {
        results.push(session);
      }
    }
    return results;
  }

  async findActiveByPlatformUser(platform, platformUserId, flow = null) {
    this.cleanupStale();
    for (const session of this.sessions.values()) {
      if (
        session.platform === platform &&
        session.platformUserId === String(platformUserId) &&
        session.isActive() &&
        (!flow || session.flow === flow)
      ) {
        return session;
      }
    }
    return null;
  }

  async update(sessionId, updates = {}) {
    const session = await this.get(sessionId);
    if (!session) return null;

    if (updates.step !== undefined) session.step = updates.step;
    if (updates.state !== undefined) session.state = updates.state;
    if (updates.status !== undefined) session.status = updates.status;
    if (updates.payload !== undefined || updates.data !== undefined) {
      session.payload = { ...session.payload, ...updates.payload, ...updates.data };
    }
    if (updates.userId !== undefined) session.userId = updates.userId;
    session.updatedAt = new Date();

    return session;
  }

  async delete(sessionId) {
    return this.sessions.delete(sessionId);
  }

  async deleteByUser(userId) {
    let deletedCount = 0;
    for (const [id, session] of this.sessions.entries()) {
      if (session.userId === userId) {
        this.sessions.delete(id);
        deletedCount++;
      }
    }
    return deletedCount;
  }

  async expire(sessionId) {
    const session = this.sessions.get(sessionId);
    if (session) {
      session.status = SessionStatus.EXPIRED;
      session.updatedAt = new Date();
      return session;
    }
    return null;
  }

  cleanupStale() {
    const now = Date.now();
    for (const [id, session] of this.sessions.entries()) {
      if (now > session.expiresAt.getTime() || session.isTerminal()) {
        this.sessions.delete(id);
      }
    }
  }

  clear() {
    this.sessions.clear();
  }
}

const defaultSessionStore = new InMemorySessionStore();

module.exports = {
  InteractionSession,
  SessionStatus,
  InMemorySessionStore,
  defaultSessionStore,
};
