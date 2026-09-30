const { NotificationCategory } = require('./NotificationEvents');

/**
 * NotificationPolicy
 * Evaluates delivery eligibility, user preferences, rate-limiting, and idempotency deduplication.
 */
class NotificationPolicy {
  constructor({ dedupeTtlMs = 10 * 60 * 1000, maxDedupeEntries = 5000 } = {}) {
    this.dedupeTtlMs = dedupeTtlMs;
    this.maxDedupeEntries = maxDedupeEntries;
    this.seenKeys = new Map(); // key -> timestamp
  }

  /**
   * Generates a composite deduplication key
   * @param {Object} event
   * @param {string} [targetId]
   * @returns {string}
   */
  getDeduplicationKey(event, targetId = null) {
    const eid = event.eventId || 'no-event-id';
    const target = targetId || event.platformUserId || event.userId || event.channelId || 'global';
    const type = event.type || 'unknown';
    return `${eid}:${target}:${type}`;
  }

  /**
   * Checks if an event delivery is a duplicate and records it if not.
   * @param {Object} event
   * @param {string} [targetId]
   * @returns {boolean} true if already seen/duplicate
   */
  isDuplicate(event, targetId = null) {
    this._cleanupExpired();

    const key = this.getDeduplicationKey(event, targetId);
    const now = Date.now();

    if (this.seenKeys.has(key)) {
      const timestamp = this.seenKeys.get(key);
      if (now - timestamp < this.dedupeTtlMs) {
        return true;
      }
    }

    // Record new key
    if (this.seenKeys.size >= this.maxDedupeEntries) {
      // Remove oldest entry
      const oldestKey = this.seenKeys.keys().next().value;
      if (oldestKey) this.seenKeys.delete(oldestKey);
    }

    this.seenKeys.set(key, now);
    return false;
  }

  /**
   * Determines if a user permits notifications for a given event category.
   *
   * @param {Object} event
   * @param {Object} user - NexPlay User entity from DB
   * @returns {{ allowed: boolean, reason?: string }}
   */
  evaluateUserPreferences(event, user) {
    if (!user) {
      // If user entity not found, allow by default if platform IDs exist
      return { allowed: true };
    }

    // Check master notification toggle
    const prefs = user.notificationPreferences || user.botPreferences || {};
    if (prefs.enabled === false || prefs.muted === true) {
      return { allowed: false, reason: 'Notifications globally disabled by user' };
    }

    // Check category specific toggle (matches, challenges, tournaments, daily)
    const category = event.category || NotificationCategory[event.type] || 'general';
    if (prefs[category] === false) {
      return { allowed: false, reason: `Category "${category}" disabled in user preferences` };
    }

    // Direct Messages toggle check
    if (!event.isCommunity && prefs.directMessages === false) {
      return { allowed: false, reason: 'Direct messages disabled in user preferences' };
    }

    return { allowed: true };
  }

  /**
   * Cleans up expired deduplication entries
   * @private
   */
  _cleanupExpired() {
    const now = Date.now();
    for (const [key, timestamp] of this.seenKeys.entries()) {
      if (now - timestamp >= this.dedupeTtlMs) {
        this.seenKeys.delete(key);
      }
    }
  }

  /**
   * Clears internal state (useful in testing)
   */
  clear() {
    this.seenKeys.clear();
  }
}

module.exports = { NotificationPolicy };
