const { v4: uuidv4 } = require('uuid');

/**
 * Standard Canonical Event Names Catalog for NexPlay Product Telemetry
 */
const AnalyticsEventNames = {
  // Home & Navigation
  BOT_HOME_VIEWED: 'bot_home_viewed',
  DISCORD_HOME_VIEWED: 'discord_home_viewed',
  TELEGRAM_HOME_VIEWED: 'telegram_home_viewed',

  // Gaming & Arcade
  PLAY_OPENED: 'play_opened',
  GAME_MODE_SELECTED: 'game_mode_selected',
  GAME_STARTED: 'game_started',
  GAME_COMPLETED: 'game_completed',
  GAME_REMATCH_REQUESTED: 'game_rematch_requested',

  // Direct Challenges
  CHALLENGE_CREATED: 'challenge_created',
  CHALLENGE_ACCEPTED: 'challenge_accepted',
  CHALLENGE_DECLINED: 'challenge_declined',
  CHALLENGE_CANCELLED: 'challenge_cancelled',
  CHALLENGE_EXPIRED: 'challenge_expired',

  // Matchmaking
  MATCHMAKING_STARTED: 'matchmaking_started',
  MATCH_FOUND: 'match_found',
  MATCHMAKING_CANCELLED: 'matchmaking_cancelled',
  MATCHMAKING_TIMED_OUT: 'matchmaking_timed_out',

  // Tournaments
  TOURNAMENT_VIEWED: 'tournament_viewed',
  TOURNAMENT_BRACKET_VIEWED: 'tournament_bracket_viewed',
  TOURNAMENT_CREATED: 'tournament_created',
  TOURNAMENT_JOINED: 'tournament_joined',
  TOURNAMENT_LEFT: 'tournament_left',
  TOURNAMENT_ROUND_ADVANCED: 'tournament_round_advanced',
  TOURNAMENT_COMPLETED: 'tournament_completed',

  // Community & NFT Gating
  NFT_GATE_VIEWED: 'nft_gate_viewed',
  NFT_VERIFICATION_ATTEMPTED: 'nft_verification_attempted',
  NFT_VERIFICATION_SUCCEEDED: 'nft_verification_succeeded',
  NFT_VERIFICATION_FAILED: 'nft_verification_failed',
  NFT_ROLE_SYNCED: 'nft_role_synced',
  SERVER_SETUP_UPDATED: 'server_setup_updated',

  // Notifications
  NOTIFICATION_SENT: 'notification_sent',
  NOTIFICATION_DELIVERED: 'notification_delivered',
  NOTIFICATION_CLICKED: 'notification_clicked',
  NOTIFICATION_FAILED: 'notification_failed',

  // Profile & Progression
  PROFILE_VIEWED: 'profile_viewed',
  DAILY_CHECKIN_CLAIMED: 'daily_checkin_claimed',
  LEADERBOARD_VIEWED: 'leaderboard_viewed',

  // Interaction Router & System
  INTERACTION_DISPATCHED: 'interaction_dispatched',
  INTERACTION_SUCCEEDED: 'interaction_succeeded',
  INTERACTION_FAILED: 'interaction_failed',
};

const VALID_PLATFORMS = new Set(['discord', 'telegram', 'web', 'system', 'unknown']);
const VALID_FEATURES = new Set([
  'gaming',
  'matchmaking',
  'challenge',
  'tournament',
  'daily',
  'profile',
  'leaderboard',
  'gating',
  'notification',
  'setup',
  'home',
  'system',
]);

/**
 * Validate and normalize telemetry event envelope
 */
function normalizeEventEnvelope(raw = {}) {
  const eventName = String(raw.event || raw.name || 'unknown_event').trim().toLowerCase();
  const eventId = raw.eventId || uuidv4();
  const userId = raw.userId ? String(raw.userId) : null;
  const platform = VALID_PLATFORMS.has(String(raw.platform).toLowerCase())
    ? String(raw.platform).toLowerCase()
    : 'unknown';
  const surface = raw.surface ? String(raw.surface) : platform;
  const feature = VALID_FEATURES.has(String(raw.feature).toLowerCase())
    ? String(raw.feature).toLowerCase()
    : 'system';
  const action = raw.action ? String(raw.action) : eventName;
  const occurredAt = raw.occurredAt instanceof Date ? raw.occurredAt : new Date(raw.occurredAt || Date.now());

  return {
    eventId,
    event: eventName,
    userId,
    platform,
    surface,
    feature,
    action,
    metadata: typeof raw.metadata === 'object' && raw.metadata !== null ? { ...raw.metadata } : {},
    occurredAt,
  };
}

module.exports = {
  AnalyticsEventNames,
  VALID_PLATFORMS,
  VALID_FEATURES,
  normalizeEventEnvelope,
};
