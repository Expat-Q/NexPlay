const { getDatabase } = require('../../config/database.config');
const { InteractionSession, SessionStatus } = require('./InteractionSession');
const { COLLECTION_NAME, BotInteractionSessionIndexes } = require('../models/BotInteractionSession');

/**
 * Platform-Agnostic Persistent Session Repository
 *
 * Persists InteractionSession documents to MongoDB with atomic versioning,
 * with transparent fallback to memory storage for offline testing environments.
 */
class SessionRepository {
  constructor({ collectionName = COLLECTION_NAME, useMemoryOnly = false } = {}) {
    this.collectionName = collectionName;
    this.useMemoryOnly = useMemoryOnly;
    this.memoryStore = new Map();
  }

  /**
   * Get MongoDB collection or null if not connected or memory-only mode
   * @returns {import('mongodb').Collection|null}
   */
  _getCollection() {
    if (this.useMemoryOnly) return null;
    try {
      const db = getDatabase();
      // Ensure db and its client topology is active/connected before issuing commands
      if (db && typeof db.collection === 'function' && db.client?.topology?.isConnected()) {
        return db.collection(this.collectionName);
      }
    } catch (e) {
      // Fallback to memory store
    }
    return null;
  }

  /**
   * Create and persist a new session
   * @param {InteractionSession|Object} session
   * @returns {Promise<InteractionSession>}
   */
  async create(session) {
    const s = session instanceof InteractionSession ? session : new InteractionSession(session);
    const col = this._getCollection();

    if (col) {
      const doc = s.toDocument();
      await col.updateOne({ _id: s.id }, { $set: doc }, { upsert: true });
    } else {
      this.memoryStore.set(s.id, s);
    }

    return s;
  }

  /**
   * Retrieve a session by its unique ID
   * @param {string} sessionId
   * @returns {Promise<InteractionSession|null>}
   */
  async findById(sessionId) {
    if (!sessionId) return null;
    const cleanId = sessionId.startsWith('sess_') ? sessionId : `sess_${sessionId}`;
    const rawShort = sessionId.replace(/^sess_/, '');
    const col = this._getCollection();

    if (col) {
      const doc = await col.findOne({
        $or: [
          { _id: cleanId },
          { id: cleanId },
          { _id: { $regex: `^sess_${rawShort}` } },
          { id: { $regex: `^sess_${rawShort}` } },
        ],
      });
      if (!doc) return null;

      const session = InteractionSession.fromDocument(doc);
      // Lazy expiry evaluation
      if (session.isActive() && session.isExpired()) {
        session.status = SessionStatus.EXPIRED;
        await col.updateOne({ _id: doc._id }, { $set: { status: SessionStatus.EXPIRED, updatedAt: new Date() } });
      }
      return session;
    }

    let session = this.memoryStore.get(cleanId);
    if (!session && rawShort) {
      for (const [id, s] of this.memoryStore.entries()) {
        if (id.startsWith(`sess_${rawShort}`) || id.startsWith(rawShort)) {
          session = s;
          break;
        }
      }
    }

    if (!session) return null;
    if (session.isActive() && session.isExpired()) {
      session.status = SessionStatus.EXPIRED;
    }
    return session;
  }

  /**
   * Find an active, unexpired session for a canonical user
   * @param {string} userId
   * @param {string} [flow=null]
   * @returns {Promise<InteractionSession|null>}
   */
  async findActiveByUserId(userId, flow = null) {
    if (!userId) return null;
    const col = this._getCollection();
    const now = new Date();

    if (col) {
      const query = {
        userId: String(userId),
        status: SessionStatus.ACTIVE,
        expiresAt: { $gt: now },
      };
      if (flow) query.flow = flow;

      const doc = await col.findOne(query, { sort: { updatedAt: -1 } });
      return doc ? InteractionSession.fromDocument(doc) : null;
    }

    for (const s of this.memoryStore.values()) {
      if (s.userId === String(userId) && s.isActive() && (!flow || s.flow === flow)) {
        return s;
      }
    }
    return null;
  }

  /**
   * Find an active session by platform and platform user ID
   * @param {'discord'|'telegram'|'web'} platform
   * @param {string} platformUserId
   * @param {string} [flow=null]
   * @returns {Promise<InteractionSession|null>}
   */
  async findActiveByPlatformUser(platform, platformUserId, flow = null) {
    if (!platform || !platformUserId) return null;
    const col = this._getCollection();
    const now = new Date();
    const normPlatform = String(platform).toLowerCase();
    const normPlatformUserId = String(platformUserId);

    if (col) {
      const query = {
        platform: normPlatform,
        platformUserId: normPlatformUserId,
        status: SessionStatus.ACTIVE,
        expiresAt: { $gt: now },
      };
      if (flow) query.flow = flow;

      const doc = await col.findOne(query, { sort: { updatedAt: -1 } });
      return doc ? InteractionSession.fromDocument(doc) : null;
    }

    for (const s of this.memoryStore.values()) {
      if (
        s.platform === normPlatform &&
        s.platformUserId === normPlatformUserId &&
        s.isActive() &&
        (!flow || s.flow === flow)
      ) {
        return s;
      }
    }
    return null;
  }

  /**
   * Atomically update session state with optimistic concurrency protection
   *
   * @param {Object} params
   * @param {string} params.sessionId
   * @param {number} params.expectedVersion
   * @param {string} params.nextState
   * @param {Object} [params.nextData={}]
   * @param {string} [params.nextStatus='active']
   * @param {string} [params.lastInteractionId=null]
   * @param {Object} [params.metadata={}]
   * @param {Date} [params.expiresAt=null]
   * @returns {Promise<InteractionSession|null>} Updated session if successful, or null on version conflict / missing
   */
  async updateStateAtomic({
    sessionId,
    expectedVersion,
    nextState,
    nextData = {},
    nextStatus = SessionStatus.ACTIVE,
    lastInteractionId = null,
    metadata = {},
    expiresAt = null,
  }) {
    const cleanId = sessionId.startsWith('sess_') ? sessionId : `sess_${sessionId}`;
    const rawShort = sessionId.replace(/^sess_/, '');
    const col = this._getCollection();
    const now = new Date();

    const setFields = {
      state: nextState,
      data: nextData,
      status: nextStatus,
      updatedAt: now,
      metadata: metadata || {},
    };

    if (lastInteractionId) {
      setFields.lastInteractionId = String(lastInteractionId);
    }
    if (expiresAt) {
      setFields.expiresAt = expiresAt instanceof Date ? expiresAt : new Date(expiresAt);
    }

    if (col) {
      const filter = {
        $or: [
          { _id: cleanId },
          { id: cleanId },
          { _id: { $regex: `^sess_${rawShort}` } },
          { id: { $regex: `^sess_${rawShort}` } },
        ],
      };
      if (expectedVersion !== undefined && expectedVersion !== null) {
        filter.version = Number(expectedVersion);
      }

      const res = await col.findOneAndUpdate(
        filter,
        {
          $set: setFields,
          $inc: { version: 1 },
        },
        { returnDocument: 'after' }
      );

      const doc = res?.value || res;
      if (!doc || !doc._id) return null;
      return InteractionSession.fromDocument(doc);
    }

    // In-memory atomic fallback
    let session = this.memoryStore.get(cleanId);
    if (!session && rawShort) {
      for (const [id, s] of this.memoryStore.entries()) {
        if (id.startsWith(`sess_${rawShort}`) || id.startsWith(rawShort)) {
          session = s;
          break;
        }
      }
    }
    if (!session) return null;

    if (expectedVersion !== undefined && expectedVersion !== null && session.version !== Number(expectedVersion)) {
      return null; // Version conflict
    }

    session.state = nextState;
    session.data = { ...session.data, ...nextData };
    session.status = nextStatus;
    session.version += 1;
    session.updatedAt = now;
    if (metadata) session.metadata = { ...session.metadata, ...metadata };
    if (lastInteractionId) session.lastInteractionId = String(lastInteractionId);
    if (expiresAt) session.expiresAt = expiresAt instanceof Date ? expiresAt : new Date(expiresAt);

    return session;
  }

  /**
   * Save or update full session
   * @param {InteractionSession} session
   * @returns {Promise<InteractionSession>}
   */
  async save(session) {
    const s = session instanceof InteractionSession ? session : new InteractionSession(session);
    const col = this._getCollection();

    if (col) {
      await col.updateOne({ _id: s.id }, { $set: s.toDocument() }, { upsert: true });
    } else {
      this.memoryStore.set(s.id, s);
    }

    return s;
  }

  /**
   * Delete session by ID
   * @param {string} sessionId
   * @returns {Promise<boolean>}
   */
  async delete(sessionId) {
    if (!sessionId) return false;
    const cleanId = sessionId.startsWith('sess_') ? sessionId : `sess_${sessionId}`;
    const col = this._getCollection();

    if (col) {
      const res = await col.deleteOne({ $or: [{ _id: cleanId }, { id: cleanId }] });
      return res.deletedCount > 0;
    }

    return this.memoryStore.delete(cleanId);
  }

  /**
   * Cleanup expired or terminal sessions older than specified retention period
   * Retains terminal state during active windows for debugging and idempotency.
   *
   * @param {number} [olderThanMs=86400000] - 24 hours default retention
   * @returns {Promise<number>} Number of pruned sessions
   */
  async cleanupStale(olderThanMs = 86400000) {
    const threshold = new Date(Date.now() - olderThanMs);
    const col = this._getCollection();

    if (col) {
      const res = await col.deleteMany({
        $or: [
          { status: { $in: [SessionStatus.COMPLETED, SessionStatus.CANCELLED, SessionStatus.FAILED] }, updatedAt: { $lt: threshold } },
          { expiresAt: { $lt: threshold } },
        ],
      });
      return res.deletedCount || 0;
    }

    let deleted = 0;
    const threshTime = threshold.getTime();
    for (const [id, s] of this.memoryStore.entries()) {
      if (
        (s.isTerminal() && s.updatedAt.getTime() < threshTime) ||
        s.expiresAt.getTime() < threshTime
      ) {
        this.memoryStore.delete(id);
        deleted++;
      }
    }
    return deleted;
  }

  /**
   * Ensure database indexes exist
   */
  async ensureIndexes() {
    const col = this._getCollection();
    if (!col) return;

    for (const idx of BotInteractionSessionIndexes) {
      try {
        await col.createIndex(idx.key, { unique: Boolean(idx.unique) });
      } catch (err) {
        // Ignore duplicate index creation errors
      }
    }
  }

  /**
   * Clear in-memory store (for testing)
   */
  clearMemory() {
    this.memoryStore.clear();
  }
}

const defaultSessionRepository = new SessionRepository();

module.exports = {
  SessionRepository,
  defaultSessionRepository,
};
