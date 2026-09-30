const discordRenderer = require('./renderer');
const { DiscordAdapter } = require('./DiscordAdapter');

module.exports = {
  ...discordRenderer,
  DiscordAdapter,
};
