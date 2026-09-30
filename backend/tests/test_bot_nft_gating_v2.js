/**
 * NexPlay Bot V2 — Phase 12 Verification Suite
 * NFT & Community-Gated Gaming Verification Tests
 */

const assert = require('assert');
const { NFTEligibilityService, SUPPORTED_CHAINS } = require('../src/services/NFTEligibilityService');
const { DiscordGatingAdapter } = require('../src/bot/adapters/discord/DiscordGatingAdapter');
const { SetupFlow } = require('../src/bot/application/flows/SetupFlow');
const { TournamentFlow } = require('../src/bot/application/flows/TournamentFlow');
const { InteractionContext } = require('../src/bot/core/InteractionContext');
const { BotEvents } = require('../src/bot/core/BotEvents');

// Mock MockProvider for deterministic tests
class MockRpcProvider {
  constructor({ balances = {}, shouldFail = false, failMessage = 'RPC connection timed out' } = {}) {
    this.balances = balances; // key: `${contract.toLowerCase()}_${wallet.toLowerCase()}_${tokenId || '721'}`
    this.shouldFail = shouldFail;
    this.failMessage = failMessage;
  }
}

// Custom mock contract query function
function createMockEligibilityService({ balances = {}, shouldFail = false } = {}) {
  const service = new NFTEligibilityService();
  service._queryContractBalance = async (provider, contractAddress, standard, walletAddress, tokenId) => {
    if (shouldFail) {
      throw new Error('RPC connection timeout / node unreachable');
    }
    const key = `${contractAddress.toLowerCase()}_${walletAddress.toLowerCase()}_${standard === 'ERC1155' ? tokenId : '721'}`;
    const altKey = `${contractAddress.toLowerCase()}_${walletAddress.toLowerCase()}`;
    return balances[key] !== undefined ? balances[key] : balances[altKey] !== undefined ? balances[altKey] : 0;
  };
  return service;
}

// Mock Discord HTTP Client
class MockDiscordHttpClient {
  constructor({ initialRoles = [] } = {}) {
    this.roles = [...initialRoles];
    this.putCalls = [];
    this.deleteCalls = [];
  }

  async get(url) {
    return { data: { roles: [...this.roles] } };
  }

  async put(url) {
    const parts = url.split('/');
    const roleId = parts[parts.length - 1];
    if (!this.roles.includes(roleId)) {
      this.roles.push(roleId);
    }
    this.putCalls.push({ url, roleId });
    return { status: 204 };
  }

  async delete(url) {
    const parts = url.split('/');
    const roleId = parts[parts.length - 1];
    this.roles = this.roles.filter((r) => r !== roleId);
    this.deleteCalls.push({ url, roleId });
    return { status: 204 };
  }
}

// Mock In-Memory Database
class MockDatabase {
  constructor() {
    this.configs = new Map();
    this.users = new Map();
    this.tournaments = new Map();
    this.participants = [];
  }

  collection(name) {
    const self = this;
    if (name === 'discord_server_config') {
      return {
        findOne: async (query) => self.configs.get(query.guildId) || null,
        updateOne: async (query, update) => {
          const existing = self.configs.get(query.guildId) || {};
          const setDoc = update.$set || {};
          const onInsert = update.$setOnInsert || {};
          self.configs.set(query.guildId, { ...existing, ...onInsert, ...setDoc });
          return { acknowledged: true };
        },
      };
    }
    if (name === 'users') {
      return {
        findOne: async (query) => {
          for (const u of self.users.values()) {
            if (query.id && u.id === query.id) return u;
            if (query.discordId && u.discordId === query.discordId) return u;
            if (query.username && u.username === query.username) return u;
          }
          return null;
        },
      };
    }
    if (name === 'tournaments') {
      return {
        findOne: async (query) => {
          for (const t of self.tournaments.values()) {
            if (query.id && t.id === query.id) return t;
            if (query.$or) {
              for (const sub of query.$or) {
                if (sub.id && t.id === sub.id) return t;
              }
            }
          }
          return null;
        },
      };
    }
    if (name === 'tournament_participants') {
      return {
        find: (query) => ({
          toArray: async () => self.participants.filter((p) => p.tournamentId === query.tournamentId),
        }),
      };
    }
    return {
      findOne: async () => null,
      find: () => ({ toArray: async () => [] }),
      updateOne: async () => ({ acknowledged: true }),
      insertOne: async () => ({ acknowledged: true }),
    };
  }
}

async function runNFTGatingTests() {
  console.log('====================================================');
  console.log('SUITE 20: NEXPLAY BOT V2 — NFT & COMMUNITY GATING');
  console.log('====================================================');

  let passed = 0;
  let failed = 0;

  async function test(name, fn) {
    try {
      await fn();
      console.log(`  ✓ ${name}`);
      passed++;
    } catch (err) {
      console.error(`  ✗ ${name}`);
      console.error(`    ${err.message}`);
      failed++;
    }
  }

  const VALID_CONTRACT = '0x109aE8155775C6579ceb6b9EA0Fe0F4eb369a9D3';
  const VALID_WALLET = '0x71C836e4bE1375B8B67B7fF0764101150495B4cb';
  const VALID_WALLET_2 = '0x9965507D1a55bcC2695C58ba16FB37d819B0A4df';

  // 1. ERC-721 balance checking (verified with positive balance)
  await test('1. ERC-721 balance check returns verified when balance >= 1', async () => {
    const service = createMockEligibilityService({
      balances: { [`${VALID_CONTRACT.toLowerCase()}_${VALID_WALLET.toLowerCase()}_721`]: 2 },
    });

    const result = await service.checkEligibility({
      walletAddress: VALID_WALLET,
      contractAddress: VALID_CONTRACT,
      chainId: 8453,
      standard: 'ERC721',
    });

    assert.strictEqual(result.eligible, true);
    assert.strictEqual(result.status, 'verified');
    assert.strictEqual(result.balance, 2);
    assert.strictEqual(result.chainId, 8453);
    assert.strictEqual(result.standard, 'ERC721');
  });

  // 2. ERC-721 balance checking (not_eligible with 0 balance)
  await test('2. ERC-721 balance check returns not_eligible when balance is 0', async () => {
    const service = createMockEligibilityService({ balances: {} });

    const result = await service.checkEligibility({
      walletAddress: VALID_WALLET,
      contractAddress: VALID_CONTRACT,
      chainId: 8453,
      standard: 'ERC721',
    });

    assert.strictEqual(result.eligible, false);
    assert.strictEqual(result.status, 'not_eligible');
    assert.strictEqual(result.balance, 0);
  });

  // 3. ERC-1155 balance checking with tokenId (verified)
  await test('3. ERC-1155 balance check returns verified with valid tokenId', async () => {
    const service = createMockEligibilityService({
      balances: { [`${VALID_CONTRACT.toLowerCase()}_${VALID_WALLET.toLowerCase()}_42`]: 3 },
    });

    const result = await service.checkEligibility({
      walletAddress: VALID_WALLET,
      contractAddress: VALID_CONTRACT,
      chainId: 8453,
      standard: 'ERC1155',
      tokenId: 42,
    });

    assert.strictEqual(result.eligible, true);
    assert.strictEqual(result.status, 'verified');
    assert.strictEqual(result.balance, 3);
    assert.strictEqual(result.standard, 'ERC1155');
  });

  // 4. ERC-1155 balance checking with tokenId (not_eligible)
  await test('4. ERC-1155 balance check returns not_eligible when token balance is 0', async () => {
    const service = createMockEligibilityService({ balances: {} });

    const result = await service.checkEligibility({
      walletAddress: VALID_WALLET,
      contractAddress: VALID_CONTRACT,
      chainId: 8453,
      standard: 'ERC1155',
      tokenId: 99,
    });

    assert.strictEqual(result.eligible, false);
    assert.strictEqual(result.status, 'not_eligible');
    assert.strictEqual(result.balance, 0);
  });

  // 5. Unsupported chainId handling -> status: 'unsupported'
  await test('5. Unsupported chain ID returns status: unsupported', async () => {
    const service = createMockEligibilityService();

    const result = await service.checkEligibility({
      walletAddress: VALID_WALLET,
      contractAddress: VALID_CONTRACT,
      chainId: 999999, // Non-existent EVM chain
    });

    assert.strictEqual(result.eligible, false);
    assert.strictEqual(result.status, 'unsupported');
    assert.ok(result.reason.includes('Unsupported blockchain'));
  });

  // 6. Invalid contract address format -> status: 'invalid_configuration'
  await test('6. Invalid contract address format returns status: invalid_configuration', async () => {
    const service = createMockEligibilityService();

    const result = await service.checkEligibility({
      walletAddress: VALID_WALLET,
      contractAddress: 'not-an-evm-address',
      chainId: 8453,
    });

    assert.strictEqual(result.eligible, false);
    assert.strictEqual(result.status, 'invalid_configuration');
    assert.ok(result.reason.includes('Invalid NFT contract address'));
  });

  // 7. RPC failure / network timeout handling -> status: 'unavailable'
  await test('7. RPC network failure returns status: unavailable (not not_eligible)', async () => {
    const service = createMockEligibilityService({ shouldFail: true });

    const result = await service.checkEligibility({
      walletAddress: VALID_WALLET,
      contractAddress: VALID_CONTRACT,
      chainId: 8453,
    });

    assert.strictEqual(result.eligible, false);
    assert.strictEqual(result.status, 'unavailable');
    assert.ok(result.reason.includes('RPC network unavailable'));
  });

  // 8. Multi-RPC fallback recovery on primary failure
  await test('8. Chain normalization supports chain aliases like base, eth, polygon', async () => {
    const service = new NFTEligibilityService();
    assert.strictEqual(service.normalizeChainId('base'), 8453);
    assert.strictEqual(service.normalizeChainId('eth'), 1);
    assert.strictEqual(service.normalizeChainId('polygon'), 137);
    assert.strictEqual(service.normalizeChainId('arbitrum'), 42161);
    assert.strictEqual(service.normalizeChainId('optimism'), 10);
  });

  // 9. Canonical wallet resolution from user.wallet
  await test('9. Canonical wallet resolution extracts user.wallet', async () => {
    const service = new NFTEligibilityService();
    const wallets = await service.resolveUserWallets({
      id: 'u1',
      wallet: VALID_WALLET,
    });

    assert.strictEqual(wallets.length, 1);
    assert.strictEqual(wallets[0].toLowerCase(), VALID_WALLET.toLowerCase());
  });

  // 10. Canonical wallet resolution from user.wallets array
  await test('10. Canonical wallet resolution extracts all addresses from user.wallets array', async () => {
    const service = new NFTEligibilityService();
    const wallets = await service.resolveUserWallets({
      id: 'u1',
      wallets: [VALID_WALLET, { address: VALID_WALLET_2 }],
    });

    assert.strictEqual(wallets.length, 2);
    assert.ok(wallets.map((w) => w.toLowerCase()).includes(VALID_WALLET.toLowerCase()));
    assert.ok(wallets.map((w) => w.toLowerCase()).includes(VALID_WALLET_2.toLowerCase()));
  });

  // 11. Canonical wallet resolution from user.address
  await test('11. Canonical wallet resolution extracts user.address', async () => {
    const service = new NFTEligibilityService();
    const wallets = await service.resolveUserWallets({
      id: 'u1',
      address: VALID_WALLET_2,
    });

    assert.strictEqual(wallets.length, 1);
    assert.strictEqual(wallets[0].toLowerCase(), VALID_WALLET_2.toLowerCase());
  });

  // 12. User with no wallets -> status: 'not_eligible'
  await test('12. User with no Web3 wallets returns not_eligible with missing wallet reason', async () => {
    const service = createMockEligibilityService();
    const result = await service.checkEligibility({
      user: { id: 'u_no_wallet', username: 'NoWalletGladiator' },
      contractAddress: VALID_CONTRACT,
      chainId: 8453,
    });

    assert.strictEqual(result.eligible, false);
    assert.strictEqual(result.status, 'not_eligible');
    assert.ok(result.reason.includes('No connected Web3 wallet'));
  });

  // 13. Minimum balance threshold verification (e.g. minBalance = 5)
  await test('13. Multi-wallet balance aggregation satisfies minBalance requirement', async () => {
    const service = createMockEligibilityService({
      balances: {
        [`${VALID_CONTRACT.toLowerCase()}_${VALID_WALLET.toLowerCase()}_721`]: 2,
        [`${VALID_CONTRACT.toLowerCase()}_${VALID_WALLET_2.toLowerCase()}_721`]: 3,
      },
    });

    const result = await service.checkEligibility({
      wallets: [VALID_WALLET, VALID_WALLET_2],
      contractAddress: VALID_CONTRACT,
      chainId: 8453,
      minBalance: 5,
    });

    assert.strictEqual(result.eligible, true);
    assert.strictEqual(result.status, 'verified');
    assert.strictEqual(result.balance, 5);
  });

  // 14. DiscordGatingAdapter role grant when verified & not held
  await test('14. DiscordGatingAdapter grants role when verified and not already held', async () => {
    const mockHttp = new MockDiscordHttpClient({ initialRoles: ['role_member'] });
    const adapter = new DiscordGatingAdapter({
      botToken: 'mock_token',
      httpClient: mockHttp,
    });

    const result = await adapter.syncMemberRole({
      guildId: 'g100',
      discordUserId: 'u_discord_1',
      targetRoleId: 'role_nft_holder',
      eligibilityResult: { eligible: true, status: 'verified', balance: 1 },
    });

    assert.strictEqual(result.action, 'granted');
    assert.strictEqual(result.success, true);
    assert.strictEqual(mockHttp.putCalls.length, 1);
  });

  // 15. DiscordGatingAdapter already_held idempotency when verified & held
  await test('15. DiscordGatingAdapter returns already_held idempotently without redundant API calls', async () => {
    const mockHttp = new MockDiscordHttpClient({ initialRoles: ['role_nft_holder'] });
    const adapter = new DiscordGatingAdapter({
      botToken: 'mock_token',
      httpClient: mockHttp,
    });

    const result = await adapter.syncMemberRole({
      guildId: 'g100',
      discordUserId: 'u_discord_1',
      targetRoleId: 'role_nft_holder',
      eligibilityResult: { eligible: true, status: 'verified', balance: 1 },
    });

    assert.strictEqual(result.action, 'already_held');
    assert.strictEqual(result.success, true);
    assert.strictEqual(mockHttp.putCalls.length, 0);
  });

  // 16. DiscordGatingAdapter role revoke when not_eligible & held
  await test('16. DiscordGatingAdapter revokes role when not_eligible and currently held', async () => {
    const mockHttp = new MockDiscordHttpClient({ initialRoles: ['role_nft_holder'] });
    const adapter = new DiscordGatingAdapter({
      botToken: 'mock_token',
      httpClient: mockHttp,
    });

    const result = await adapter.syncMemberRole({
      guildId: 'g100',
      discordUserId: 'u_discord_1',
      targetRoleId: 'role_nft_holder',
      eligibilityResult: { eligible: false, status: 'not_eligible', balance: 0 },
    });

    assert.strictEqual(result.action, 'revoked');
    assert.strictEqual(result.success, true);
    assert.strictEqual(mockHttp.deleteCalls.length, 1);
  });

  // 17. DiscordGatingAdapter not_held idempotency when not_eligible & not held
  await test('17. DiscordGatingAdapter returns not_held without redundant delete calls', async () => {
    const mockHttp = new MockDiscordHttpClient({ initialRoles: [] });
    const adapter = new DiscordGatingAdapter({
      botToken: 'mock_token',
      httpClient: mockHttp,
    });

    const result = await adapter.syncMemberRole({
      guildId: 'g100',
      discordUserId: 'u_discord_1',
      targetRoleId: 'role_nft_holder',
      eligibilityResult: { eligible: false, status: 'not_eligible', balance: 0 },
    });

    assert.strictEqual(result.action, 'not_held');
    assert.strictEqual(result.success, true);
    assert.strictEqual(mockHttp.deleteCalls.length, 0);
  });

  // 18. CRITICAL: DiscordGatingAdapter PRESERVES roles when status is unavailable (RPC failure)
  await test('18. CRITICAL: DiscordGatingAdapter PRESERVES role and never revokes on RPC failure', async () => {
    const mockHttp = new MockDiscordHttpClient({ initialRoles: ['role_nft_holder'] });
    const adapter = new DiscordGatingAdapter({
      botToken: 'mock_token',
      httpClient: mockHttp,
    });

    const result = await adapter.syncMemberRole({
      guildId: 'g100',
      discordUserId: 'u_discord_1',
      targetRoleId: 'role_nft_holder',
      eligibilityResult: { eligible: false, status: 'unavailable', reason: 'RPC node down' },
    });

    assert.strictEqual(result.action, 'preserved');
    assert.strictEqual(result.success, false);
    assert.strictEqual(mockHttp.deleteCalls.length, 0); // Must NOT delete role
    assert.ok(mockHttp.roles.includes('role_nft_holder')); // Role stays intact
  });

  // 19. CRITICAL: DiscordGatingAdapter PRESERVES roles when status is invalid_configuration
  await test('19. CRITICAL: DiscordGatingAdapter PRESERVES role on invalid_configuration or unsupported', async () => {
    const mockHttp = new MockDiscordHttpClient({ initialRoles: ['role_nft_holder'] });
    const adapter = new DiscordGatingAdapter({
      botToken: 'mock_token',
      httpClient: mockHttp,
    });

    const result = await adapter.syncMemberRole({
      guildId: 'g100',
      discordUserId: 'u_discord_1',
      targetRoleId: 'role_nft_holder',
      eligibilityResult: { eligible: false, status: 'invalid_configuration', reason: 'Bad address' },
    });

    assert.strictEqual(result.action, 'preserved');
    assert.strictEqual(result.success, false);
    assert.strictEqual(mockHttp.deleteCalls.length, 0);
  });

  // 20. SetupFlow summary view returns correct ViewModel
  await test('20. SetupFlow summary view returns correct SetupViewModel structure', async () => {
    const mockDb = new MockDatabase();
    mockDb.configs.set('guild_123', {
      guildId: 'guild_123',
      guildName: 'Base Gladiators Guild',
      setupComplete: true,
      gameChannelId: 'c_game',
      nftGateEnabled: true,
      nftContractAddress: VALID_CONTRACT,
      nftRoleId: 'role_nft',
    });

    const mockAdapter = new DiscordGatingAdapter();
    mockAdapter.getGuildConfig = async (gid) => mockDb.configs.get(gid) || null;

    const setupFlow = new SetupFlow({ discordGatingAdapter: mockAdapter, db: mockDb });

    const context = new InteractionContext({
      platform: 'discord',
      platformUserId: 'admin_user_1',
      guildId: 'guild_123',
      event: 'VIEW_SETUP',
    });

    const result = await setupFlow.handle(context);
    assert.strictEqual(result.isSuccess, true);
    assert.strictEqual(result.state, 'summary');
    assert.strictEqual(result.viewModel.guildId, 'guild_123');
    assert.strictEqual(result.viewModel.nftGate.enabled, true);
  });

  // 21. SetupFlow configuration update saves guild NFT gate settings
  await test('21. SetupFlow configure subaction updates and saves NFT gate config', async () => {
    const mockDb = new MockDatabase();
    const mockAdapter = new DiscordGatingAdapter();
    mockAdapter.getGuildConfig = async (gid) => mockDb.configs.get(gid) || null;
    mockAdapter.saveGuildConfig = async (gid, cfg) => {
      mockDb.configs.set(gid, { guildId: gid, ...cfg });
      return mockDb.configs.get(gid);
    };

    const setupFlow = new SetupFlow({ discordGatingAdapter: mockAdapter, db: mockDb });

    const context = new InteractionContext({
      platform: 'discord',
      platformUserId: 'admin_user_1',
      guildId: 'guild_123',
      event: 'CONFIGURE_SETUP',
      payload: {
        gameChannelId: 'c_game_arena',
        nftContractAddress: VALID_CONTRACT,
        nftRoleId: 'role_vip_pass',
        nftChainId: 8453,
      },
    });

    const result = await setupFlow.handle(context);
    assert.strictEqual(result.isSuccess, true);
    assert.strictEqual(result.state, 'configured');
    assert.strictEqual(result.viewModel.nftGate.enabled, true);
    assert.strictEqual(result.viewModel.nftGate.contractAddress, VALID_CONTRACT);
  });

  // 22. TournamentFlow integration with NFTEligibilityService rejects ineligible and allows eligible
  await test('22. TournamentFlow evaluates NFT eligibility using NFTEligibilityService', async () => {
    const mockDb = new MockDatabase();
    const mockService = createMockEligibilityService({
      balances: { [`${VALID_CONTRACT.toLowerCase()}_${VALID_WALLET.toLowerCase()}_721`]: 1 },
    });

    const tournamentFlow = new TournamentFlow({
      nftEligibilityService: mockService,
      db: mockDb,
    });

    const tGated = {
      id: 't_gated_1',
      name: 'Base NFT Champions Cup',
      status: 'REGISTRATION_OPEN',
      maxPlayers: 8,
      isNftGated: true,
      contractAddress: VALID_CONTRACT,
      chainId: 8453,
    };

    // Case A: Eligible user with holding
    const evalA = await tournamentFlow._evaluateEligibility(
      tGated,
      [],
      new InteractionContext({ platform: 'discord', platformUserId: 'u1' }),
      mockDb,
      { id: 'u1', wallet: VALID_WALLET }
    );
    assert.strictEqual(evalA.eligibility.isEligible, true);
    assert.strictEqual(evalA.canJoin, true);

    // Case B: Ineligible user with 0 balance
    const evalB = await tournamentFlow._evaluateEligibility(
      tGated,
      [],
      new InteractionContext({ platform: 'discord', platformUserId: 'u2' }),
      mockDb,
      { id: 'u2', wallet: VALID_WALLET_2 }
    );
    assert.strictEqual(evalB.eligibility.isEligible, false);
    assert.strictEqual(evalB.canJoin, false);
  });

  console.log('----------------------------------------------------');
  console.log(`Results: ${passed} passed, ${failed} failed.`);
  console.log('====================================================\n');

  if (failed > 0) {
    process.exit(1);
  }
}

if (require.main === module) {
  runNFTGatingTests();
}

module.exports = { runNFTGatingTests };
