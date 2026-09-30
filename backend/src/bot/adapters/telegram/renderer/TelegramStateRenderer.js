const { Icons, BrandConfig } = require('../../../application/designSystem');
const { BotError } = require('../../../core/BotErrors');
const {
  escape,
  bold,
  italic,
  code,
} = require('./TelegramMarkdown');
const {
  createCallbackButton,
  createWebAppButton,
  createInlineKeyboard,
} = require('./TelegramKeyboardBuilder');
const TelegramNavigation = require('./TelegramNavigation');

/**
 * Standardized Telegram State Renderer
 * Produces Telegram-compatible message payloads and inline keyboards.
 */
class TelegramStateRenderer {
  /**
   * 1. Loading State
   */
  static renderLoadingState({ message = 'Loading your NexPlay data...' } = {}) {
    return {
      text: `${Icons.LOADING} ${bold('Processing Request')}\n\n${italic(message)}`,
      parse_mode: 'MarkdownV2',
      reply_markup: createInlineKeyboard([]),
    };
  }

  /**
   * 2. Empty State
   */
  static renderEmptyState({
    title = 'No Items Found',
    message = 'There is currently nothing to display here.',
    actionButton = null,
    navigation = null,
  } = {}) {
    const rows = [];

    if (actionButton) {
      if (actionButton.webAppUrl) {
        rows.push([createWebAppButton(actionButton.label || actionButton.text, actionButton.webAppUrl)]);
      } else if (actionButton.callbackData) {
        rows.push([createCallbackButton(actionButton.label || actionButton.text, actionButton.callbackData)]);
      }
    }

    if (navigation) {
      rows.push(TelegramNavigation.createNavigationRow(navigation));
    }

    return {
      text: `${bold(title)}\n\n${italic(message)}\n\n_Check back soon or explore our arcade hub for more action\\!_`,
      parse_mode: 'MarkdownV2',
      reply_markup: createInlineKeyboard(rows),
    };
  }

  /**
   * 3. Error State (Safe from internal leakages)
   */
  static renderErrorState({ error = null, userMessage = null, navigation = null } = {}) {
    let rawMsg = userMessage;

    if (!rawMsg) {
      if (error instanceof BotError) {
        rawMsg = error.userMessage;
      } else if (error && typeof error.message === 'string' && !error.message.includes('mongo') && !error.message.includes('rpc')) {
        rawMsg = error.message;
      } else {
        rawMsg = 'An unexpected error occurred. Please try again shortly.';
      }
    }

    const rows = [];
    if (navigation) {
      rows.push(TelegramNavigation.createNavigationRow(navigation));
    }

    return {
      text: `${bold('Action Failed')}\n\n${escape(rawMsg)}\n\n_Need help? Tap below to return to the hub\\._`,
      parse_mode: 'MarkdownV2',
      reply_markup: createInlineKeyboard(rows),
    };
  }

  /**
   * 4. Unauthorized / Unlinked State
   */
  static renderUnauthorizedState({
    username = 'Gladiator',
    message = 'You must link your Web3 wallet before accessing this feature.',
    webAppUrl = BrandConfig.APP_URL,
  } = {}) {
    const rows = [
      [createWebAppButton('Link Web3 Wallet', `${webAppUrl}?link=telegram`)],
      [createCallbackButton(`${Icons.HOME} Main Menu`, 'nx:nav:home')],
    ];

    return {
      text: `${bold(`Account Link Required • @${username}`)}\n\n` +
        `${escape(message)}\n\n` +
        `_Linking takes 1\\-click and enables onchain tournaments, live ranked ELO ratings, and instant Base rewards\\!_`,
      parse_mode: 'MarkdownV2',
      reply_markup: createInlineKeyboard(rows),
    };
  }

  /**
   * 5. Forbidden / Permission Denied State
   */
  static renderForbiddenState({
    message = 'You do not have permission to execute this administrative action.',
  } = {}) {
    return {
      text: `${bold('Permission Denied')}\n\n${escape(message)}`,
      parse_mode: 'MarkdownV2',
      reply_markup: createInlineKeyboard([]),
    };
  }

  /**
   * 6. Not Found State
   */
  static renderNotFoundState({
    itemType = 'Item',
    query = null,
    navigation = null,
  } = {}) {
    const queryText = query ? ` matching \`${query}\`` : '';
    const rows = [];
    if (navigation) {
      rows.push(TelegramNavigation.createNavigationRow(navigation));
    }

    return {
      text: `${bold(`${itemType} Not Found`)}\n\n` +
        `The requested ${escape(itemType.toLowerCase())}${escape(queryText)} could not be found or has expired\\.`,
      parse_mode: 'MarkdownV2',
      reply_markup: createInlineKeyboard(rows),
    };
  }

  /**
   * 7. Success State
   */
  static renderSuccessState({
    title = 'Action Successful',
    message = 'Your operation completed successfully.',
    navigation = null,
  } = {}) {
    const rows = [];
    if (navigation) {
      rows.push(TelegramNavigation.createNavigationRow(navigation));
    }

    return {
      text: `${bold(title)}\n\n${escape(message)}`,
      parse_mode: 'MarkdownV2',
      reply_markup: createInlineKeyboard(rows),
    };
  }

  /**
   * 8. Warning State
   */
  static renderWarningState({
    title = 'Warning',
    message = 'Please review your input or balance.',
    navigation = null,
  } = {}) {
    const rows = [];
    if (navigation) {
      rows.push(TelegramNavigation.createNavigationRow(navigation));
    }

    return {
      text: `${bold(title)}\n\n${escape(message)}`,
      parse_mode: 'MarkdownV2',
      reply_markup: createInlineKeyboard(rows),
    };
  }
}

module.exports = TelegramStateRenderer;
