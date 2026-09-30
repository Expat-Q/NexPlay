const telegramRenderer = require('./renderer');
const { TelegramAdapter } = require('./TelegramAdapter');

module.exports = {
  ...telegramRenderer,
  TelegramAdapter,
};
