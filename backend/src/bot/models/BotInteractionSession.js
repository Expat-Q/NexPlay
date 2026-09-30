/**
 * BotInteractionSession MongoDB Schema & Index Helper
 *
 * Defines collection structure and index definitions for persistent Bot V2 Interaction Sessions.
 */

const COLLECTION_NAME = 'bot_interaction_sessions';

const BotInteractionSessionIndexes = [
  { key: { id: 1 }, unique: true },
  { key: { userId: 1, status: 1 } },
  { key: { platform: 1, platformUserId: 1, status: 1 } },
  { key: { expiresAt: 1 } },
];

module.exports = {
  COLLECTION_NAME,
  BotInteractionSessionIndexes,
};
