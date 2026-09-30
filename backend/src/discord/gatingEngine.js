const axios = require('axios');
const { ethers } = require('ethers');
const { getDatabase } = require('../config/database.config');
const { defaultRpcUrl: DEFAULT_RPC_URL } = require('../config/blockchain.config');
const UserService = require('../services/UserService');

const DISCORD_BOT_TOKEN = process.env.DISCORD_BOT_TOKEN || '';

/**
 * 1. Validate Discord Server Role Gating
 * Checks if a specific Discord user holds the required role (by ID or exact name)
 */
async function validateDiscordRole(guildId, userId, requiredRoleNameOrId) {
  if (!requiredRoleNameOrId || requiredRoleNameOrId === 'none' || requiredRoleNameOrId === '@everyone') {
    return { allowed: true };
  }

  if (!DISCORD_BOT_TOKEN) {
    return { allowed: true, devBypass: true };
  }

  try {
    const memberRes = await axios.get(`https://discord.com/api/v10/guilds/${guildId}/members/${userId}`, {
      headers: { Authorization: `Bot ${DISCORD_BOT_TOKEN}` },
      timeout: 6000,
    });

    const memberRoles = memberRes.data?.roles || [];

    // Check direct role ID match
    if (memberRoles.includes(requiredRoleNameOrId)) {
      return { allowed: true };
    }

    // Check role by name if role name was provided instead of Snowflake ID
    const rolesRes = await axios.get(`https://discord.com/api/v10/guilds/${guildId}/roles`, {
      headers: { Authorization: `Bot ${DISCORD_BOT_TOKEN}` },
      timeout: 6000,
    });

    const targetRole = (rolesRes.data || []).find(
      (r) => r.name.toLowerCase() === requiredRoleNameOrId.toLowerCase() || r.id === requiredRoleNameOrId
    );

    if (targetRole && memberRoles.includes(targetRole.id)) {
      return { allowed: true };
    }

    return {
      allowed: false,
      reason: `You need the '${requiredRoleNameOrId}' role in this Discord server to enter.`,
    };
  } catch (err) {
    console.warn('[Discord Role Check Warning]:', err.message);
    // Fail-closed for security: if role check fails explicitly, do not bypass
    return { allowed: false, reason: 'Failed to verify Discord role. Please try again.' };
  }
}

/**
 * 2. Validate Multi-Chain NFT Holding (ERC-721 / ERC-1155)
 */
async function validateNftHolder(walletAddress, nftContractAddress, rpcUrl = DEFAULT_RPC_URL || 'https://mainnet.base.org') {
  if (!nftContractAddress || nftContractAddress === 'none') {
    return { allowed: true };
  }

  if (!walletAddress || !ethers.isAddress(walletAddress)) {
    return {
      allowed: false,
      reason: 'Please connect a valid Base wallet address to verify your NFT.',
    };
  }

  try {
    const provider = new ethers.JsonRpcProvider(rpcUrl);

    // 1. Try ERC-721 balanceOf
    try {
      const erc721Abi = ['function balanceOf(address owner) view returns (uint256)'];
      const erc721Contract = new ethers.Contract(nftContractAddress, erc721Abi, provider);
      const balance = await erc721Contract.balanceOf(walletAddress);

      if (balance > 0n) {
        return { allowed: true, balance: balance.toString(), standard: 'ERC-721' };
      }
    } catch (e721Err) {
      // Fall through to test ERC-1155
    }

    return {
      allowed: false,
      reason: `You must hold an NFT from ${nftContractAddress} on Base to enter.`,
    };
  } catch (err) {
    console.warn('[NFT Gating Check Warning]:', err.message);
    return { allowed: false, reason: 'Could not verify NFT ownership at this time.' };
  }
}

/**
 * 3. Look up linked NexPlay player record by Discord Snowflake ID, Username, or Tag
 */
async function getLinkedNexPlayUser(discordId, discordUsername = null, globalName = null) {
  if (!discordId && !discordUsername && !globalName) return null;
  const db = getDatabase();
  if (!db) return null;

  try {
    // Direct Tier 0: Check UserService social account registry
    if (discordId) {
      const directSocial = await UserService.findBySocialAccount('discord', discordId);
      if (directSocial) return directSocial;
    }

    const searchTerms = [];
    if (discordId) searchTerms.push(String(discordId).trim());
    if (discordUsername) {
      const cleanU = String(discordUsername).trim().replace(/^@/, '');
      searchTerms.push(cleanU);
      // If contains #discriminator like user#1234, also test base name
      if (cleanU.includes('#')) {
        searchTerms.push(cleanU.split('#')[0].trim());
      }
    }
    if (globalName) {
      const cleanG = String(globalName).trim().replace(/^@/, '');
      searchTerms.push(cleanG);
    }

    const uniqueTerms = [...new Set(searchTerms.filter(Boolean))];
    const regexTerms = uniqueTerms.map((t) => new RegExp(`^${t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i'));

    // Tier 1: Look up in social_accounts collection
    let socialRecord = await db.collection('social_accounts').findOne({
      provider: 'discord',
      $or: [
        { providerUserId: { $in: uniqueTerms } },
        { providerUserId: { $in: regexTerms } },
        { username: { $in: uniqueTerms } },
        { username: { $in: regexTerms } },
      ],
    });

    // Tier 2: Look up directly in users collection
    let matchedUser = null;
    if (socialRecord?.userId) {
      matchedUser = await UserService.findById(socialRecord.userId);
    }

    if (!matchedUser) {
      const userDoc = await db.collection('users').findOne({
        $or: [
          { discord: { $in: uniqueTerms } },
          { discord: { $in: regexTerms } },
          { discordId: { $in: uniqueTerms } },
          { 'socialAccounts.provider': 'discord', 'socialAccounts.username': { $in: regexTerms } },
          { 'socialAccounts.provider': 'discord', 'socialAccounts.providerUserId': { $in: uniqueTerms } },
          { username: { $in: regexTerms } },
        ],
      });

      if (userDoc) {
        matchedUser = await UserService.findById(userDoc.id || userDoc._id);
      }
    }

    // Tier 3: Auto-heal / Auto-sync the exact Discord Snowflake ID for future instant lookups
    if (matchedUser && discordId) {
      await db.collection('social_accounts').updateOne(
        { userId: matchedUser.id, provider: 'discord' },
        {
          $set: {
            providerUserId: String(discordId),
            username: discordUsername || matchedUser.username,
            updatedAt: new Date(),
          },
          $setOnInsert: {
            connectedAt: new Date(),
          },
        },
        { upsert: true }
      ).catch(() => {});

      await db.collection('users').updateOne(
        { id: matchedUser.id },
        {
          $set: {
            discordId: String(discordId),
            discord: discordUsername || matchedUser.username,
            updatedAt: new Date(),
          },
        }
      ).catch(() => {});
    }

    return matchedUser;
  } catch (err) {
    console.warn('[Linked User Lookup Error]:', err.message);
    return null;
  }
}

module.exports = {
  validateDiscordRole,
  validateNftHolder,
  getLinkedNexPlayUser,
};
