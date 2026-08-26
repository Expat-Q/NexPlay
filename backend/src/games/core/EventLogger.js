const { v4: uuidv4 } = require('uuid');
const { getDatabase } = require('../../config/database.config');

class EventLogger {
  /**
   * Log an immutable sequence-ordered game event
   */
  async logEvent(gameId, playerId, eventType, payload = {}) {
    const db = getDatabase();

    // Get current event count for game
    const counter = await db.collection('game_event_counters').findOneAndUpdate(
      { gameId },
      { $inc: { seq: 1 } },
      { upsert: true, returnDocument: 'after' }
    );
    const sequenceNumber = counter?.seq || 1;

    const eventDoc = {
      id: uuidv4(),
      gameId,
      sequenceNumber,
      playerId,
      eventType,
      payload,
      createdAt: new Date(),
    };

    await db.collection('game_events').insertOne(eventDoc);
    return eventDoc;
  }

  /**
   * Retrieve all sequence-ordered events for a game session (Replay Builder)
   */
  async getGameEvents(gameId) {
    const db = getDatabase();
    return db.collection('game_events')
      .find({ gameId })
      .sort({ sequenceNumber: 1 })
      .toArray();
  }
}

module.exports = new EventLogger();
