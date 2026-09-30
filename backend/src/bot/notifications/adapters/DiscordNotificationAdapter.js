const { NotificationType } = require('../NotificationEvents');

const COLOR_PRIMARY = 0x00E5FF;   // Cyan
const COLOR_SUCCESS = 0x22C55E;   // Green
const COLOR_WARNING = 0xFACC15;   // Gold
const COLOR_DANGER = 0xEF4444;    // Red
const COLOR_PURPLE = 0xA855F7;    // Purple
const NEXPLAY_LOGO = 'https://www.nexplaygame.xyz/icons/icon-192x192.png';
const APP_URL = process.env.NEXT_PUBLIC_APP_URL || 'https://www.nexplaygame.xyz';

/**
 * DiscordNotificationAdapter
 * Formats and delivers normalized notification events to Discord DMs or guild channels.
 */
class DiscordNotificationAdapter {
  constructor({ client = null, logger = console } = {}) {
    this.client = client;
    this.logger = logger;
  }

  setClient(client) {
    this.client = client;
  }

  /**
   * Dispatches a notification to Discord
   *
   * @param {Object} event - Normalized Notification Event
   * @param {Object} [recipientInfo] - { discordId, guildId, channelId }
   * @returns {Promise<{ success: boolean, messageId?: string, error?: string }>}
   */
  async deliver(event, recipientInfo = {}) {
    try {
      const payload = this.buildDiscordPayload(event);
      const isCommunity = Boolean(event.isCommunity || recipientInfo.channelId);
      const channelId = event.channelId || recipientInfo.channelId;
      const discordId = event.platformUserId || recipientInfo.discordId;

      if (!this.client) {
        this.logger.warn?.('[DiscordNotificationAdapter] Discord client not initialized, suppressing delivery.');
        return { success: false, error: 'Discord client not initialized' };
      }

      if (isCommunity && channelId) {
        const channel = await this.client.channels.fetch(channelId).catch(() => null);
        if (!channel || !channel.isTextBased()) {
          return { success: false, error: `Channel ${channelId} not found or not text-based` };
        }
        const sent = await channel.send(payload);
        return { success: true, messageId: sent.id };
      }

      if (discordId) {
        let user = null;
        try {
          user = await this.client.users.fetch(discordId);
        } catch (fetchErr) {
          return { success: false, error: fetchErr.message || `Discord user ${discordId} not found` };
        }
        if (!user) {
          return { success: false, error: `Discord user ${discordId} not found` };
        }
        const sent = await user.send(payload);
        return { success: true, messageId: sent.id };
      }

      return { success: false, error: 'No valid discordId or channelId target provided' };
    } catch (err) {
      // Catch 50007 (Cannot send messages to this user), 403 Forbidden, etc.
      this.logger.warn?.(`[DiscordNotificationAdapter] Failed to send notification: ${err.message}`);
      return { success: false, error: err.message };
    }
  }

  /**
   * Formats Discord Embed + ActionRow payload based on NotificationType
   * @param {Object} event
   * @returns {Object} Discord Send Payload { embeds: [...], components: [...] }
   */
  buildDiscordPayload(event) {
    const { type, payload = {} } = event;
    let embed = {
      color: COLOR_PRIMARY,
      footer: { text: 'NexPlay Notifications', icon_url: NEXPLAY_LOGO },
      timestamp: new Date().toISOString(),
    };
    const components = [];

    switch (type) {
      case NotificationType.MATCH_FOUND: {
        const game = payload.game || 'Game';
        const opponent = payload.opponentName || 'an opponent';
        const roomId = payload.roomId || '';
        const playUrl = payload.playUrl || `${APP_URL}/game/${game.toLowerCase()}?room=${roomId}`;

        embed.title = `Match Found! — ${game}`;
        embed.description = `You've been paired against **${opponent}**!\nYour match room is ready. Enter now to begin.`;
        embed.color = COLOR_SUCCESS;

        components.push({
          type: 1,
          components: [
            {
              type: 2,
              style: 5,
              label: 'Launch Game',
              url: playUrl,
            },
          ],
        });
        break;
      }

      case NotificationType.MATCH_STARTED: {
        const game = payload.game || 'Game';
        const opponent = payload.opponentName || 'Opponent';
        embed.title = `Match Started — ${game}`;
        embed.description = `The battle against **${opponent}** is now in progress! Good luck!`;
        embed.color = COLOR_PRIMARY;
        break;
      }

      case NotificationType.MATCH_COMPLETED: {
        const { game = 'Match', result = 'COMPLETED', eloChange = 0, pointsAwarded = 0, opponentName } = payload;
        const won = result.toUpperCase() === 'WIN' || result.toUpperCase() === 'WON';
        embed.title = won ? `Victory in ${game}!` : `${game} Concluded`;
        embed.color = won ? COLOR_SUCCESS : COLOR_DANGER;
        embed.description = [
          `**Opponent:** ${opponentName || 'Unknown'}`,
          `**Outcome:** ${won ? 'Victory' : result === 'DRAW' ? 'Draw' : 'Defeat'}`,
          eloChange ? `**Rating Change:** ${eloChange > 0 ? `+${eloChange}` : eloChange} Elo` : null,
          pointsAwarded ? `**Rewards:** +${pointsAwarded} XP / Points` : null,
        ].filter(Boolean).join('\n');
        break;
      }

      case NotificationType.CHALLENGE_RECEIVED: {
        const challenger = payload.challengerName || 'A Player';
        const game = payload.game || 'Game';
        const wager = payload.wager ? `${payload.wager} USDC` : 'Casual (No Wager)';
        const challengeId = payload.challengeId || '';
        const acceptCustomId = `act:chal:acc:${challengeId}`;
        const declineCustomId = `act:chal:dec:${challengeId}`;

        embed.title = `Challenge Received from ${challenger}`;
        embed.description = `**Game:** ${game}\n**Wager:** ${wager}\n**Expires:** <t:${Math.floor((Date.now() + 180000) / 1000)}:R>`;
        embed.color = COLOR_PURPLE;

        components.push({
          type: 1,
          components: [
            {
              type: 2,
              style: 3, // Success / Green
              label: 'Accept Challenge',
              custom_id: acceptCustomId,
            },
            {
              type: 2,
              style: 4, // Danger / Red
              label: 'Decline',
              custom_id: declineCustomId,
            },
          ],
        });
        break;
      }

      case NotificationType.CHALLENGE_ACCEPTED: {
        const opponent = payload.opponentName || 'Opponent';
        const game = payload.game || 'Game';
        const roomId = payload.roomId || '';
        const playUrl = payload.playUrl || `${APP_URL}/game/${game.toLowerCase()}?room=${roomId}`;

        embed.title = `Challenge Accepted!`;
        embed.description = `**${opponent}** accepted your challenge for **${game}**!\nGet ready, your match room is live.`;
        embed.color = COLOR_SUCCESS;

        components.push({
          type: 1,
          components: [
            {
              type: 2,
              style: 5,
              label: 'Enter Match',
              url: playUrl,
            },
          ],
        });
        break;
      }

      case NotificationType.CHALLENGE_DECLINED: {
        const opponent = payload.opponentName || 'Opponent';
        embed.title = `Challenge Declined`;
        embed.description = `**${opponent}** declined your challenge request.`;
        embed.color = COLOR_DANGER;
        break;
      }

      case NotificationType.CHALLENGE_EXPIRED: {
        const opponent = payload.opponentName || 'Opponent';
        embed.title = `Challenge Expired`;
        embed.description = `The challenge with **${opponent}** has expired due to no response.`;
        embed.color = COLOR_WARNING;
        break;
      }

      case NotificationType.TOURNAMENT_JOINED: {
        const tournamentName = payload.tournamentName || 'Tournament';
        embed.title = `Tournament Registration Confirmed!`;
        embed.description = `You have successfully joined **${tournamentName}**.\nStay tuned for bracket generation and match announcements!`;
        embed.color = COLOR_SUCCESS;
        break;
      }

      case NotificationType.TOURNAMENT_STARTING: {
        const tournamentName = payload.tournamentName || 'Tournament';
        const timeRemaining = payload.timeRemaining || 'soon';
        embed.title = `Tournament Starting: ${tournamentName}`;
        embed.description = `The tournament will commence in **${timeRemaining}**. Check your bracket positioning!`;
        embed.color = COLOR_WARNING;
        break;
      }

      case NotificationType.TOURNAMENT_STARTED: {
        const tournamentName = payload.tournamentName || 'Tournament';
        const tournamentId = payload.tournamentId || '';
        embed.title = `Tournament In Progress: ${tournamentName}`;
        embed.description = `Brackets have been finalized and Round 1 matches are underway!`;
        embed.color = COLOR_PRIMARY;

        if (tournamentId) {
          components.push({
            type: 1,
            components: [
              {
                type: 2,
                style: 2,
                label: 'View Bracket',
                custom_id: `act:tournament:bracket:${tournamentId}`,
              },
            ],
          });
        }
        break;
      }

      case NotificationType.TOURNAMENT_MATCH_READY: {
        const { tournamentName = 'Tournament', round = 1, opponentName = 'Opponent', matchUrl = APP_URL } = payload;
        embed.title = `Tournament Match Ready — Round ${round}`;
        embed.description = `Your Round **${round}** matchup in **${tournamentName}** against **${opponentName}** is ready!\nJoin the room now to avoid forfeiture.`;
        embed.color = COLOR_WARNING;

        components.push({
          type: 1,
          components: [
            {
              type: 2,
              style: 5,
              label: 'Enter Tournament Match',
              url: matchUrl,
            },
          ],
        });
        break;
      }

      case NotificationType.TOURNAMENT_ADVANCED: {
        const { tournamentName = 'Tournament', nextRound = 2 } = payload;
        embed.title = `Round Victory!`;
        embed.description = `Congratulations! You won your match and advanced to **Round ${nextRound}** in **${tournamentName}**!`;
        embed.color = COLOR_SUCCESS;
        break;
      }

      case NotificationType.TOURNAMENT_ELIMINATED: {
        const { tournamentName = 'Tournament' } = payload;
        embed.title = `Eliminated from ${tournamentName}`;
        embed.description = `Good effort! You have been eliminated from the tournament. Keep practicing for the next arena!`;
        embed.color = COLOR_DANGER;
        break;
      }

      case NotificationType.TOURNAMENT_COMPLETED: {
        const { tournamentName = 'Tournament', winnerName = 'Champion', prize = '' } = payload;
        embed.title = `Tournament Concluded: ${tournamentName}`;
        embed.description = `**Champion:** **${winnerName}**\n${prize ? `**Prize Awarded:** ${prize}\n` : ''}Thank you to all participants for competing!`;
        embed.color = COLOR_WARNING;
        break;
      }

      case NotificationType.DAILY_AVAILABLE: {
        const streak = payload.streak || 1;
        const rewardXp = payload.rewardXp || 100;
        embed.title = `Daily Rewards Available!`;
        embed.description = `Your daily check-in is ready to claim!\n**Current Streak:** ${streak} Days\n**Claimable:** +${rewardXp} XP`;
        embed.color = COLOR_PRIMARY;

        components.push({
          type: 1,
          components: [
            {
              type: 2,
              style: 1,
              label: 'Claim Daily XP',
              custom_id: 'act:daily:claim',
            },
          ],
        });
        break;
      }

      default: {
        embed.title = `NexPlay Notification`;
        embed.description = payload.message || payload.text || 'You have a new update on NexPlay.';
        break;
      }
    }

    const result = { embeds: [embed] };
    if (components.length > 0) {
      result.components = components;
    }
    return result;
  }
}

module.exports = { DiscordNotificationAdapter };
