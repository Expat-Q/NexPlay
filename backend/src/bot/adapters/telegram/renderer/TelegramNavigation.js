const { Icons, NavigationLabels } = require('../../../application/designSystem');
const {
  createCallbackButton,
  createUrlButton,
  createWebAppButton,
} = require('./TelegramKeyboardBuilder');

/**
 * Telegram Navigation Keyboard Builder
 * Standardizes common navigation bars in Telegram inline messages.
 */
class TelegramNavigation {
  /**
   * Builds a standard navigation row array for Telegram
   *
   * @param {Object} options
   * @param {string|Object} [options.back] - callback_data string or button options for BACK
   * @param {string|Object} [options.home] - callback_data string or button options for HOME
   * @param {string|Object} [options.refresh] - callback_data string or button options for REFRESH
   * @param {string|Object} [options.cancel] - callback_data string or button options for CANCEL
   * @param {Array<Object>} [options.customActions=[]]
   * @returns {Array<Object>} Array of Telegram button objects for a single row
   */
  static createNavigationRow({
    back = null,
    home = null,
    refresh = null,
    cancel = null,
    customActions = [],
  } = {}) {
    const row = [];

    // 1. Back button
    if (back) {
      const data = typeof back === 'string' ? back : back.callbackData || 'nx:nav:back';
      const label = typeof back === 'object' && back.label ? back.label : `${Icons.BACK} ${NavigationLabels.BACK}`;
      row.push(createCallbackButton(label, data));
    }

    // 2. Home button
    if (home) {
      const data = typeof home === 'string' ? home : home.callbackData || 'nx:nav:home';
      const label = typeof home === 'object' && home.label ? home.label : `${Icons.HOME} ${NavigationLabels.HOME}`;
      row.push(createCallbackButton(label, data));
    }

    // 3. Refresh button
    if (refresh) {
      const data = typeof refresh === 'string' ? refresh : refresh.callbackData || 'nx:nav:refresh';
      const label = typeof refresh === 'object' && refresh.label ? refresh.label : `${Icons.REFRESH} ${NavigationLabels.REFRESH}`;
      row.push(createCallbackButton(label, data));
    }

    // 4. Custom actions
    if (Array.isArray(customActions)) {
      for (const act of customActions) {
        if (!act) continue;
        if (act.url) {
          row.push(createUrlButton(act.label || act.text, act.url));
        } else if (act.webAppUrl) {
          row.push(createWebAppButton(act.label || act.text, act.webAppUrl));
        } else if (act.callbackData) {
          row.push(createCallbackButton(act.label || act.text, act.callbackData));
        }
      }
    }

    // 5. Cancel button
    if (cancel) {
      const data = typeof cancel === 'string' ? cancel : cancel.callbackData || 'nx:nav:cancel';
      const label = typeof cancel === 'object' && cancel.label ? cancel.label : `${Icons.CANCEL} ${NavigationLabels.CANCEL}`;
      row.push(createCallbackButton(label, data));
    }

    return row;
  }

  /**
   * Builds a pagination navigation row for Telegram: [ Prev ] [ 1/3 ] [ Next ]
   */
  static createPaginationRow({
    page = 1,
    totalPages = 1,
    prevCallback = 'nx:page:prev',
    nextCallback = 'nx:page:next',
    refreshCallback = null,
  }) {
    const row = [
      createCallbackButton(
        `${Icons.PREV} ${NavigationLabels.PREV}`,
        page > 1 ? prevCallback : 'nx:noop'
      ),
      createCallbackButton(
        `${page}/${Math.max(1, totalPages)}`,
        'nx:noop'
      ),
      createCallbackButton(
        `${NavigationLabels.NEXT} ${Icons.NEXT}`,
        page < totalPages ? nextCallback : 'nx:noop'
      ),
    ];

    if (refreshCallback) {
      row.push(createCallbackButton(Icons.REFRESH, refreshCallback));
    }

    return row;
  }
}

module.exports = TelegramNavigation;
