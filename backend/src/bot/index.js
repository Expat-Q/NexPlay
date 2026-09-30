const core = require('./core');
const models = require('./models');
const flows = require('./application/flows');
const viewModels = require('./application/viewModels');
const designSystem = require('./application/designSystem');
const discordAdapter = require('./adapters/discord');
const telegramAdapter = require('./adapters/telegram');

const notifications = require('./notifications');
const analytics = require('./analytics');
const { NFTEligibilityService } = require('../services/NFTEligibilityService');

module.exports = {
  ...core,
  ...flows,
  ...viewModels,
  ...discordAdapter,
  ...telegramAdapter,
  ...notifications,
  ...analytics,
  flows,
  models,
  viewModels,
  designSystem,
  discord: discordAdapter,
  telegram: telegramAdapter,
  DiscordAdapter: discordAdapter.DiscordAdapter,
  TelegramAdapter: telegramAdapter.TelegramAdapter,
  DiscordFeatureRenderer: discordAdapter.DiscordFeatureRenderer,
  TelegramFeatureRenderer: telegramAdapter.TelegramFeatureRenderer,
  NFTEligibilityService,
};



