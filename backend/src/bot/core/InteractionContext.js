const { InteractionTypes } = require('./BotEvents');

/**
 * Platform-Agnostic Normalized Interaction Context
 *
 * Serves as the standard contract bridging platform-specific adapters
 * (Discord Gateway/Webhooks, Telegram Updates) and Bot V2 Application Handlers.
 */
class InteractionContext {
  /**
   * @param {Object} params
   * @param {'discord'|'telegram'|'web'} [params.platform='discord']
   * @param {string} [params.type=InteractionTypes.COMMAND] - Normalized interaction type
   * @param {string} [params.userId=null] - Canonical NexPlay user ID
   * @param {string} [params.platformUserId=null] - Discord Snowflake / Telegram ID
   * @param {string} [params.interactionId=null] - Idempotency interaction ID
   * @param {string} [params.sessionId=null] - Target session ID (if known)
   * @param {string} [params.flow=null] - Explicit flow name target
   * @param {string} [params.event=null] - Semantic event / action type
   * @param {string} [params.action=null] - Alias for event
   * @param {Object} [params.payload={}] - Interaction payload data
   * @param {Object} [params.params={}] - Alias for payload
   * @param {string} [params.locale='en']
   * @param {string} [params.guildId=null] - Guild/Server or Chat ID
   * @param {string} [params.channelId=null] - Channel ID
   * @param {Object} [params.metadata={}]
   * @param {import('./InteractionSession').InteractionSession} [params.session=null] - Active session reference
   * @param {Object} [params.transitionResult=null] - Transition result payload
   * @param {Object} [params.rawInteraction=null] - Reference to underlying raw platform object (non-serialized)
   */
  constructor({
    platform = 'discord',
    type = InteractionTypes.COMMAND,
    userId = null,
    platformUserId = null,
    interactionId = null,
    sessionId = null,
    flow = null,
    event = null,
    action = null,
    payload = {},
    params = {},
    locale = 'en',
    guildId = null,
    channelId = null,
    metadata = {},
    session = null,
    transitionResult = null,
    rawInteraction = null,
  } = {}) {
    this.platform = (platform || 'discord').toLowerCase();
    this.type = type || InteractionTypes.COMMAND;
    this.userId = userId ? String(userId) : null;
    this.platformUserId = platformUserId ? String(platformUserId) : null;
    this.interactionId = interactionId ? String(interactionId) : `int_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    this.sessionId = sessionId || session?.id || null;
    this.flow = flow || session?.flow || null;
    this.event = (event || action) ? String(event || action).toUpperCase() : null;
    this.payload = payload && Object.keys(payload).length > 0 ? payload : (params || {});
    this.locale = locale || 'en';
    this.guildId = guildId ? String(guildId) : null;
    this.channelId = channelId ? String(channelId) : null;
    this.metadata = metadata || {};
    this.session = session || null;
    this.transitionResult = transitionResult || null;
    this.rawInteraction = rawInteraction;
    this.timestamp = Date.now();
  }

  // Alias action to event
  get action() {
    return this.event;
  }

  set action(val) {
    this.event = val ? String(val).toUpperCase() : null;
  }

  get params() {
    return this.payload;
  }

  set params(val) {
    this.payload = val || {};
  }

  /**
   * Check if the context matches a specific event
   * @param {string} eventName
   * @returns {boolean}
   */
  isEvent(eventName) {
    if (!this.event || !eventName) return false;
    return this.event.toUpperCase() === eventName.toUpperCase();
  }

  /**
   * Check if the context matches a specific interaction type
   * @param {string} interactionType
   * @returns {boolean}
   */
  isType(interactionType) {
    if (!this.type || !interactionType) return false;
    return this.type.toLowerCase() === interactionType.toLowerCase();
  }

  /**
   * Check if the event is a standard semantic navigation action
   * @returns {boolean}
   */
  isSemanticNavigation() {
    const navEvents = ['BACK', 'HOME', 'CANCEL', 'REFRESH', 'CLOSE'];
    return Boolean(this.event && navEvents.includes(this.event.toUpperCase()));
  }

  /**
   * Retrieve a payload parameter safely
   * @param {string} key
   * @param {*} [defaultValue=null]
   * @returns {*}
   */
  getParam(key, defaultValue = null) {
    if (this.payload && this.payload[key] !== undefined) {
      return this.payload[key];
    }
    return defaultValue;
  }

  /**
   * Serialize cleanly without circular references or raw platform SDK objects
   */
  toJSON() {
    return {
      platform: this.platform,
      type: this.type,
      userId: this.userId,
      platformUserId: this.platformUserId,
      interactionId: this.interactionId,
      sessionId: this.sessionId,
      flow: this.flow,
      event: this.event,
      action: this.event,
      payload: this.payload,
      locale: this.locale,
      guildId: this.guildId,
      channelId: this.channelId,
      metadata: this.metadata,
      session: this.session ? this.session.toJSON() : null,
      transitionResult: this.transitionResult,
      timestamp: this.timestamp,
    };
  }

  /**
   * Factory: Build InteractionContext from a Discord Interaction
   */
  static fromDiscord(interaction, { userId = null, event = null, type = InteractionTypes.COMMAND, payload = {}, sessionId = null, session = null, flow = null } = {}) {
    const member = interaction.member || {};
    const user = member.user || interaction.user || {};
    const platformUserId = user.id ? String(user.id) : null;
    const guildId = interaction.guild_id || interaction.guildId || null;
    const channelId = interaction.channel_id || interaction.channelId || null;
    const interactionId = interaction.id || `disc_${Date.now()}`;

    return new InteractionContext({
      platform: 'discord',
      type,
      userId,
      platformUserId,
      interactionId,
      sessionId: sessionId || session?.id || null,
      flow,
      event,
      payload,
      locale: interaction.locale || 'en',
      guildId,
      channelId,
      metadata: {
        username: user.username,
        discriminator: user.discriminator,
      },
      session,
      rawInteraction: interaction,
    });
  }

  /**
   * Factory: Build InteractionContext from a Telegram Update / Callback
   */
  static fromTelegram(update, { userId = null, event = null, type = InteractionTypes.CALLBACK, payload = {}, sessionId = null, session = null, flow = null } = {}) {
    const callbackQuery = update.callback_query;
    const message = update.message || (callbackQuery && callbackQuery.message);
    const from = (callbackQuery && callbackQuery.from) || (message && message.from) || {};
    const platformUserId = from.id ? String(from.id) : null;
    const chatId = message && message.chat ? String(message.chat.id) : null;
    const interactionId = callbackQuery ? callbackQuery.id : (update.update_id ? `tg_${update.update_id}` : `tg_${Date.now()}`);

    return new InteractionContext({
      platform: 'telegram',
      type,
      userId,
      platformUserId,
      interactionId,
      sessionId: sessionId || session?.id || null,
      flow,
      event,
      payload,
      locale: from.language_code || 'en',
      guildId: chatId,
      channelId: chatId,
      metadata: {
        username: from.username,
        firstName: from.first_name,
        lastName: from.last_name,
      },
      session,
      rawInteraction: update,
    });
  }
}

module.exports = {
  InteractionContext,
};
