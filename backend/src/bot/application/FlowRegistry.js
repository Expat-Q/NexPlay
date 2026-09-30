const { BotEvents } = require('../core/BotEvents');
const { BotFlow } = require('./flows/BotFlow');

/**
 * Central Application Flow Registry
 *
 * Maintains registered domain orchestrators and resolves target flows from semantic events.
 */
class FlowRegistry {
  constructor() {
    this.flows = new Map();
    this.eventToFlowMap = new Map();

    this._initializeDefaultEventMappings();
  }

  /**
   * Register an application flow
   * @param {BotFlow} flowInstance
   */
  registerFlow(flowInstance) {
    if (!flowInstance || typeof flowInstance.name !== 'string') {
      throw new Error('registerFlow requires a BotFlow instance with a valid name.');
    }
    this.flows.set(flowInstance.name.toLowerCase(), flowInstance);
    return this;
  }

  /**
   * Retrieve a flow by name
   * @param {string} name
   * @returns {BotFlow|null}
   */
  getFlow(name) {
    if (!name) return null;
    return this.flows.get(String(name).toLowerCase()) || null;
  }

  /**
   * Check if a flow is registered
   * @param {string} name
   * @returns {boolean}
   */
  hasFlow(name) {
    if (!name) return false;
    return this.flows.has(String(name).toLowerCase());
  }

  /**
   * Map a semantic event to a target flow name
   * @param {string} event
   * @param {string} flowName
   */
  mapEventToFlow(event, flowName) {
    if (!event || !flowName) return;
    this.eventToFlowMap.set(String(event).toUpperCase(), String(flowName).toLowerCase());
    return this;
  }

  /**
   * Resolve the target flow for a semantic event
   * @param {string} event
   * @returns {string|null} Flow name or null
   */
  getFlowForEvent(event) {
    if (!event) return null;
    return this.eventToFlowMap.get(String(event).toUpperCase()) || null;
  }

  /**
   * List all registered flow names
   * @returns {string[]}
   */
  listFlows() {
    return Array.from(this.flows.keys());
  }

  /**
   * Clear registry (for test isolation)
   */
  clear() {
    this.flows.clear();
    this.eventToFlowMap.clear();
    this._initializeDefaultEventMappings();
  }

  /**
   * Setup default canonical event-to-flow mappings
   */
  _initializeDefaultEventMappings() {
    const mappings = [
      // Navigation & Hub
      [BotEvents.OPEN_HOME, 'home'],
      [BotEvents.HOME, 'home'],
      [BotEvents.OPEN_HELP, 'help'],
      [BotEvents.OPEN_ABOUT, 'about'],

      // Gameplay & Matchmaking
      [BotEvents.OPEN_PLAY, 'play'],
      [BotEvents.OPEN_LIVE, 'matchmaking'],
      [BotEvents.START_MATCHMAKING, 'matchmaking'],
      [BotEvents.CANCEL_MATCHMAKING, 'matchmaking'],
      [BotEvents.JOIN_QUEUE, 'matchmaking'],
      [BotEvents.CANCEL_QUEUE, 'matchmaking'],
      [BotEvents.REFRESH_QUEUE, 'matchmaking'],
      [BotEvents.OPEN_MATCH, 'matchmaking'],

      // 1v1 Duels & Challenges
      [BotEvents.CREATE_CHALLENGE, 'challenge'],
      [BotEvents.SELECT_OPPONENT, 'challenge'],
      [BotEvents.ACCEPT_CHALLENGE, 'challenge'],
      [BotEvents.DECLINE_CHALLENGE, 'challenge'],
      [BotEvents.CONFIRM_CHALLENGE, 'challenge'],

      // Tournaments
      [BotEvents.OPEN_TOURNAMENTS, 'tournament'],
      [BotEvents.LIST_TOURNAMENTS, 'tournament'],
      [BotEvents.CREATE_TOURNAMENT, 'tournament'],
      [BotEvents.CONFIGURE_TOURNAMENT, 'tournament'],
      [BotEvents.CONFIRM_CREATE_TOURNAMENT, 'tournament'],
      [BotEvents.JOIN_TOURNAMENT, 'tournament'],
      [BotEvents.LEAVE_TOURNAMENT, 'tournament'],
      [BotEvents.VIEW_TOURNAMENT_DETAILS, 'tournament'],
      [BotEvents.VIEW_BRACKET, 'tournament'],
      [BotEvents.START_TOURNAMENT, 'tournament'],

      // Profile & Stats
      [BotEvents.OPEN_PROFILE, 'profile'],
      [BotEvents.VIEW_STATS, 'profile'],

      // Leaderboard
      [BotEvents.OPEN_LEADERBOARD, 'leaderboard'],
      [BotEvents.VIEW_LEADERBOARDS, 'leaderboard'],

      // Daily Checkin
      [BotEvents.OPEN_DAILY, 'daily'],
      [BotEvents.CLAIM_DAILY, 'daily'],

      // Wallet & Assets
      [BotEvents.OPEN_WALLET, 'wallet'],
      [BotEvents.VIEW_WALLET, 'wallet'],
      [BotEvents.VIEW_DEPOSIT, 'wallet'],
      [BotEvents.OPEN_WITHDRAW, 'wallet'],

      // Admin Setup & Gating
      [BotEvents.OPEN_SETUP, 'setup'],
      [BotEvents.VIEW_SETUP, 'setup'],
      [BotEvents.SAVE_SETUP, 'setup'],
      ['SETUP', 'setup'],
      ['CONFIGURE_SETUP', 'setup'],
      ['SETUP_NFT', 'setup'],
      ['VERIFY_NFT', 'setup'],
      ['VERIFY', 'setup'],
    ];

    for (const [event, flow] of mappings) {
      this.eventToFlowMap.set(event, flow);
    }

    // Register built-in V2 flows
    try {
      const HomeFlow = require('./flows/HomeFlow');
      const PlayFlow = require('./flows/PlayFlow');
      const ProfileFlow = require('./flows/ProfileFlow');
      const DailyFlow = require('./flows/DailyFlow');
      const LeaderboardFlow = require('./flows/LeaderboardFlow');
      const { ChallengeFlow } = require('./flows/ChallengeFlow');
      const { MatchmakingFlow } = require('./flows/MatchmakingFlow');
      const { TournamentFlow } = require('./flows/TournamentFlow');
      const { SetupFlow } = require('./flows/SetupFlow');

      this.registerFlow(new HomeFlow());
      this.registerFlow(new PlayFlow());
      this.registerFlow(new ProfileFlow());
      this.registerFlow(new DailyFlow());
      this.registerFlow(new LeaderboardFlow());
      this.registerFlow(new ChallengeFlow());
      this.registerFlow(new MatchmakingFlow());
      this.registerFlow(new TournamentFlow());
      this.registerFlow(new SetupFlow());
    } catch (_) {}
  }
}

const defaultFlowRegistry = new FlowRegistry();

module.exports = {
  FlowRegistry,
  defaultFlowRegistry,
};
