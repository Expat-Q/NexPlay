const { BotFlow, ApplicationResult } = require('./BotFlow');
const GameViewModel = require('../viewModels/GameViewModel');
const PlayViewModel = require('../viewModels/PlayViewModel');
const { BotEvents } = require('../../core/BotEvents');
const { InvalidInteractionError } = require('../../core/BotErrors');

const SUPPORTED_GAMES = [
  {
    id: 'chess',
    key: 'chess',
    name: 'Chess Masters',
    label: 'Chess Masters',
    description: 'Practice tactical AI with Grandmaster engine or play live ranked.',
    emoji: '',
    activePlayers: 142,
    available: true,
    timeControl: 'RAPID (10m)',
  },
  {
    id: 'checkers',
    key: 'checkers',
    name: 'Checkers Royale',
    label: 'Checkers Royale',
    description: 'Classic 8x8 jumping, captures & king crowning.',
    emoji: '',
    activePlayers: 89,
    available: true,
    timeControl: 'RAPID (10m)',
  },
  {
    id: 'ludo',
    key: 'ludo',
    name: 'Ludo Superstars',
    label: 'Ludo Superstars',
    description: '2-4 Player roll-and-race token battle.',
    emoji: '',
    activePlayers: 210,
    available: true,
    timeControl: 'RAPID (10m)',
  },
];

/**
 * PlayFlow — Handles game arcade catalog and arena launcher
 */
class PlayFlow extends BotFlow {
  constructor() {
    super({
      name: 'play',
      isSessionBound: false,
    });
  }

  /**
   * @param {import('../../core/InteractionContext').InteractionContext} context
   * @returns {Promise<ApplicationResult>}
   */
  async handle(context) {
    const rawGame = context.payload?.gameType || context.payload?.game || context.payload?.selected || context.payload?.param;
    const appUrl = process.env.FRONTEND_URL || process.env.NEXT_PUBLIC_APP_URL || 'https://www.nexplaygame.xyz';

    if (rawGame) {
      const cleanKey = String(rawGame).toLowerCase().trim();
      const gameDef = SUPPORTED_GAMES.find((g) => g.id === cleanKey || g.key === cleanKey);

      if (!gameDef) {
        throw new InvalidInteractionError(`Unsupported game choice "${rawGame}". Supported games: chess, checkers, ludo.`);
      }

      const matchUrl = `${appUrl}/game/${gameDef.key}/play?mode=ai&platform=${context.platform || 'discord'}`;
      const vm = new GameViewModel({
        gameId: gameDef.id,
        gameKey: gameDef.key,
        title: `${gameDef.name} (AI Practice)`,
        description: `Practice against tactical AI bot in ${gameDef.name}.`,
        activeQueueCount: gameDef.activePlayers,
        matchUrl,
        timeControl: gameDef.timeControl,
      });

      return ApplicationResult.success({
        flow: this.name,
        state: 'game_selected',
        viewModel: vm,
        metadata: {
          gameKey: gameDef.key,
          mode: 'ai',
        },
      });
    }

    // Default: Show Game Selection Catalog
    const vm = new PlayViewModel({
      games: SUPPORTED_GAMES,
      navigation: { back: true, home: true },
      appUrl,
    });

    return ApplicationResult.success({
      flow: this.name,
      state: 'catalog',
      viewModel: vm,
      metadata: {
        totalGames: SUPPORTED_GAMES.length,
      },
    });
  }
}

module.exports = PlayFlow;
