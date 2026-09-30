const databaseConfig = require('../../config/database.config');
const {
  AnalyticsEventNames,
  normalizeEventEnvelope,
} = require('./AnalyticsEvents');

const SENSITIVE_KEY_PATTERNS = [
  /private_?key/i,
  /secret/i,
  /token/i,
  /password/i,
  /signature/i,
  /init_?data/i,
  /authorization/i,
  /auth_?token/i,
  /cookie/i,
  /session_?secret/i,
  /seed_?phrase/i,
  /mnemonic/i,
];

class AnalyticsService {
  constructor({ db = null, collectionName = 'analytics_events', bufferSize = 50 } = {}) {
    this.db = db;
    this.collectionName = collectionName;
    this.bufferSize = bufferSize;
    this._initialized = false;
    this._eventBuffer = [];
  }

  /**
   * Recursively redact sensitive information from telemetry metadata
   */
  sanitizeMetadata(metadata) {
    if (!metadata || typeof metadata !== 'object') return {};

    const sanitized = {};

    for (const [key, value] of Object.entries(metadata)) {
      const isSensitiveKey = SENSITIVE_KEY_PATTERNS.some((pattern) => pattern.test(key));
      if (isSensitiveKey) {
        sanitized[key] = '[REDACTED]';
        continue;
      }

      if (value && typeof value === 'object' && !Array.isArray(value) && !(value instanceof Date)) {
        sanitized[key] = this.sanitizeMetadata(value);
      } else if (Array.isArray(value)) {
        sanitized[key] = value.map((item) =>
          typeof item === 'object' && item !== null ? this.sanitizeMetadata(item) : item
        );
      } else if (typeof value === 'string' && value.length > 2000) {
        // Truncate overly long freeform text payloads to avoid telemetry bloat
        sanitized[key] = `${value.slice(0, 2000)}...[TRUNCATED]`;
      } else {
        sanitized[key] = value;
      }
    }

    return sanitized;
  }

  /**
   * Ensure database indexes exist on analytics_events collection
   */
  async ensureIndexes() {
    if (this._initialized) return;
    try {
      const db = this.db || (databaseConfig.getDatabase ? databaseConfig.getDatabase() : null);
      if (db) {
        const col = db.collection(this.collectionName);
        await col.createIndex({ occurredAt: -1 }).catch(() => {});
        await col.createIndex({ event: 1, occurredAt: -1 }).catch(() => {});
        await col.createIndex({ userId: 1, occurredAt: -1 }).catch(() => {});
        await col.createIndex({ platform: 1, feature: 1 }).catch(() => {});
        this._initialized = true;
      }
    } catch (err) {
      // Non-blocking
    }
  }

  /**
   * Core Non-Blocking Telemetry Tracking Method
   *
   * @param {string|Object} event - Event name string or raw event object
   * @param {Object} [payload] - Event payload if event name is provided as first argument
   * @returns {Promise<{ success: boolean, eventId?: string }>}
   */
  async track(event, payload = {}) {
    try {
      let rawEvent = {};
      if (typeof event === 'string') {
        rawEvent = { event, ...payload };
      } else if (typeof event === 'object' && event !== null) {
        rawEvent = { ...event, ...payload };
      }

      const normalized = normalizeEventEnvelope(rawEvent);
      normalized.metadata = this.sanitizeMetadata(normalized.metadata);

      // In-memory buffer for immediate testing and resilience
      this._eventBuffer.push(normalized);
      if (this._eventBuffer.length > this.bufferSize * 10) {
        this._eventBuffer.splice(0, this._eventBuffer.length - this.bufferSize * 5);
      }

      const db = this.db || (databaseConfig.getDatabase ? databaseConfig.getDatabase() : null);
      if (db) {
        await this.ensureIndexes();
        await db.collection(this.collectionName).insertOne(normalized);
      }

      return { success: true, eventId: normalized.eventId };
    } catch (err) {
      // TELEMETRY IS STRICTLY NON-BLOCKING: Log warning and never throw
      console.warn('[AnalyticsService.track Warning]:', err.message);
      return { success: false, error: err.message };
    }
  }

  /**
   * Query event statistics across features and time ranges
   */
  async getEventStats({
    from = null,
    to = null,
    event = null,
    platform = null,
    feature = null,
    limit = 100,
  } = {}) {
    try {
      const db = this.db || (databaseConfig.getDatabase ? databaseConfig.getDatabase() : null);
      if (!db) {
        // In-memory fallback for unit tests
        return this._eventBuffer
          .filter((e) => {
            if (event && e.event !== event) return false;
            if (platform && e.platform !== platform) return false;
            if (feature && e.feature !== feature) return false;
            if (from && e.occurredAt < new Date(from)) return false;
            if (to && e.occurredAt > new Date(to)) return false;
            return true;
          })
          .slice(-limit);
      }

      const query = {};
      if (event) query.event = event;
      if (platform) query.platform = platform;
      if (feature) query.feature = feature;
      if (from || to) {
        query.occurredAt = {};
        if (from) query.occurredAt.$gte = new Date(from);
        if (to) query.occurredAt.$lte = new Date(to);
      }

      return await db
        .collection(this.collectionName)
        .find(query)
        .sort({ occurredAt: -1 })
        .limit(limit)
        .toArray();
    } catch (err) {
      console.warn('[AnalyticsService.getEventStats Warning]:', err.message);
      return [];
    }
  }

  /**
   * Get telemetry funnel sequence for a specific user
   */
  async getUserFunnel(userId) {
    if (!userId) return [];
    try {
      const db = this.db || (databaseConfig.getDatabase ? databaseConfig.getDatabase() : null);
      if (!db) {
        return this._eventBuffer.filter((e) => e.userId === String(userId));
      }

      return await db
        .collection(this.collectionName)
        .find({ userId: String(userId) })
        .sort({ occurredAt: 1 })
        .limit(500)
        .toArray();
    } catch (err) {
      return [];
    }
  }

  /**
   * Calculate Daily Active Users from telemetry events
   */
  async getDailyActiveUsers({ days = 7 } = {}) {
    try {
      const db = this.db || (databaseConfig.getDatabase ? databaseConfig.getDatabase() : null);
      const cutoff = new Date(Date.now() - days * 24 * 60 * 60 * 1000);

      if (!db) {
        const unique = new Set(
          this._eventBuffer.filter((e) => e.userId && e.occurredAt >= cutoff).map((e) => e.userId)
        );
        return unique.size;
      }

      const distinctUsers = await db
        .collection(this.collectionName)
        .distinct('userId', { occurredAt: { $gte: cutoff }, userId: { $ne: null } });

      return distinctUsers.length;
    } catch (err) {
      return 0;
    }
  }

  /**
   * Clear in-memory buffer (for unit testing)
   */
  clearBuffer() {
    this._eventBuffer = [];
  }
}

const defaultInstance = new AnalyticsService();

module.exports = defaultInstance;
module.exports.AnalyticsService = AnalyticsService;
module.exports.AnalyticsEvents = AnalyticsEventNames;
