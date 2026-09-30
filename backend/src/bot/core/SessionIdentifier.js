/**
 * Compact Session Identifier Codec
 *
 * Generates and parses deterministic, compact, opaque identifiers for Discord custom IDs
 * and Telegram callback_data without exposing raw database IDs or sensitive credentials.
 *
 * Requirements:
 * - Discord custom_id limit: <= 100 characters
 * - Telegram callback_data limit: <= 64 UTF-8 bytes
 * - Format: nx:s:<flow>:<shortId>:<action>
 */

const PREFIX = 'nx:s';

class SessionIdentifier {
  /**
   * Format a compact interaction identifier
   * @param {Object} params
   * @param {string} params.flow - e.g. 'duel', 'tourn', 'setup'
   * @param {string} params.sessionId - e.g. 'sess_12345678-...'
   * @param {string} [params.action='act'] - e.g. 'sel', 'next', 'back', 'cfm'
   * @param {string} [params.param=''] - optional compact parameter
   * @returns {string}
   */
  static format({ flow, sessionId, action = 'act', param = '' }) {
    if (!flow || !sessionId) {
      throw new Error('SessionIdentifier.format requires both flow and sessionId');
    }

    // Extract short token from session ID if full uuid (e.g. sess_d29b1397 -> d29b1397)
    const cleanId = String(sessionId).replace(/^sess_/, '');
    const shortId = cleanId.length > 8 ? cleanId.slice(0, 8) : cleanId;
    const cleanFlow = String(flow).toLowerCase().slice(0, 10);
    const cleanAction = String(action).toLowerCase().slice(0, 10);
    const cleanParam = param ? `:${String(param).slice(0, 12)}` : '';

    const id = `${PREFIX}:${cleanFlow}:${shortId}:${cleanAction}${cleanParam}`;
    return id;
  }

  /**
   * Alias / Helper for building session custom IDs
   */
  static buildSessionCustomId(flow, sessionId, action = 'act', param = '') {
    return SessionIdentifier.format({ flow, sessionId, action, param });
  }

  /**
   * Parse an incoming component custom_id / callback_data
   * @param {string} rawId
   * @returns {{ isSessionInteraction: boolean, flow?: string, shortId?: string, action?: string, param?: string }}
   */
  static parse(rawId) {
    if (!rawId || typeof rawId !== 'string' || !rawId.startsWith(PREFIX)) {
      return { isSessionInteraction: false };
    }

    const parts = rawId.split(':');
    // Format: ['nx', 's', flow, shortId, action, param?]
    if (parts.length < 5) {
      return { isSessionInteraction: false };
    }

    return {
      isSessionInteraction: true,
      prefix: `${parts[0]}:${parts[1]}`,
      flow: parts[2],
      shortId: parts[3],
      action: parts[4],
      param: parts[5] || null,
    };
  }

  /**
   * Match whether a session's ID corresponds to a parsed shortId
   * @param {string} fullSessionId
   * @param {string} shortId
   * @returns {boolean}
   */
  static matches(fullSessionId, shortId) {
    if (!fullSessionId || !shortId) return false;
    const cleanFull = String(fullSessionId).replace(/^sess_/, '');
    return cleanFull.startsWith(shortId);
  }
}

module.exports = {
  SessionIdentifier,
  SESSION_PREFIX: PREFIX,
};
