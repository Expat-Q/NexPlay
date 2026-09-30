const { InvalidTransitionError, InvalidSessionStateError } = require('./BotErrors');

/**
 * Standard Semantic Interaction Events
 */
const SemanticEvents = Object.freeze({
  BACK: 'BACK',
  HOME: 'HOME',
  CANCEL: 'CANCEL',
  REFRESH: 'REFRESH',
  INIT: 'INIT',
  SELECT: 'SELECT',
  SUBMIT: 'SUBMIT',
  CONFIRM: 'CONFIRM',
});

/**
 * Flow Definition Specification
 */
class FlowDefinition {
  /**
   * @param {Object} params
   * @param {string} params.flow - Flow identifier (e.g. 'challenge', 'tournament')
   * @param {string} [params.initialState='idle'] - Default entry state
   * @param {Object} params.states - Map of state configurations
   * @param {Object} [params.guards={}] - Flow-level shared guards
   * @param {number} [params.ttlMs=300000] - Flow-specific default TTL
   */
  constructor({
    flow,
    initialState = 'idle',
    states = {},
    guards = {},
    ttlMs = 300000,
  }) {
    if (!flow || typeof flow !== 'string') {
      throw new Error('FlowDefinition must specify a flow name string.');
    }
    this.flow = flow;
    this.name = flow;
    this.initialState = initialState;
    this.states = states || {};
    this.guards = guards || {};
    this.ttlMs = ttlMs;
  }
}

/**
 * Platform-Agnostic State Machine Evaluator
 */
class SessionStateMachine {
  constructor() {
    this.flowDefinitions = new Map();
  }

  /**
   * Register a flow definition
   * @param {FlowDefinition|Object} flowDef
   */
  registerFlow(flowDef) {
    const def = flowDef instanceof FlowDefinition ? flowDef : new FlowDefinition(flowDef);
    this.flowDefinitions.set(def.flow, def);
    return this;
  }

  /**
   * Get a flow definition
   * @param {string} flow
   * @returns {FlowDefinition|null}
   */
  getFlow(flow) {
    return this.flowDefinitions.get(flow) || null;
  }

  /**
   * Evaluate a proposed state transition against flow rules and guards
   *
   * @param {Object} params
   * @param {import('./InteractionSession').InteractionSession} params.session
   * @param {string} params.event
   * @param {Object} [params.payload={}]
   * @param {Object} [params.context={}]
   * @param {FlowDefinition} [params.flowDef=null]
   * @returns {Promise<{ targetState: string, isTerminal: boolean, reason?: string }>}
   */
  async evaluateTransition({
    session,
    event,
    payload = {},
    context = {},
    flowDef = null,
  }) {
    const upperEvent = String(event || '').toUpperCase();
    const currentFlow = flowDef || this.getFlow(session.flow);
    const currentState = session.state || 'idle';

    // If no explicit flow definition registered, permit basic state updates and semantic nav
    if (!currentFlow) {
      return this._evaluateDefaultFlow({ session, event: upperEvent, payload });
    }

    const stateConfig = currentFlow.states[currentState];
    if (!stateConfig && currentState !== 'idle') {
      throw new InvalidSessionStateError(currentState, `State "${currentState}" is not defined in flow "${currentFlow.flow}".`);
    }

    // Check state-level explicit transition
    let targetState = stateConfig?.transitions?.[upperEvent];

    // Check global semantic fallback if not explicitly defined in state
    if (!targetState) {
      if (upperEvent === SemanticEvents.CANCEL) {
        targetState = 'cancelled';
      } else if (upperEvent === SemanticEvents.HOME) {
        targetState = currentFlow.initialState || 'idle';
      } else if (upperEvent === SemanticEvents.BACK) {
        targetState = this._resolveBackState(session, currentFlow);
      } else if (upperEvent === SemanticEvents.REFRESH) {
        targetState = currentState;
      }
    }

    if (!targetState) {
      throw new InvalidTransitionError(
        currentState,
        upperEvent,
        `No transition defined from state "${currentState}" for event "${upperEvent}" in flow "${currentFlow.flow}".`
      );
    }

    // Evaluate guards if defined
    const guardFn = stateConfig?.guards?.[upperEvent] || currentFlow.guards?.[upperEvent];
    if (typeof guardFn === 'function') {
      try {
        const allowed = await guardFn(session, upperEvent, payload, context);
        if (!allowed) {
          throw new InvalidTransitionError(
            currentState,
            upperEvent,
            `Guard rejected transition from "${currentState}" on event "${upperEvent}".`
          );
        }
      } catch (err) {
        if (err instanceof InvalidTransitionError) throw err;
        throw new InvalidTransitionError(
          currentState,
          upperEvent,
          `Guard validation failed: ${err.message}`,
          err
        );
      }
    }

    const isTerminal = targetState === 'completed' || targetState === 'cancelled' || targetState === 'failed';
    return {
      targetState,
      isTerminal,
    };
  }

  /**
   * Resolve target state for BACK navigation using session history
   */
  _resolveBackState(session, currentFlow) {
    const history = session.metadata?.stateHistory;
    if (Array.isArray(history) && history.length > 0) {
      // Pop previous state
      return history[history.length - 1];
    }
    return currentFlow?.initialState || 'idle';
  }

  /**
   * Default fallback for unregistered ad-hoc flows
   */
  _evaluateDefaultFlow({ session, event, payload }) {
    if (event === SemanticEvents.CANCEL) {
      return { targetState: 'cancelled', isTerminal: true };
    }
    if (event === SemanticEvents.HOME) {
      return { targetState: 'idle', isTerminal: false };
    }
    if (event === SemanticEvents.REFRESH) {
      return { targetState: session.state || 'idle', isTerminal: false };
    }
    if (event === SemanticEvents.BACK) {
      const history = session.metadata?.stateHistory;
      const targetState = (Array.isArray(history) && history.length > 0) ? history[history.length - 1] : 'idle';
      return { targetState, isTerminal: false };
    }

    // If payload contains targetState
    if (payload?.targetState) {
      return { targetState: payload.targetState, isTerminal: false };
    }

    throw new InvalidTransitionError(
      session.state || 'idle',
      event,
      `Cannot transition from state "${session.state}" on event "${event}" without flow definition.`
    );
  }
}

const defaultStateMachine = new SessionStateMachine();

module.exports = {
  SemanticEvents,
  FlowDefinition,
  SessionStateMachine,
  defaultStateMachine,
};
