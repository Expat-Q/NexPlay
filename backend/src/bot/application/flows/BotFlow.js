const { BotError } = require('../../core/BotErrors');

/**
 * Standardized Application Result Container
 */
class ApplicationResult {
  /**
   * @param {Object} params
   * @param {boolean} [params.ok=true]
   * @param {string} [params.flow=null]
   * @param {string} [params.state=null]
   * @param {Object} [params.session=null]
   * @param {Object} [params.viewModel=null]
   * @param {Array<Object>} [params.effects=[]]
   * @param {Object} [params.error=null]
   * @param {Object} [params.metadata={}]
   */
  constructor({
    ok = true,
    flow = null,
    state = null,
    session = null,
    viewModel = null,
    effects = [],
    error = null,
    metadata = {},
  } = {}) {
    this.ok = Boolean(ok);
    this.flow = flow;
    this.state = state;
    this.session = session ? (typeof session.toJSON === 'function' ? session.toJSON() : session) : null;
    this.viewModel = viewModel || null;
    this.effects = Array.isArray(effects) ? effects : [];
    this.error = error || null;
    this.metadata = metadata || {};
    this.timestamp = Date.now();
  }

  get isSuccess() {
    return this.ok;
  }

  /**
   * Factory for successful results
   */
  static success({
    flow = null,
    state = null,
    session = null,
    viewModel = null,
    effects = [],
    metadata = {},
  } = {}) {
    return new ApplicationResult({
      ok: true,
      flow,
      state: state || session?.state || 'idle',
      session,
      viewModel,
      effects,
      metadata,
    });
  }

  static ok(viewModel, options = {}) {
    return ApplicationResult.success({
      viewModel,
      ...options,
    });
  }

  /**
   * Factory for failure results
   */
  static error(err, { flow = null, session = null, metadata = {} } = {}) {
    const isBotError = err instanceof BotError || Boolean(err?.userMessage || err?.code);
    const userMessage = err?.userMessage || err?.message || 'An unexpected error occurred. Please try again later.';
    return new ApplicationResult({
      ok: false,
      flow,
      session,
      metadata,
      error: {
        code: isBotError ? (err.code || 'INTERNAL_ERROR') : 'INTERNAL_ERROR',
        message: userMessage,
        userMessage: userMessage,
        statusCode: isBotError ? (err.statusCode || 500) : 500,
        developerMessage: err?.message || userMessage,
        retryable: isBotError ? [408, 429, 502, 503, 504].includes(err.statusCode) : false,
      },
    });
  }

  toJSON() {
    return {
      ok: this.ok,
      flow: this.flow,
      state: this.state,
      session: this.session,
      viewModel: this.viewModel,
      effects: this.effects,
      error: this.error,
      metadata: this.metadata,
      timestamp: this.timestamp,
    };
  }
}

/**
 * Base Application Flow Interface
 *
 * All domain orchestrators (e.g. HomeFlow, ChallengeFlow, TournamentFlow) inherit from BotFlow.
 */
class BotFlow {
  /**
   * @param {Object} params
   * @param {string} params.name - Flow name identifier
   * @param {boolean} [params.isSessionBound=false] - Whether this flow requires an active multi-step session
   * @param {import('../../core/SessionStateMachine').FlowDefinition} [params.flowDefinition=null] - State machine definition
   */
  constructor({
    name,
    isSessionBound = false,
    flowDefinition = null,
  }) {
    if (!name || typeof name !== 'string') {
      throw new Error('BotFlow must have a valid name string.');
    }
    this.name = name;
    this.isSessionBound = Boolean(isSessionBound);
    this.flowDefinition = flowDefinition || null;
  }

  /**
   * Primary entry point for flow execution
   *
   * @param {import('../../core/InteractionContext').InteractionContext} context
   * @param {import('../../core/InteractionSession').InteractionSession|null} session
   * @returns {Promise<ApplicationResult>}
   */
  async handle(context, session = null) {
    throw new Error(`BotFlow "${this.name}" must implement handle(context, session)`);
  }
}

module.exports = {
  BotFlow,
  ApplicationResult,
};
