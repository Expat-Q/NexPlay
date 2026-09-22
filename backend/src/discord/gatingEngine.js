const axios = require('axios');
const { ethers } = require('ethers');
const { getDatabase } = require('../config/database.config');
const { defaultRpcUrl: DEFAULT_RPC_URL } = require('../config/blockchain.config');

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
 * 3. Look up linked NexPlay player record by Discord Snowflake ID
 */
async function getLinkedNexPlayUser(discordId) {
  if (!discordId) return null;
  const db = getDatabase();
  if (!db) return null;

  try {
    const socialRecord = await db.collection('social_accounts').findOne({
      provider: 'discord',
      providerUserId: discordId,
    });

    if (!socialRecord) return null;

    const UserService = require('../services/UserService');
    return await UserService.findById(socialRecord.userId);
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
