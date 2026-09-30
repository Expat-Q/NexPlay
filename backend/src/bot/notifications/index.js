const { NotificationType, NotificationCategory, createNotificationEvent } = require('./NotificationEvents');
const { NotificationPolicy } = require('./NotificationPolicy');
const { DiscordNotificationAdapter } = require('./adapters/DiscordNotificationAdapter');
const { TelegramNotificationAdapter } = require('./adapters/TelegramNotificationAdapter');
const { BotNotificationService, getBotNotificationService, setBotNotificationService } = require('./BotNotificationService');

module.exports = {
  NotificationType,
  NotificationCategory,
  createNotificationEvent,
  NotificationPolicy,
  DiscordNotificationAdapter,
  TelegramNotificationAdapter,
  BotNotificationService,
  getBotNotificationService,
  setBotNotificationService,
};
