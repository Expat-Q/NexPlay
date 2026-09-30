const axios = require('axios');
const databaseConfig = require('../../../config/database.config');
const NFTEligibilityService = require('../../../services/NFTEligibilityService');
const { getLinkedNexPlayUser } = require('../../../discord/gatingEngine');

const DISCORD_BOT_TOKEN = process.env.DISCORD_BOT_TOKEN || '';
const DISCORD_API_BASE = 'https://discord.com/api/v10';

class DiscordGatingAdapter {
  constructor({
    botToken = DISCORD_BOT_TOKEN,
    nftEligibilityService = NFTEligibilityService,
    apiBase = DISCORD_API_BASE,
    httpClient = axios,
  } = {}) {
    this.botToken = botToken;
    this.nftEligibilityService = nftEligibilityService;
    this.apiBase = apiBase;
    this.httpClient = httpClient;
  }

  /**
   * Fetch current roles held by a Discord guild member
   */
  async getMemberRoles(guildId, discordUserId) {
    if (!guildId || !discordUserId) return [];
    if (!this.botToken) return [];

    try {
      const res = await this.httpClient.get(`${this.apiBase}/guilds/${guildId}/members/${discordUserId}`, {
        headers: { Authorization: `Bot ${this.botToken}` },
        timeout: 6000,
      });
      return res.data?.roles || [];
    } catch (err) {
      console.warn(`[DiscordGatingAdapter] Failed to fetch member roles for ${discordUserId}:`, err.message);
      return [];
    }
  }

  /**
   * Fetch server configuration and NFT gate settings
   */
  async getGuildConfig(guildId) {
    if (!guildId) return null;
    const db = databaseConfig.getDatabase ? databaseConfig.getDatabase() : null;
    if (!db) return null;

    return await db.collection('discord_server_config').findOne({ guildId: String(guildId) });
  }

  /**
   * Save or update server configuration with NFT gating fields
   */
  async saveGuildConfig(guildId, {
    guildName = 'Discord Server',
    gameChannelId = null,
    announcementChannelId = null,
    hostRoleId = null,
    gladiatorRoleId = null,
    centurionRoleId = null,
    nftGateEnabled = false,
    nftChainId = 8453,
    nftContractAddress = null,
    nftStandard = 'ERC721',
    nftTokenId = null,
    nftMinBalance = 1,
    nftRoleId = null,
    accentColor = 0x00E5FF,
    configuredBy = null,
  } = {}) {
    if (!guildId) return null;
    const db = databaseConfig.getDatabase ? databaseConfig.getDatabase() : null;
    if (!db) return null;

    const now = new Date();
    const updateDoc = {
      $set: {
        guildId: String(guildId),
        guildName,
        setupComplete: true,
        gameChannelId: gameChannelId ? String(gameChannelId) : null,
        announcementChannelId: announcementChannelId ? String(announcementChannelId) : null,
        hostRoleId: hostRoleId ? String(hostRoleId) : null,
        gladiatorRoleId: gladiatorRoleId ? String(gladiatorRoleId) : null,
        centurionRoleId: centurionRoleId ? String(centurionRoleId) : null,
        nftGateEnabled: Boolean(nftGateEnabled),
        nftChainId: Number(nftChainId) || 8453,
        nftContractAddress: nftContractAddress ? String(nftContractAddress).trim() : null,
        nftStandard: nftStandard || 'ERC721',
        nftTokenId: nftTokenId !== null && nftTokenId !== undefined ? String(nftTokenId).trim() : null,
        nftMinBalance: Number(nftMinBalance) > 0 ? Number(nftMinBalance) : 1,
        nftRoleId: nftRoleId ? String(nftRoleId) : null,
        accentColor: Number(accentColor) || 0x00E5FF,
        updatedAt: now,
      },
      $setOnInsert: {
        createdAt: now,
        configuredBy: configuredBy ? String(configuredBy) : null,
      },
    };

    await db.collection('discord_server_config').updateOne(
      { guildId: String(guildId) },
      updateDoc,
      { upsert: true }
    );

    return await db.collection('discord_server_config').findOne({ guildId: String(guildId) });
  }

  /**
   * Synchronize Discord Member Role safely and idempotently.
   *
   * Crucial safety guarantee:
   * NEVER revokes or modifies roles when verification status is 'unavailable',
   * 'unsupported', or 'invalid_configuration' (e.g. RPC node offline or network timeout).
   *
   * @param {Object} options
   * @param {string} options.guildId
   * @param {string} options.discordUserId
   * @param {string} options.targetRoleId
   * @param {Object} options.eligibilityResult
   * @returns {Promise<{
   *   action: 'granted'|'already_held'|'revoked'|'not_held'|'preserved',
   *   success: boolean,
   *   roleId: string,
   *   userId: string,
   *   reason?: string
   * }>}
   */
  async syncMemberRole({ guildId, discordUserId, targetRoleId, eligibilityResult }) {
    if (!guildId || !discordUserId || !targetRoleId) {
      return {
        action: 'preserved',
        success: false,
        roleId: targetRoleId || null,
        userId: discordUserId || null,
        reason: 'Missing guildId, discordUserId, or targetRoleId',
      };
    }

    // Safety guard: If verification failed due to RPC error / unavailable, PRESERVE ROLES
    if (!eligibilityResult || eligibilityResult.status === 'unavailable' || eligibilityResult.status === 'unsupported') {
      return {
        action: 'preserved',
        success: false,
        roleId: targetRoleId,
        userId: discordUserId,
        reason: eligibilityResult?.reason || 'Verification service unavailable. Role state preserved.',
      };
    }

    if (eligibilityResult.status === 'invalid_configuration') {
      return {
        action: 'preserved',
        success: false,
        roleId: targetRoleId,
        userId: discordUserId,
        reason: 'Invalid NFT gating configuration. Role state preserved.',
      };
    }

    const currentRoles = await this.getMemberRoles(guildId, discordUserId);
    const hasRole = currentRoles.includes(targetRoleId);

    // 1. Grant Role if eligible
    if (eligibilityResult.status === 'verified' && eligibilityResult.eligible) {
      if (hasRole) {
        return {
          action: 'already_held',
          success: true,
          roleId: targetRoleId,
          userId: discordUserId,
        };
      }

      if (!this.botToken) {
        return {
          action: 'granted',
          success: true,
          roleId: targetRoleId,
          userId: discordUserId,
          devBypass: true,
        };
      }

      try {
        await this.httpClient.put(
          `${this.apiBase}/guilds/${guildId}/members/${discordUserId}/roles/${targetRoleId}`,
          {},
          {
            headers: {
              Authorization: `Bot ${this.botToken}`,
              'X-Audit-Log-Reason': 'NexPlay NFT Gating Verification: Granted Role',
            },
            timeout: 6000,
          }
        );
        return {
          action: 'granted',
          success: true,
          roleId: targetRoleId,
          userId: discordUserId,
        };
      } catch (err) {
        return {
          action: 'preserved',
          success: false,
          roleId: targetRoleId,
          userId: discordUserId,
          reason: `Discord API error granting role: ${err.message}`,
        };
      }
    }

    // 2. Revoke Role only if proven NOT eligible
    if (eligibilityResult.status === 'not_eligible' && !eligibilityResult.eligible) {
      if (!hasRole) {
        return {
          action: 'not_held',
          success: true,
          roleId: targetRoleId,
          userId: discordUserId,
        };
      }

      if (!this.botToken) {
        return {
          action: 'revoked',
          success: true,
          roleId: targetRoleId,
          userId: discordUserId,
          devBypass: true,
        };
      }

      try {
        await this.httpClient.delete(
          `${this.apiBase}/guilds/${guildId}/members/${discordUserId}/roles/${targetRoleId}`,
          {
            headers: {
              Authorization: `Bot ${this.botToken}`,
              'X-Audit-Log-Reason': 'NexPlay NFT Gating: Revoked role (insufficient balance)',
            },
            timeout: 6000,
          }
        );
        return {
          action: 'revoked',
          success: true,
          roleId: targetRoleId,
          userId: discordUserId,
        };
      } catch (err) {
        return {
          action: 'preserved',
          success: false,
          roleId: targetRoleId,
          userId: discordUserId,
          reason: `Discord API error revoking role: ${err.message}`,
        };
      }
    }

    return {
      action: 'preserved',
      success: true,
      roleId: targetRoleId,
      userId: discordUserId,
    };
  }

  /**
   * Verify and sync Discord Member for a specific Guild Gating Rule
   */
  async verifyAndSyncMember(guildId, discordUserId, discordUsername = null) {
    const config = await this.getGuildConfig(guildId);
    if (!config || !config.nftGateEnabled || !config.nftContractAddress || !config.nftRoleId) {
      return {
        configured: false,
        message: 'NFT gating is not configured or disabled for this Discord server.',
      };
    }

    const linkedUser = await getLinkedNexPlayUser(discordUserId, discordUsername);

    const eligibilityResult = await this.nftEligibilityService.checkEligibility({
      user: linkedUser,
      userId: linkedUser?.id || null,
      chainId: config.nftChainId || 8453,
      contractAddress: config.nftContractAddress,
      standard: config.nftStandard || 'ERC721',
      tokenId: config.nftTokenId || null,
      minBalance: config.nftMinBalance || 1,
    });

    const syncResult = await this.syncMemberRole({
      guildId,
      discordUserId,
      targetRoleId: config.nftRoleId,
      eligibilityResult,
    });

    return {
      configured: true,
      linkedUser: linkedUser ? { id: linkedUser.id, username: linkedUser.username } : null,
      eligibility: eligibilityResult,
      sync: syncResult,
    };
  }
}

const defaultInstance = new DiscordGatingAdapter();

module.exports = defaultInstance;
module.exports.DiscordGatingAdapter = DiscordGatingAdapter;
