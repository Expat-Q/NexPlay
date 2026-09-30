const {
  Icons,
  BrandConfig,
  SemanticIntents,
} = require('../../../application/designSystem');
const { BotError } = require('../../../core/BotErrors');
const {
  createEmbed,
  createSuccessEmbed,
  createWarningEmbed,
  createErrorEmbed,
  createInfoEmbed,
  createNeutralEmbed,
} = require('./DiscordEmbedBuilder');
const { createButton, createActionRow } = require('./DiscordActionRowBuilder');
const DiscordNavigation = require('./DiscordNavigation');

/**
 * Standardized Discord State Renderer
 * Produces user-facing states (loading, empty, success, warning, error, auth) without leaking internals.
 */
class DiscordStateRenderer {
  /**
   * 1. Loading State
   */
  static renderLoadingState({ message = 'Loading your NexPlay data...', context = null } = {}) {
    return {
      embeds: [
        createInfoEmbed(
          'Processing Request',
          `${Icons.LOADING} **${message}**${context ? `\n\n_${context}_` : ''}`,
          { footerText: BrandConfig.FOOTER_DEFAULT }
        ),
      ],
      components: [],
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
    const components = [];
    const actionButtons = [];

    if (actionButton) {
      actionButtons.push(createButton(actionButton));
    }

    if (actionButtons.length > 0) {
      components.push(createActionRow(actionButtons));
    }

    if (navigation) {
      components.push(DiscordNavigation.createNavigationRow(navigation));
    }

    return {
      embeds: [
        createNeutralEmbed(
          title,
          `*${message}*\n\nCheck back soon or explore our arcade hub for more action!`,
          { footerText: BrandConfig.FOOTER_DEFAULT }
        ),
      ],
      components,
    };
  }

  /**
   * 3. Error State (Safe from internal leakages)
   */
  static renderErrorState({ error = null, userMessage = null, navigation = null } = {}) {
    let displayMessage = userMessage;

    if (!displayMessage) {
      if (error instanceof BotError) {
        displayMessage = error.userMessage;
      } else if (error && typeof error.message === 'string' && !error.message.includes('mongo') && !error.message.includes('rpc')) {
        displayMessage = error.message;
      } else {
        displayMessage = 'An unexpected error occurred. Please try again shortly.';
      }
    }

    const components = [];
    if (navigation) {
      components.push(DiscordNavigation.createNavigationRow(navigation));
    }

    return {
      embeds: [
        createErrorEmbed(
          'Action Failed',
          `${displayMessage}\n\nNeed help? Join the NexPlay Community or try issuing the command again.`,
          { footerText: BrandConfig.FOOTER_DEFAULT }
        ),
      ],
      components,
      flags: 64, // Ephemeral by default for errors
    };
  }

  /**
   * 4. Unauthorized / Unlinked State
   */
  static renderUnauthorizedState({
    username = 'Gladiator',
    message = 'You must link your Web3 wallet with NexPlay before accessing this feature.',
    linkUrl = `${BrandConfig.APP_URL}/profile?link=discord`,
  } = {}) {
    return {
      embeds: [
        createNeutralEmbed(
          `Account Link Required • @${username}`,
          `${message}\n\nLinking takes 1-click and enables onchain tournaments, live ranked ELO ratings, and instant Base rewards!`,
          {
            thumbnailUrl: BrandConfig.LOGO_URL,
            footerText: BrandConfig.FOOTER_DEFAULT,
          }
        ),
      ],
      components: [
        createActionRow([
          createButton({
            label: 'Register / Link Wallet',
            intent: SemanticIntents.LINK,
            url: linkUrl,
          }),
        ]),
      ],
      flags: 64, // Ephemeral
    };
  }

  /**
   * 5. Forbidden / Permission Denied State
   */
  static renderForbiddenState({
    message = 'You do not have permission to execute this administrative action.',
    requiredRole = null,
  } = {}) {
    const roleText = requiredRole ? `\n\n**Required Permission:** \`${requiredRole}\`` : '';
    return {
      embeds: [
        createWarningEmbed(
          'Permission Denied',
          `${message}${roleText}`,
          { footerText: BrandConfig.FOOTER_DEFAULT }
        ),
      ],
      components: [],
      flags: 64,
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
    const components = [];
    if (navigation) {
      components.push(DiscordNavigation.createNavigationRow(navigation));
    }

    return {
      embeds: [
        createNeutralEmbed(
          `${itemType} Not Found`,
          `The requested ${itemType.toLowerCase()}${queryText} could not be found or has expired.`,
          { footerText: BrandConfig.FOOTER_DEFAULT }
        ),
      ],
      components,
      flags: 64,
    };
  }

  /**
   * 7. Success Notification State
   */
  static renderSuccessState({
    title = 'Action Successful',
    message = 'Your operation completed successfully.',
    navigation = null,
  } = {}) {
    const components = [];
    if (navigation) {
      components.push(DiscordNavigation.createNavigationRow(navigation));
    }

    return {
      embeds: [
        createSuccessEmbed(title, message, { footerText: BrandConfig.FOOTER_DEFAULT }),
      ],
      components,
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
    const components = [];
    if (navigation) {
      components.push(DiscordNavigation.createNavigationRow(navigation));
    }

    return {
      embeds: [
        createWarningEmbed(title, message, { footerText: BrandConfig.FOOTER_DEFAULT }),
      ],
      components,
      flags: 64,
    };
  }
}

module.exports = DiscordStateRenderer;
