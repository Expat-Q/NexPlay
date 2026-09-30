/**
 * NexPlay Bot V2 Standardized Error Hierarchy
 *
 * Contract Requirements:
 * - Inherits from standard JavaScript Error
 * - Provides stable error codes for programmatic handling
 * - Provides safe, user-friendly messages suitable for chat embeds/replies
 * - Does not leak secrets, internal database details, or raw stack traces to users
 * - Supports optional underlying causes for debugging
 */

class BotError extends Error {
  /**
   * @param {string} code - Stable error code (e.g. 'UNAUTHORIZED', 'NOT_FOUND')
   * @param {string} userMessage - Safe user-facing message
   * @param {string} [developerMessage] - Optional diagnostic message for logs
   * @param {number} [statusCode=500] - Suggested HTTP/API status code
   * @param {Error} [cause] - Underlying root error
   */
  constructor(code = 'INTERNAL_ERROR', userMessage = 'An unexpected error occurred. Please try again later.', developerMessage = null, statusCode = 500, cause = null) {
    super(developerMessage || userMessage);
    this.name = this.constructor.name;
    this.code = code;
    this.userMessage = userMessage;
    this.statusCode = statusCode;
    this.cause = cause;

    if (Error.captureStackTrace) {
      Error.captureStackTrace(this, this.constructor);
    }
  }

  toJSON() {
    return {
      name: this.name,
      code: this.code,
      userMessage: this.userMessage,
      statusCode: this.statusCode,
    };
  }
}

class UnauthorizedError extends BotError {
  constructor(userMessage = 'You must link or authenticate your NexPlay account to perform this action.', developerMessage = null, cause = null) {
    super('UNAUTHORIZED', userMessage, developerMessage, 401, cause);
  }
}

class ForbiddenError extends BotError {
  constructor(userMessage = 'You do not have permission to execute this command or action.', developerMessage = null, cause = null) {
    super('FORBIDDEN', userMessage, developerMessage, 403, cause);
  }
}

class NotFoundError extends BotError {
  constructor(userMessage = 'The requested resource, game, or user was not found.', developerMessage = null, cause = null) {
    super('NOT_FOUND', userMessage, developerMessage, 404, cause);
  }
}

class ValidationError extends BotError {
  constructor(userMessage = 'Invalid input provided. Please check your command arguments.', developerMessage = null, cause = null) {
    super('VALIDATION_ERROR', userMessage, developerMessage, 400, cause);
  }
}

class ConflictError extends BotError {
  constructor(userMessage = 'This action conflicts with an existing active session, tournament, or link.', developerMessage = null, cause = null) {
    super('CONFLICT', userMessage, developerMessage, 409, cause);
  }
}

class ExternalServiceError extends BotError {
  constructor(userMessage = 'External service is temporarily unavailable. Please try again shortly.', developerMessage = null, cause = null) {
    super('EXTERNAL_SERVICE_ERROR', userMessage, developerMessage, 502, cause);
  }
}

class UnsupportedActionError extends BotError {
  constructor(actionName = 'Unknown Action', developerMessage = null, cause = null) {
    super('UNSUPPORTED_ACTION', `The action "${actionName}" is not supported or recognized.`, developerMessage, 400, cause);
  }
}

// ==========================================
// Phase 3 Session & State Machine Errors
// ==========================================

class SessionNotFoundError extends BotError {
  constructor(sessionId = null, developerMessage = null, cause = null) {
    const devMsg = developerMessage || (sessionId ? `Session "${sessionId}" not found.` : 'Session not found.');
    super('SESSION_NOT_FOUND', 'This interaction session could not be found or has already expired.', devMsg, 404, cause);
  }
}

class SessionExpiredError extends BotError {
  constructor(sessionId = null, developerMessage = null, cause = null) {
    const devMsg = developerMessage || (sessionId ? `Session "${sessionId}" has expired.` : 'Session has expired.');
    super('SESSION_EXPIRED', 'This interaction has expired due to inactivity. Please start a new one.', devMsg, 410, cause);
  }
}

class SessionCompletedError extends BotError {
  constructor(sessionId = null, developerMessage = null, cause = null) {
    const devMsg = developerMessage || (sessionId ? `Session "${sessionId}" is already completed.` : 'Session is completed.');
    super('SESSION_COMPLETED', 'This interaction has already been completed.', devMsg, 400, cause);
  }
}

class SessionCancelledError extends BotError {
  constructor(sessionId = null, developerMessage = null, cause = null) {
    const devMsg = developerMessage || (sessionId ? `Session "${sessionId}" was cancelled.` : 'Session was cancelled.');
    super('SESSION_CANCELLED', 'This interaction was cancelled.', devMsg, 400, cause);
  }
}

class SessionForbiddenError extends BotError {
  constructor(developerMessage = 'User does not own this interaction session.', cause = null) {
    super('SESSION_FORBIDDEN', 'You are not authorized to interact with this menu or action.', developerMessage, 403, cause);
  }
}

class SessionVersionConflictError extends BotError {
  constructor(expectedVersion = null, actualVersion = null, developerMessage = null, cause = null) {
    const devMsg = developerMessage || `Optimistic concurrency conflict: expected version ${expectedVersion}, but session is at version ${actualVersion}.`;
    super('SESSION_VERSION_CONFLICT', 'This menu has already been updated by another interaction. Please use the newest message.', devMsg, 409, cause);
  }
}

class SessionDuplicateInteractionError extends BotError {
  constructor(interactionId = null, developerMessage = null, cause = null) {
    const devMsg = developerMessage || `Interaction "${interactionId}" has already been processed.`;
    super('SESSION_DUPLICATE_INTERACTION', 'This action has already been processed.', devMsg, 200, cause);
  }
}

class InvalidTransitionError extends BotError {
  constructor(fromState, event, developerMessage = null, cause = null) {
    const devMsg = developerMessage || `Invalid transition from state "${fromState}" on event "${event}".`;
    super('INVALID_TRANSITION', 'This action is not valid in the current step.', devMsg, 400, cause);
  }
}

class InvalidSessionStateError extends BotError {
  constructor(state, developerMessage = null, cause = null) {
    const devMsg = developerMessage || `Invalid session state "${state}".`;
    super('INVALID_SESSION_STATE', 'Interaction session is in an invalid state.', devMsg, 400, cause);
  }
}

// ==========================================
// Phase 4 Routing & Dispatch Errors
// ==========================================

class InvalidInteractionError extends BotError {
  constructor(developerMessage = 'Malformed or incomplete interaction payload.', cause = null) {
    super('INVALID_INTERACTION', 'Invalid or malformed interaction payload.', developerMessage, 400, cause);
  }
}

class UnknownFlowError extends BotError {
  constructor(flowName = 'Unknown', developerMessage = null, cause = null) {
    const devMsg = developerMessage || `No flow registered for name "${flowName}".`;
    super('UNKNOWN_FLOW', `Flow "${flowName}" is not recognized or available.`, devMsg, 404, cause);
  }
}

class UnknownEventError extends BotError {
  constructor(eventName = 'Unknown', developerMessage = null, cause = null) {
    const devMsg = developerMessage || `No handler or flow found for event "${eventName}".`;
    super('UNKNOWN_EVENT', `Event "${eventName}" is not recognized.`, devMsg, 400, cause);
  }
}

class SessionRequiredError extends BotError {
  constructor(eventName = null, developerMessage = null, cause = null) {
    const devMsg = developerMessage || `Event "${eventName || 'action'}" requires an active session.`;
    super('SESSION_REQUIRED', 'This action requires an active session. Please start a new flow.', devMsg, 400, cause);
  }
}

module.exports = {
  BotError,
  UnauthorizedError,
  ForbiddenError,
  NotFoundError,
  ValidationError,
  ConflictError,
  ExternalServiceError,
  UnsupportedActionError,
  // Phase 3 Session Errors
  SessionNotFoundError,
  SessionExpiredError,
  SessionCompletedError,
  SessionCancelledError,
  SessionForbiddenError,
  SessionVersionConflictError,
  SessionDuplicateInteractionError,
  InvalidTransitionError,
  InvalidSessionStateError,
  // Phase 4 Routing Errors
  InvalidInteractionError,
  UnknownFlowError,
  UnknownEventError,
  SessionRequiredError,
};
