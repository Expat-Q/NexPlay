const { Limits } = require('../../../application/designSystem');

/**
 * Defensive string & byte length trimmer for Telegram callback_data
 */
function truncateCallbackData(data, maxBytes = Limits.TELEGRAM.CALLBACK_DATA_BYTES_MAX) {
  if (!data || typeof data !== 'string') return 'nx:noop';
  let buffer = Buffer.from(data, 'utf8');
  if (buffer.length <= maxBytes) return data;

  // Trim to max allowed bytes
  while (buffer.length > maxBytes && data.length > 0) {
    data = data.slice(0, -1);
    buffer = Buffer.from(data, 'utf8');
  }
  return data;
}

/**
 * Defensive string trimmer for button text
 */
function truncateButtonText(text, maxLen = Limits.TELEGRAM.BUTTON_TEXT_MAX) {
  if (!text || typeof text !== 'string') return '';
  if (text.length <= maxLen) return text;
  return text.slice(0, maxLen - 1) + '…';
}

/**
 * Creates a Telegram Callback Button
 *
 * @param {string} text - Button text
 * @param {string} callbackData - Deterministic callback ID (max 64 bytes)
 * @returns {Object} Telegram InlineKeyboardButton
 */
function createCallbackButton(text, callbackData) {
  return {
    text: truncateButtonText(text),
    callback_data: truncateCallbackData(callbackData),
  };
}

/**
 * Creates a Telegram URL Button
 *
 * @param {string} text
 * @param {string} url
 * @returns {Object} Telegram InlineKeyboardButton
 */
function createUrlButton(text, url) {
  return {
    text: truncateButtonText(text),
    url: String(url || 'https://www.nexplaygame.xyz'),
  };
}

/**
 * Creates a Telegram WebApp Button (MiniApp launcher)
 *
 * @param {string} text
 * @param {string} webAppUrl
 * @returns {Object} Telegram InlineKeyboardButton
 */
function createWebAppButton(text, webAppUrl) {
  return {
    text: truncateButtonText(text),
    web_app: {
      url: String(webAppUrl || 'https://www.nexplaygame.xyz'),
    },
  };
}

/**
 * Creates an Inline Keyboard wrapper
 *
 * @param {Array<Array<Object>>} rows - Array of button rows
 * @returns {Object} { inline_keyboard: [...] }
 */
function createInlineKeyboard(rows = []) {
  const validRows = (Array.isArray(rows) ? rows : [rows])
    .filter((row) => Array.isArray(row) && row.length > 0)
    .slice(0, Limits.TELEGRAM.KEYBOARD_ROWS_MAX);

  return {
    inline_keyboard: validRows,
  };
}

/**
 * Chunks a 1D array of buttons into grid rows (e.g., 2 columns per row)
 *
 * @param {Array<Object>} buttons
 * @param {number} [columns=2]
 * @returns {Array<Array<Object>>}
 */
function chunkButtons(buttons = [], columns = 2) {
  if (!Array.isArray(buttons) || buttons.length === 0) return [];
  const colCount = Math.max(1, Math.min(columns, Limits.TELEGRAM.BUTTONS_PER_ROW_MAX));
  const rows = [];

  for (let i = 0; i < buttons.length && rows.length < Limits.TELEGRAM.KEYBOARD_ROWS_MAX; i += colCount) {
    rows.push(buttons.slice(i, i + colCount));
  }

  return rows;
}

module.exports = {
  createCallbackButton,
  createUrlButton,
  createWebAppButton,
  createInlineKeyboard,
  chunkButtons,
  truncateCallbackData,
};
