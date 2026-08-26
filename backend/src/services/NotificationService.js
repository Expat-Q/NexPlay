const axios = require('axios');
const blockchainConfig = require('../config/blockchain.config');

// Escrow settles on its own chain (see blockchain.config), so receipts must
// link to that chain's explorer rather than the app's default network.
const ESCROW_EXPLORER =
  blockchainConfig.chains[blockchainConfig.escrowChainId]?.blockExplorer || 'https://basescan.org';

class NotificationService {
  constructor() {
    this.discordWebhookUrl = process.env.DISCORD_WEBHOOK_URL || '';
    this.telegramBotToken = process.env.TELEGRAM_BOT_TOKEN || '';
    this.telegramChatId = process.env.TELEGRAM_CHAT_ID || '';
  }

  /**
   * Broadcast Tournament Champion victory to Discord & Telegram
   */
  async dispatchTournamentWinner(tournamentName, winnerUsername, prizePool, txHash = null) {
    const title = `🏆 TOURNAMENT CHAMPION CROWNED!`;
    const description = `**@${winnerUsername}** has won the **${tournamentName}**!\n💰 **Prize Pool:** ${prizePool}${txHash ? `\n🔗 **Onchain Receipt:** [Basescan](${ESCROW_EXPLORER}/tx/${txHash})` : ''}`;

    console.log(`[NotificationService] ${title} - @${winnerUsername} (${prizePool})`);

    // 1. Send Discord Rich Embed
    if (this.discordWebhookUrl) {
      try {
        await axios.post(this.discordWebhookUrl, {
          username: 'Base Sport Fantasy Referee',
          avatar_url: `${ESCROW_EXPLORER}/images/favicon.ico`,
          embeds: [
            {
              title: `🏆 ${tournamentName} Champion!`,
              description,
              color: 0x2f69ff, // Base Blue
              fields: [
                { name: '🥇 Champion', value: `@${winnerUsername}`, inline: true },
                { name: '💎 Prize', value: prizePool, inline: true },
              ],
              footer: { text: 'Base Sport Fantasy • Verified Onchain' },
              timestamp: new Date().toISOString(),
            },
          ],
        });
      } catch (err) {
        console.warn('[NotificationService] Discord webhook delivery failed:', err.message);
      }
    }

    // 2. Send Telegram Broadcast
    if (this.telegramBotToken && this.telegramChatId) {
      try {
        function escapeMd(text) { return String(text).replace(/[_*[\]()~`>#+\-=|{}.!]/g, '\\$&'); }
        const safeTournamentName = escapeMd(tournamentName);
        const safeWinnerUsername = escapeMd(winnerUsername);
        const safePrizePool = escapeMd(prizePool);
        const tgMessage = `🏆 *TOURNAMENT CHAMPION CROWNED\\!*\n\n*${safeTournamentName}*\n🥇 Champion: @${safeWinnerUsername}\n💰 Prize: ${safePrizePool}`;
        await axios.post(`https://api.telegram.org/bot${this.telegramBotToken}/sendMessage`, {
          chat_id: this.telegramChatId,
          text: tgMessage,
          parse_mode: 'MarkdownV2',
        });
      } catch (err) {
        console.warn('[NotificationService] Telegram message delivery failed:', err.message);
      }
    }

    return { sent: true, tournamentName, winnerUsername };
  }

  /**
   * Broadcast 1v1 Wager Battle Result
   */
  async dispatchWagerResult(gameType, winnerUsername, loserUsername, wagerAmountUsdc) {
    const title = `⚔️ 1v1 WAGER SETTLED [${gameType}]`;
    const description = `**@${winnerUsername}** defeated **@${loserUsername}** to claim **${wagerAmountUsdc * 2} USDC**!`;

    console.log(`[NotificationService] ${title} - @${winnerUsername} won vs @${loserUsername}`);

    if (this.discordWebhookUrl) {
      try {
        await axios.post(this.discordWebhookUrl, {
          username: 'Base Sport Fantasy Arena',
          embeds: [
            {
              title,
              description,
              color: 0x22c55e, // Victory Green
              fields: [
                { name: 'Game', value: gameType, inline: true },
                { name: 'Winner', value: `@${winnerUsername}`, inline: true },
                { name: 'Total Pot', value: `${wagerAmountUsdc * 2} USDC`, inline: true },
              ],
              footer: { text: 'Base Sport Fantasy Wager Arena' },
              timestamp: new Date().toISOString(),
            },
          ],
        });
      } catch (err) {
        console.warn('[NotificationService] Discord wager delivery failed:', err.message);
      }
    }

    return { sent: true, gameType, winnerUsername, loserUsername };
  }
}

module.exports = new NotificationService();
