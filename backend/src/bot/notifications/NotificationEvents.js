const { v4: uuidv4 } = require('uuid');

/**
 * Normalized Bot Notification Event Types
 */
const NotificationType = Object.freeze({
  // Matchmaking & Live Multiplayer
  MATCH_FOUND: 'MATCH_FOUND',
  MATCH_STARTED: 'MATCH_STARTED',
  MATCH_COMPLETED: 'MATCH_COMPLETED',

  // 1v1 Duels & Challenges
  CHALLENGE_RECEIVED: 'CHALLENGE_RECEIVED',
  CHALLENGE_ACCEPTED: 'CHALLENGE_ACCEPTED',
  CHALLENGE_DECLINED: 'CHALLENGE_DECLINED',
  CHALLENGE_EXPIRED: 'CHALLENGE_EXPIRED',

  // Tournaments
  TOURNAMENT_JOINED: 'TOURNAMENT_JOINED',
  TOURNAMENT_STARTING: 'TOURNAMENT_STARTING',
  TOURNAMENT_STARTED: 'TOURNAMENT_STARTED',
  TOURNAMENT_MATCH_READY: 'TOURNAMENT_MATCH_READY',
  TOURNAMENT_ADVANCED: 'TOURNAMENT_ADVANCED',
  TOURNAMENT_ELIMINATED: 'TOURNAMENT_ELIMINATED',
  TOURNAMENT_COMPLETED: 'TOURNAMENT_COMPLETED',

  // Progression
  DAILY_AVAILABLE: 'DAILY_AVAILABLE',
});

/**
 * Normalized Notification Category mapping for User Preferences
 */
const NotificationCategory = Object.freeze({
  [NotificationType.MATCH_FOUND]: 'matches',
  [NotificationType.MATCH_STARTED]: 'matches',
  [NotificationType.MATCH_COMPLETED]: 'matches',

  [NotificationType.CHALLENGE_RECEIVED]: 'challenges',
  [NotificationType.CHALLENGE_ACCEPTED]: 'challenges',
  [NotificationType.CHALLENGE_DECLINED]: 'challenges',
  [NotificationType.CHALLENGE_EXPIRED]: 'challenges',

  [NotificationType.TOURNAMENT_JOINED]: 'tournaments',
  [NotificationType.TOURNAMENT_STARTING]: 'tournaments',
  [NotificationType.TOURNAMENT_STARTED]: 'tournaments',
  [NotificationType.TOURNAMENT_MATCH_READY]: 'tournaments',
  [NotificationType.TOURNAMENT_ADVANCED]: 'tournaments',
  [NotificationType.TOURNAMENT_ELIMINATED]: 'tournaments',
  [NotificationType.TOURNAMENT_COMPLETED]: 'tournaments',

  [NotificationType.DAILY_AVAILABLE]: 'daily',
});

/**
 * Factory to create a standardized, platform-neutral Bot Notification Event
 *
 * @param {Object} params
 * @param {string} params.type - One of NotificationType
 * @param {string} [params.eventId] - Unique event identifier (for idempotency)
 * @param {string} [params.userId] - Canonical NexPlay user ID (Recipient)
 * @param {'discord'|'telegram'} [params.platform] - Specific target platform override
 * @param {string} [params.platformUserId] - Platform-specific snowflake / chat ID
 * @param {string} [params.guildId] - Server / Community ID for announcements
 * @param {string} [params.channelId] - Target channel ID for community broadcasts
 * @param {boolean} [params.isCommunity=false] - True if community broadcast rather than private DM
 * @param {Object} [params.payload={}] - Event-specific data (e.g. game, opponent, roomId)
 * @param {Object} [params.metadata={}] - Origin and timestamp metadata
 * @returns {Object}
 */
function createNotificationEvent({
  type,
  eventId = null,
  userId = null,
  platform = null,
  platformUserId = null,
  guildId = null,
  channelId = null,
  isCommunity = false,
  payload = {},
  metadata = {},
} = {}) {
  if (!type || !NotificationType[type]) {
    throw new Error(`Invalid or unsupported NotificationType: "${type}"`);
  }

  return {
    type,
    category: NotificationCategory[type] || 'general',
    eventId: eventId || `ev_${uuidv4()}`,
    userId: userId ? String(userId) : null,
    platform: platform ? String(platform).toLowerCase() : null,
    platformUserId: platformUserId ? String(platformUserId) : null,
    guildId: guildId ? String(guildId) : null,
    channelId: channelId ? String(channelId) : null,
    isCommunity: Boolean(isCommunity),
    payload: { ...(payload || {}) },
    metadata: {
      createdAt: new Date().toISOString(),
      ...(metadata || {}),
    },
  };
}

module.exports = {
  NotificationType,
  NotificationCategory,
  createNotificationEvent,
};
