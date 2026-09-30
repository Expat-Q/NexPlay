const {
  Icons,
  NavigationLabels,
  SemanticIntents,
} = require('../../../application/designSystem');
const { createButton, createActionRow } = require('./DiscordActionRowBuilder');

/**
 * Standardized Discord Navigation Row Builder
 * Builds reusable navigation rows without encoding massive state in custom IDs.
 */
class DiscordNavigation {
  /**
   * Builds a standard navigation Action Row
   *
   * @param {Object} options
   * @param {string|Object} [options.back] - customId string or button options for BACK
   * @param {string|Object} [options.home] - customId string or button options for HOME
   * @param {string|Object} [options.refresh] - customId string or button options for REFRESH
   * @param {string|Object} [options.cancel] - customId string or button options for CANCEL
   * @param {Array<Object>} [options.customActions=[]] - Additional custom buttons to append
   * @returns {Object} Discord Action Row containing navigation buttons
   */
  static createNavigationRow({
    back = null,
    home = null,
    refresh = null,
    cancel = null,
    customActions = [],
  } = {}) {
    const buttons = [];

    // 1. Back button
    if (back) {
      const customId = typeof back === 'string' ? back : back.customId || 'nav:back';
      const label = typeof back === 'object' && back.label ? back.label : NavigationLabels.BACK;
      buttons.push(createButton({
        label,
        intent: SemanticIntents.SECONDARY,
        customId,
        emoji: Icons.BACK,
        ...(typeof back === 'object' ? back : {}),
      }));
    }

    // 2. Home / Hub button
    if (home) {
      const customId = typeof home === 'string' ? home : home.customId || 'nav:home';
      const label = typeof home === 'object' && home.label ? home.label : NavigationLabels.HOME;
      buttons.push(createButton({
        label,
        intent: SemanticIntents.SECONDARY,
        customId,
        emoji: Icons.HOME,
        ...(typeof home === 'object' ? home : {}),
      }));
    }

    // 3. Refresh button
    if (refresh) {
      const customId = typeof refresh === 'string' ? refresh : refresh.customId || 'nav:refresh';
      const label = typeof refresh === 'object' && refresh.label ? refresh.label : NavigationLabels.REFRESH;
      buttons.push(createButton({
        label,
        intent: SemanticIntents.SECONDARY,
        customId,
        emoji: Icons.REFRESH,
        ...(typeof refresh === 'object' ? refresh : {}),
      }));
    }

    // 4. Custom actions
    if (Array.isArray(customActions)) {
      for (const action of customActions) {
        if (action) {
          buttons.push(createButton(action));
        }
      }
    }

    // 5. Cancel button (styled danger)
    if (cancel) {
      const customId = typeof cancel === 'string' ? cancel : cancel.customId || 'nav:cancel';
      const label = typeof cancel === 'object' && cancel.label ? cancel.label : NavigationLabels.CANCEL;
      buttons.push(createButton({
        label,
        intent: SemanticIntents.DANGER,
        customId,
        emoji: Icons.CANCEL,
        ...(typeof cancel === 'object' ? cancel : {}),
      }));
    }

    return createActionRow(buttons);
  }

  /**
   * Builds a pagination navigation row: [ < Prev ] [ Page X / Y ] [ Next > ] [ Refresh ]
   *
   * @param {Object} options
   * @param {number} options.page - Current page (1-indexed)
   * @param {number} options.totalPages - Total pages count
   * @param {string} [options.prevAction='page:prev']
   * @param {string} [options.nextAction='page:next']
   * @param {string} [options.refreshAction]
   * @returns {Object} Discord Action Row
   */
  static createPaginationRow({
    page = 1,
    totalPages = 1,
    prevAction = 'page:prev',
    nextAction = 'page:next',
    refreshAction = null,
  }) {
    const buttons = [
      createButton({
        label: NavigationLabels.PREV,
        intent: SemanticIntents.SECONDARY,
        customId: prevAction,
        emoji: Icons.PREV,
        disabled: page <= 1,
      }),
      createButton({
        label: `${page} / ${Math.max(1, totalPages)}`,
        intent: SemanticIntents.SECONDARY,
        customId: 'nav:noop_page',
        disabled: true,
      }),
      createButton({
        label: NavigationLabels.NEXT,
        intent: SemanticIntents.SECONDARY,
        customId: nextAction,
        emoji: Icons.NEXT,
        disabled: page >= totalPages,
      }),
    ];

    if (refreshAction) {
      buttons.push(createButton({
        label: NavigationLabels.REFRESH,
        intent: SemanticIntents.SECONDARY,
        customId: refreshAction,
        emoji: Icons.REFRESH,
      }));
    }

    return createActionRow(buttons);
  }
}

module.exports = DiscordNavigation;
