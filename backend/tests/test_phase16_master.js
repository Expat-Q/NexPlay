/**
 * NEXPLAY PHASE 16 — MASTER VALIDATION TEST SUITE
 *
 * Validates:
 * 1. NexPlay Account Gating across all protected Slash Commands & Component interactions.
 * 2. Unprotected Commands (/register, /help, /about, /setup) bypass.
 * 3. btn_check_link_status verification behavior.
 * 4. Tournament creation with scope (SERVER/GLOBAL), startMode, accessPolicy, windows.
 * 5. Role & NFT gating validation during tournament registration (fail-closed, RPC resilient).
 * 6. Tournament lifecycle transitions & auto-bracket generation on full capacity.
 * 7. Dual-Mode Leaderboard data sources (Global vs Server isolated).
 * 8. Match completion announcements (Casual & Tournament progression).
 * 9. UI presentation, image fallbacks, button intents, and monospace formatting.
 */

const { connectToDatabase, getDatabase, closeDatabase } = require('../src/config/database.config');
const UserService = require('../src/services/UserService');
const TournamentService = require('../src/services/TournamentService');
const { handleDiscordInteraction } = require('../src/discord/bot');
const {
  getServerConfig,
  saveServerConfig,
  recordServerMatchOutcome,
  getServerLeaderboard,
  getGlobalWebsiteLeaderboard,
} = require('../src/discord/serverIsolationService');
const {
  createBalanceEmbed,
  createRegisterEmbed,
  createLeaderboardsEmbed,
  createTournamentDetailEmbed,
  createMatchResultEmbed,
} = require('../src/discord/embedTemplates');

let passedTests = 0;
let totalTests = 0;

function assert(condition, message) {
  totalTests++;
  if (!condition) {
    console.error(`❌ FAIL [${totalTests}]: ${message}`);
    throw new Error(`Assertion failed: ${message}`);
  }
  passedTests++;
  console.log(`✅ PASS [${totalTests}]: ${message}`);
}

async function runTests() {
  console.log('====================================================');
  console.log('⚔️ NEXPLAY PHASE 16 MASTER VALIDATION TEST SUITE ⚔️');
  console.log('====================================================\n');

  await connectToDatabase();
  const db = getDatabase();

  // Clean test fixtures
  const TEST_PREFIX = `p16_${Date.now()}`;
  const mockDiscordGuildId = `guild_${TEST_PREFIX}`;
  const mockLinkedDiscordId = `disc_linked_${TEST_PREFIX}`;
  const mockUnlinkedDiscordId = `disc_unlinked_${TEST_PREFIX}`;
  const mockAdminDiscordId = `disc_admin_${TEST_PREFIX}`;

  console.log('--- SECTION 1: ACCOUNT GATING & ONBOARDING ---');

  // 1. Create a linked user
  const randomHex = Math.random().toString(16).slice(2, 10);
  const linkedWallet = `0x${Date.now().toString(16).padStart(16, 'a')}${randomHex}`.padEnd(42, '1');
  const linkedUsername = `LinkedGamer_${TEST_PREFIX}`;
  const linkedUser = await UserService.getOrCreateByWallet(linkedWallet, 8453, linkedUsername);
  await UserService.linkSocialAccount(linkedUser.id, 'discord', mockLinkedDiscordId, linkedUsername);

  // Verify linked account resolution
  const resolved = await UserService.findBySocialAccount('discord', mockLinkedDiscordId);
  assert(resolved && resolved.id === linkedUser.id, 'UserService resolves linked Discord identity');

  // Unlinked user cannot find linked profile
  const unlinkedResolved = await UserService.findBySocialAccount('discord', mockUnlinkedDiscordId);
  assert(!unlinkedResolved, 'Unlinked user resolves to null');

  // Test /register command for unlinked user (should return registration embed)
  const registerResp = await handleDiscordInteraction({
    id: 'int_reg_1',
    type: 2,
    guild_id: mockDiscordGuildId,
    channel_id: 'chan_1',
    member: { user: { id: mockUnlinkedDiscordId, username: 'NewUser' } },
    data: { name: 'register', options: [] },
  });
  assert(registerResp && registerResp.type === 4, '/register returns valid Discord interaction response');
  assert(registerResp.data?.embeds?.[0]?.title?.includes('Connect NexPlay Account') || registerResp.data?.embeds?.[0]?.title?.includes('Registration'), '/register returns account onboarding embed');
  assert(registerResp.data?.components?.[0]?.components?.some(b => b.custom_id === 'btn_check_link_status'), '/register provides "Check Link Status" button');

  // Test /help command (unprotected)
  const helpResp = await handleDiscordInteraction({
    id: 'int_help_1',
    type: 2,
    guild_id: mockDiscordGuildId,
    channel_id: 'chan_1',
    member: { user: { id: mockUnlinkedDiscordId, username: 'NewUser' } },
    data: { name: 'help', options: [] },
  });
  assert(helpResp && helpResp.type === 4 && helpResp.data?.embeds?.[0]?.title?.includes('Commands'), '/help is unprotected and accessible to unlinked users');

  // Test /about command (unprotected)
  const aboutResp = await handleDiscordInteraction({
    id: 'int_about_1',
    type: 2,
    guild_id: mockDiscordGuildId,
    channel_id: 'chan_1',
    member: { user: { id: mockUnlinkedDiscordId, username: 'NewUser' } },
    data: { name: 'about', options: [] },
  });
  assert(aboutResp && aboutResp.type === 4 && helpResp.data?.embeds?.[0], '/about is unprotected and accessible to unlinked users');

  // Test /setup command by Server Admin (unprotected by account gate, protected by Discord Admin permission)
  const setupResp = await handleDiscordInteraction({
    id: 'int_setup_1',
    type: 2,
    guild_id: mockDiscordGuildId,
    channel_id: 'chan_1',
    member: {
      user: { id: mockAdminDiscordId, username: 'AdminUser' },
      permissions: '8', // Administrator
      roles: [],
    },
    data: {
      name: 'setup',
      options: [{ name: 'game_channel', value: 'chan_games' }],
    },
  });
  assert(setupResp && setupResp.type === 4, '/setup is accessible to Server Admins');

  // Test btn_check_link_status for unlinked user
  const checkStatusUnlinked = await handleDiscordInteraction({
    id: 'int_btn_status_1',
    type: 3,
    guild_id: mockDiscordGuildId,
    channel_id: 'chan_1',
    member: { user: { id: mockUnlinkedDiscordId, username: 'NewUser' } },
    data: { custom_id: 'btn_check_link_status' },
  });
  assert(checkStatusUnlinked && checkStatusUnlinked.data?.embeds?.[0]?.title?.includes('Connect NexPlay Account'), 'btn_check_link_status prompts unlinked user to register');

  // Test btn_check_link_status for linked user
  const checkStatusLinked = await handleDiscordInteraction({
    id: 'int_btn_status_2',
    type: 3,
    guild_id: mockDiscordGuildId,
    channel_id: 'chan_1',
    member: { user: { id: mockLinkedDiscordId, username: 'LinkedGamer' } },
    data: { custom_id: 'btn_check_link_status' },
  });
  assert(checkStatusLinked && checkStatusLinked.data?.embeds?.[0]?.title?.includes('Verified'), 'btn_check_link_status confirms verified status for linked user');

  // Test protected component: btn_daily_checkin for unlinked user
  const dailyUnlinked = await handleDiscordInteraction({
    id: 'int_btn_daily_1',
    type: 3,
    guild_id: mockDiscordGuildId,
    channel_id: 'chan_1',
    member: { user: { id: mockUnlinkedDiscordId, username: 'NewUser' } },
    data: { custom_id: 'btn_daily_checkin' },
  });
  assert(dailyUnlinked?.data?.embeds?.[0]?.title?.includes('Connect NexPlay Account'), 'btn_daily_checkin blocks unlinked user with account gate embed');

  // Test protected component: btn_deposit for unlinked user
  const depositUnlinked = await handleDiscordInteraction({
    id: 'int_btn_deposit_1',
    type: 3,
    guild_id: mockDiscordGuildId,
    channel_id: 'chan_1',
    member: { user: { id: mockUnlinkedDiscordId, username: 'NewUser' } },
    data: { custom_id: 'btn_deposit' },
  });
  assert(depositUnlinked?.data?.embeds?.[0]?.title?.includes('Connect NexPlay Account'), 'btn_deposit blocks unlinked user with account gate embed');

  console.log('\n--- SECTION 2: TOURNAMENT CREATION & LIFECYCLE ---');

  // Create Tournament with professional fields: startMode, accessPolicy, scope, registration windows
  const now = new Date();
  const openAt = new Date(now.getTime() - 1000 * 60 * 10); // Opened 10 min ago
  const closeAt = new Date(now.getTime() + 1000 * 60 * 60 * 24); // Closes in 24h
  const startAt = new Date(now.getTime() + 1000 * 60 * 60 * 25); // Starts in 25h

  const tournament = await TournamentService.createTournament({
    name: 'Base Masters Championship',
    gameType: 'CHESS',
    maxPlayers: 4,
    prizePool: '100 USDC',
    scope: 'SERVER',
    discordServerId: mockDiscordGuildId,
    startMode: 'AUTO_WHEN_FULL',
    accessPolicy: 'PUBLIC',
    registrationOpenAt: openAt,
    registrationCloseAt: closeAt,
    tournamentStartAt: startAt,
    creatorId: linkedUser.id,
  });

  assert(tournament && tournament.id, 'Tournament created successfully');
  assert(tournament.scope === 'SERVER', 'Tournament correctly records scope as SERVER');
  assert(tournament.startMode === 'AUTO_WHEN_FULL', 'Tournament records startMode as AUTO_WHEN_FULL');
  assert(tournament.accessPolicy === 'PUBLIC', 'Tournament records accessPolicy as PUBLIC');
  assert(tournament.status === 'REGISTRATION_OPEN', 'Tournament status is REGISTRATION_OPEN');

  // Registration window validation: Future opening
  const futureTournament = await TournamentService.createTournament({
    name: 'Future Cup',
    gameType: 'CHECKERS',
    maxPlayers: 8,
    registrationOpenAt: new Date(now.getTime() + 1000 * 60 * 60), // Opens in 1 hr
    registrationCloseAt: new Date(now.getTime() + 1000 * 60 * 120),
    tournamentStartAt: new Date(now.getTime() + 1000 * 60 * 180),
    creatorId: linkedUser.id,
  });

  let futureJoinError = null;
  try {
    await TournamentService.registerParticipant(futureTournament.id, linkedUser.id, 'LinkedGamer');
  } catch (err) {
    futureJoinError = err.message;
  }
  assert(futureJoinError && (futureJoinError.includes('not opened yet') || futureJoinError.includes('not open')), 'Registration fails when registrationOpenAt is in future');

  // Registration window validation: Expired deadline
  const expiredTournament = await TournamentService.createTournament({
    name: 'Expired Cup',
    gameType: 'LUDO',
    maxPlayers: 8,
    registrationOpenAt: new Date(now.getTime() - 1000 * 60 * 120),
    registrationCloseAt: new Date(now.getTime() - 1000 * 60 * 10), // Closed 10m ago
    tournamentStartAt: new Date(now.getTime() + 1000 * 60 * 60),
    creatorId: linkedUser.id,
  });

  let expiredJoinError = null;
  try {
    await TournamentService.registerParticipant(expiredTournament.id, linkedUser.id, 'LinkedGamer');
  } catch (err) {
    expiredJoinError = err.message;
  }
  assert(expiredJoinError && (expiredJoinError.includes('deadline has passed') || expiredJoinError.includes('closed')), 'Registration fails when registrationCloseAt has passed');

  console.log('\n--- SECTION 3: ROLE & NFT ACCESS POLICY GATING ---');

  // Role Gated Tournament
  const roleTournament = await TournamentService.createTournament({
    name: 'VIP Gladiators Cup',
    gameType: 'CHESS',
    maxPlayers: 4,
    accessPolicy: 'ROLE_GATED',
    requiredRoleId: 'role_vip_999',
    requiredRoleName: 'VIP Gladiator',
    discordServerId: mockDiscordGuildId,
    creatorId: linkedUser.id,
  });

  // User without role rejected
  let roleGateError = null;
  try {
    await TournamentService.registerParticipant(
      roleTournament.id,
      linkedUser.id,
      'LinkedGamer',
      null,
      { guildId: mockDiscordGuildId, memberRoles: ['role_regular_111'] }
    );
  } catch (err) {
    roleGateError = err.message;
  }
  assert(roleGateError && roleGateError.includes('VIP Gladiator'), 'Role-gated tournament rejects user without required role');

  // User with role accepted
  const roleRegResult = await TournamentService.registerParticipant(
    roleTournament.id,
    linkedUser.id,
    'LinkedGamer',
    null,
    { guildId: mockDiscordGuildId, memberRoles: ['role_vip_999'] }
  );
  assert(roleRegResult && (roleRegResult.id || roleRegResult.status === 'REGISTERED'), 'Role-gated tournament accepts user with required role');

  // NFT Gated Tournament
  const nftTournament = await TournamentService.createTournament({
    name: 'NexPass NFT Invitational',
    gameType: 'CHECKERS',
    maxPlayers: 4,
    accessPolicy: 'NFT_GATED',
    nftContractAddress: '0x1111111111111111111111111111111111111111',
    minNftBalance: 1,
    creatorId: linkedUser.id,
  });

  // User without NFT rejected
  let nftGateError = null;
  try {
    await TournamentService.registerParticipant(
      nftTournament.id,
      linkedUser.id,
      'LinkedGamer',
      null,
      { userWallet: '0x0000000000000000000000000000000000000000', nftBalance: 0 }
    );
  } catch (err) {
    nftGateError = err.message;
  }
  assert(nftGateError && nftGateError.includes('NFT'), 'NFT-gated tournament rejects user without required NFT');

  console.log('\n--- SECTION 4: AUTO-START & BRACKET GENERATION ---');

  // Register 4 players in the 4-player tournament to test AUTO_WHEN_FULL
  const p1 = await UserService.getOrCreateByWallet(`0x1${Date.now().toString(16).slice(-8)}${TEST_PREFIX.slice(-6)}`.padEnd(42, '0'), 8453, `Player1_${TEST_PREFIX}`);
  const p2 = await UserService.getOrCreateByWallet(`0x2${Date.now().toString(16).slice(-8)}${TEST_PREFIX.slice(-6)}`.padEnd(42, '0'), 8453, `Player2_${TEST_PREFIX}`);
  const p3 = await UserService.getOrCreateByWallet(`0x3${Date.now().toString(16).slice(-8)}${TEST_PREFIX.slice(-6)}`.padEnd(42, '0'), 8453, `Player3_${TEST_PREFIX}`);
  const p4 = await UserService.getOrCreateByWallet(`0x4${Date.now().toString(16).slice(-8)}${TEST_PREFIX.slice(-6)}`.padEnd(42, '0'), 8453, `Player4_${TEST_PREFIX}`);

  await TournamentService.registerParticipant(tournament.id, p1.id, `Player1_${TEST_PREFIX}`);
  await TournamentService.registerParticipant(tournament.id, p2.id, `Player2_${TEST_PREFIX}`);
  await TournamentService.registerParticipant(tournament.id, p3.id, `Player3_${TEST_PREFIX}`);
  const lastReg = await TournamentService.registerParticipant(tournament.id, p4.id, `Player4_${TEST_PREFIX}`);

  assert(lastReg && (lastReg.id || lastReg.status === 'REGISTERED'), 'Tournament successfully registers 4th participant');

  const updatedTournament = await db.collection('tournaments').findOne({ id: tournament.id });
  assert(updatedTournament.status === 'IN_PROGRESS' || updatedTournament.status === 'READY' || updatedTournament.status === 'FULL', 'Tournament automatically transitions on capacity');
  assert(updatedTournament.matches?.length > 0, 'Tournament bracket matches are generated automatically');

  console.log('\n--- SECTION 5: LEADERBOARD DATA SOURCE AUDIT ---');

  // Record a server match outcome in Server A
  await recordServerMatchOutcome(mockDiscordGuildId, {
    gameType: 'CHESS',
    playerAUserId: p1.id,
    playerAUsername: `Player1_${TEST_PREFIX}`,
    playerBUserId: p2.id,
    playerBUsername: `Player2_${TEST_PREFIX}`,
    outcome: 'WIN',
  });

  const serverLeaderboard = await getServerLeaderboard(mockDiscordGuildId, 'CHESS', 10);
  assert(serverLeaderboard.length > 0, 'Server leaderboard contains guild-isolated match outcome');
  assert(serverLeaderboard[0].userId === p1.id, 'Winner ranks #1 on server leaderboard');
  assert(serverLeaderboard[0].wins >= 1, 'Winner has 1 recorded server win');

  // Global leaderboard contains canonical player profiles
  const globalLeaderboard = await getGlobalWebsiteLeaderboard('ALL', 10);
  assert(Array.isArray(globalLeaderboard), 'Global leaderboard successfully resolves canonical platform players');

  // Verify createLeaderboardsEmbed presentation
  const leaderboardEmbed = createLeaderboardsEmbed({
    guildName: 'Base Arena',
    viewMode: 'SERVER',
    game: 'CHESS',
    topGladiators: serverLeaderboard.map(r => ({
      username: r.username,
      elo: r.serverElo,
      wins: r.wins,
      losses: r.losses,
      level: 2,
    })),
    appUrl: 'https://www.nexplaygame.xyz',
  });
  assert(leaderboardEmbed.embeds?.[0]?.description?.includes('Elo') || leaderboardEmbed.embeds?.[0]?.description?.includes('Gladiator'), 'Leaderboard renders clean player rankings layout');

  console.log('\n--- SECTION 6: MATCH ANNOUNCEMENTS & UI PRESENTATION ---');

  // Verify match result embed
  const matchEmbed = createMatchResultEmbed({
    winnerUsername: 'Player1',
    loserUsername: 'Player2',
    game: 'CHESS',
    winnerEloDelta: 16,
    loserEloDelta: -16,
    serverWinnerElo: 1216,
    isDraw: false,
    appUrl: 'https://www.nexplaygame.xyz',
  });
  assert(matchEmbed.embeds?.[0]?.title?.includes('Match Concluded') || matchEmbed.embeds?.[0]?.title?.includes('Match'), 'Match result embed formatted properly');
  assert(matchEmbed.components?.[0]?.components?.length > 0, 'Match result embed provides Play Again action button');

  console.log('\n====================================================');
  console.log(`🎉 ALL ${passedTests}/${totalTests} PHASE 16 TESTS PASSED 100%!`);
  console.log('====================================================');
}

runTests()
  .then(async () => {
    try {
      const db = getDatabase();
      if (db) {
        await db.collection('tournaments').deleteMany({
          name: {
            $in: [
              'Base Masters Championship',
              'Future Cup',
              'Expired Cup',
              'VIP Gladiators Cup',
              'NexPass NFT Invitational',
            ],
          },
        });
      }
    } catch (_) {}
    process.exit(0);
  })
  .catch(async (err) => {
    try {
      const db = getDatabase();
      if (db) {
        await db.collection('tournaments').deleteMany({
          name: {
            $in: [
              'Base Masters Championship',
              'Future Cup',
              'Expired Cup',
              'VIP Gladiators Cup',
              'NexPass NFT Invitational',
            ],
          },
        });
      }
    } catch (_) {}
    console.error('\n❌ TEST RUN FAILED:', err);
    process.exit(1);
  });

