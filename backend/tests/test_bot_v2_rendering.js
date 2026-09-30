/**
 * test_bot_v2_rendering.js
 * Comprehensive unit test suite for NexPlay Bot V2 Design System & Rendering Layer (Discord + Telegram).
 */
const assert = require('assert');

const {
  BrandColors,
  SemanticColors,
  SemanticIntents,
  DiscordButtonStyles,
  Icons,
  NavigationLabels,
  Limits,
} = require('../src/bot/application/designSystem');

const {
  HomeViewModel,
  GameViewModel,
  DuelViewModel,
  TournamentViewModel,
  ProfileViewModel,
  LeaderboardViewModel,
  DailyViewModel,
  WalletViewModel,
} = require('../src/bot/application/viewModels');

const discord = require('../src/bot/adapters/discord');
const telegram = require('../src/bot/adapters/telegram');

async function runRenderingTests() {
  console.log('🎨 Starting Bot V2 Design System & Rendering Unit Tests...\n');
  let passed = 0;
  let failed = 0;

  function test(name, fn) {
    try {
      fn();
      console.log(`  ✅ [PASS] ${name}`);
      passed++;
    } catch (err) {
      console.error(`  ❌ [FAIL] ${name}: ${err.message}`);
      if (err.stack) console.error(err.stack);
      failed++;
    }
  }

  // ==========================================
  // 1. Design Tokens & Semantic Mappings
  // ==========================================
  console.log('--- 1. Design Tokens & Palette Verification ---');

  test('Brand and semantic color tokens are valid hexadecimal integers', () => {
    assert.strictEqual(BrandColors.CYAN, 0x00E5FF);
    assert.strictEqual(BrandColors.GOLD, 0xFACC15);
    assert.strictEqual(BrandColors.CRIMSON, 0xEF4444);
    assert.strictEqual(BrandColors.DARK, 0x2B2D31);
    assert.strictEqual(SemanticColors.PRIMARY, 0x00E5FF);
    assert.strictEqual(SemanticColors.SUCCESS, 0x00FF88);
    assert.strictEqual(SemanticColors.WARNING, 0xFACC15);
    assert.strictEqual(SemanticColors.DANGER, 0xEF4444);
  });

  test('Icons and Navigation Labels define required platform constants', () => {
    assert(typeof Icons.CHESS === 'string');
    assert(typeof Icons.BACK === 'string');
    assert(typeof Icons.HOME === 'string');
    assert(typeof Icons.REFRESH === 'string');
    assert.strictEqual(NavigationLabels.BACK, 'Back');
    assert.strictEqual(NavigationLabels.HOME, 'Arcade Hub');
  });

  // ==========================================
  // 2. Discord Embed Builder
  // ==========================================
  console.log('\n--- 2. Discord Embed Builder ---');

  test('createEmbed produces valid Discord embed structure', () => {
    const embed = discord.createEmbed({
      title: 'NexPlay Hub',
      description: 'Welcome to Base gaming',
      color: SemanticColors.PRIMARY,
      fields: [{ name: 'Field 1', value: 'Val 1', inline: true }],
      footerText: 'NexPlay Footer',
    });

    assert.strictEqual(embed.title, 'NexPlay Hub');
    assert.strictEqual(embed.description, 'Welcome to Base gaming');
    assert.strictEqual(embed.color, 0x00E5FF);
    assert.strictEqual(embed.fields.length, 1);
    assert.strictEqual(embed.footer.text, 'NexPlay Footer');
  });

  test('Semantic embed factories apply correct colors', () => {
    const success = discord.createSuccessEmbed('Victory', 'You won 50 XP');
    assert(success.title.includes('Victory'));
    assert.strictEqual(success.color, SemanticColors.SUCCESS);

    const warn = discord.createWarningEmbed('Caution', 'Low balance');
    assert(warn.title.includes('Caution'));
    assert.strictEqual(warn.color, SemanticColors.WARNING);

    const error = discord.createErrorEmbed('Failed', 'Match timed out');
    assert(error.title.includes('Failed'));
    assert.strictEqual(error.color, SemanticColors.DANGER);

    const info = discord.createInfoEmbed('Notice', 'Maintenance scheduled');
    assert(info.title.includes('Notice'));
    assert.strictEqual(info.color, SemanticColors.INFO);
  });

  test('DiscordEmbedBuilder enforces field and length limits defensively', () => {
    const longTitle = 'A'.repeat(500);
    const builder = new discord.DiscordEmbedBuilder({ title: longTitle });
    assert(builder.title.length <= Limits.DISCORD.EMBED_TITLE_MAX);
    assert(builder.title.endsWith('...'));

    // Max 25 fields
    for (let i = 0; i < 30; i++) {
      builder.addField(`Field ${i}`, `Value ${i}`);
    }
    const json = builder.toJSON();
    assert.strictEqual(json.fields.length, Limits.DISCORD.EMBED_FIELDS_MAX);
  });

  test('formatMonospaceTable generates clean aligned markdown table', () => {
    const headers = ['Player', 'Rating', 'Rank'];
    const rows = [
      ['Alice', '1500', '1'],
      ['Bob', '1420', '2'],
    ];
    const table = discord.formatMonospaceTable(headers, rows);
    assert(table.startsWith('```\n'));
    assert(table.endsWith('\n```'));
    assert(table.includes('Player'));
    assert(table.includes('Alice'));
  });

  // ==========================================
  // 3. Discord Action Rows, Buttons & Selects
  // ==========================================
  console.log('\n--- 3. Discord Buttons, Action Rows & Selects ---');

  test('createButton maps semantic intents to Discord button styles', () => {
    const primary = discord.createButton({ label: 'Play', intent: 'primary', customId: 'btn:play' });
    assert.strictEqual(primary.type, 2);
    assert.strictEqual(primary.style, DiscordButtonStyles.PRIMARY); // 1

    const secondary = discord.createButton({ label: 'Stats', intent: 'secondary', customId: 'btn:stats' });
    assert.strictEqual(secondary.style, DiscordButtonStyles.SECONDARY); // 2

    const success = discord.createButton({ label: 'Accept', intent: 'success', customId: 'btn:accept' });
    assert.strictEqual(success.style, DiscordButtonStyles.SUCCESS); // 3

    const danger = discord.createButton({ label: 'Decline', intent: 'danger', customId: 'btn:decline' });
    assert.strictEqual(danger.style, DiscordButtonStyles.DANGER); // 4

    const link = discord.createButton({ label: 'Profile', url: 'https://example.com' });
    assert.strictEqual(link.style, DiscordButtonStyles.LINK); // 5
    assert.strictEqual(link.url, 'https://example.com');
  });

  test('createSelectMenu produces valid String Select component', () => {
    const menu = discord.createSelectMenu({
      customId: 'select:game',
      placeholder: 'Choose a game',
      options: [
        { label: 'Chess', value: 'chess', description: '8x8 board' },
        { label: 'Checkers', value: 'checkers' },
      ],
    });

    assert.strictEqual(menu.type, 3);
    assert.strictEqual(menu.custom_id, 'select:game');
    assert.strictEqual(menu.placeholder, 'Choose a game');
    assert.strictEqual(menu.options.length, 2);
    assert.strictEqual(menu.options[0].label, 'Chess');
  });

  test('chunkButtonsIntoRows splits buttons into valid rows (max 5 per row, max 5 rows)', () => {
    const buttons = [];
    for (let i = 0; i < 12; i++) {
      buttons.push(discord.createButton({ label: `Btn ${i}`, customId: `btn:${i}` }));
    }

    const rows = discord.chunkButtonsIntoRows(buttons, 5);
    assert.strictEqual(rows.length, 3); // 5 + 5 + 2 = 3 rows
    assert.strictEqual(rows[0].components.length, 5);
    assert.strictEqual(rows[1].components.length, 5);
    assert.strictEqual(rows[2].components.length, 2);
  });

  // ==========================================
  // 4. Discord Navigation & States
  // ==========================================
  console.log('\n--- 4. Discord Navigation & Standard States ---');

  test('DiscordNavigation.createNavigationRow generates back, home, refresh, cancel buttons', () => {
    const navRow = discord.DiscordNavigation.createNavigationRow({
      back: 'nav:back',
      home: 'nav:home',
      refresh: 'nav:refresh',
      cancel: 'nav:cancel',
    });

    assert.strictEqual(navRow.type, 1);
    assert.strictEqual(navRow.components.length, 4);
    assert.strictEqual(navRow.components[0].custom_id, 'nav:back');
    assert.strictEqual(navRow.components[3].style, DiscordButtonStyles.DANGER); // Cancel is red
  });

  test('DiscordNavigation.createPaginationRow generates pagination row with disable guards', () => {
    const firstPage = discord.DiscordNavigation.createPaginationRow({ page: 1, totalPages: 5 });
    assert.strictEqual(firstPage.components[0].disabled, true); // Prev disabled
    assert.strictEqual(firstPage.components[2].disabled, false); // Next enabled

    const lastPage = discord.DiscordNavigation.createPaginationRow({ page: 5, totalPages: 5 });
    assert.strictEqual(lastPage.components[0].disabled, false); // Prev enabled
    assert.strictEqual(lastPage.components[2].disabled, true); // Next disabled
  });

  test('DiscordStateRenderer renders loading, empty, and error states safely', () => {
    const loading = discord.DiscordStateRenderer.renderLoadingState({ message: 'Fetching bracket...' });
    assert(loading.embeds[0].description.includes('Fetching bracket...'));

    const empty = discord.DiscordStateRenderer.renderEmptyState({ title: 'No Tournaments' });
    assert(empty.embeds[0].title.includes('No Tournaments'));

    const error = discord.DiscordStateRenderer.renderErrorState({ userMessage: 'Self-challenge rejected' });
    assert(error.embeds[0].description.includes('Self-challenge rejected'));
    assert.strictEqual(error.flags, 64); // Ephemeral error
  });

  // ==========================================
  // 5. Discord Feature Renderer with ViewModels
  // ==========================================
  console.log('\n--- 5. Discord Feature Renderer (ViewModels) ---');

  test('renderHome transforms HomeViewModel into Discord embed and components', () => {
    const vm = new HomeViewModel({
      username: 'GamerOne',
      level: 4,
      xp: 250,
      featuredGames: [{ id: 'chess', title: 'Speed Chess', activePlayers: 10 }],
    });
    const rendered = discord.DiscordFeatureRenderer.renderHome(vm);
    assert(rendered.embeds[0].description.includes('GamerOne'));
    assert.strictEqual(rendered.components.length, 2);
  });

  test('renderDuel transforms DuelViewModel into challenge action buttons', () => {
    const vm = new DuelViewModel({
      duelId: 'd-101',
      challengerUsername: 'Alice',
      opponentUsername: 'Bob',
      game: 'CHESS',
      status: 'PENDING',
    });
    const rendered = discord.DiscordFeatureRenderer.renderDuel(vm);
    assert(rendered.embeds[0].title.includes('Challenge') || rendered.embeds[0].title.includes('CHESS'));
    assert.strictEqual(rendered.components[0].components.length, 2);
    assert.strictEqual(rendered.components[0].components[0].custom_id, 'act:duel:accept:d-101');
  });

  test('renderTournament transforms TournamentViewModel into bracket cards', () => {
    const vm = new TournamentViewModel({
      tournamentId: 't-99',
      title: 'Weekly Arena',
      game: 'CHECKERS',
      maxPlayers: 8,
      status: 'REGISTRATION_OPEN',
    });
    const rendered = discord.DiscordFeatureRenderer.renderTournament(vm);
    assert(rendered.embeds[0].title.includes('Weekly Arena') || rendered.embeds[0].description.includes('Weekly Arena'));
    assert(rendered.components[0].components.some((b) => b.custom_id.includes('act:tourn:join')));
  });

  test('renderProfile and renderWallet format data tables and wallet pills', () => {
    const pvm = new ProfileViewModel({
      userId: 'u1',
      username: 'ShadowKnight',
      level: 8,
      walletAddress: '0x1234567890123456789012345678901234567890',
      stats: { totalGames: 40, wins: 30, winRate: 75 },
    });
    const profileRender = discord.DiscordFeatureRenderer.renderProfile(pvm);
    assert(profileRender.embeds[0].title.includes('ShadowKnight') || profileRender.embeds[0].description.includes('ShadowKnight'));

    const wvm = new WalletViewModel({
      userId: 'u1',
      username: 'VaultUser',
      walletAddress: '0xabcdefabcdefabcdefabcdefabcdefabcdefabcd',
      balances: { usdc: '50.00', eth: '0.125', xp: 1200 },
    });
    const walletRender = discord.DiscordFeatureRenderer.renderWallet(wvm);
    assert(walletRender.embeds[0].description.includes('50.00'));
    assert.strictEqual(walletRender.flags, 64);
  });

  // ==========================================
  // 6. Telegram MarkdownV2 & Escaping
  // ==========================================
  console.log('\n--- 6. Telegram MarkdownV2 Escaping ---');

  test('TelegramMarkdown.escape handles all 18 MarkdownV2 special characters', () => {
    const raw = '_ * [ ] ( ) ~ ` > # + - = | { } . ! \\';
    const escaped = telegram.escape(raw);
    const expected = '\\_ \\* \\[ \\] \\( \\) \\~ \\` \\> \\# \\+ \\- \\= \\| \\{ \\} \\. \\! \\\\';
    assert.strictEqual(escaped, expected);
  });

  test('Telegram formatting helpers (bold, italic, code, pre, link) wrap properly', () => {
    assert.strictEqual(telegram.bold('Hello World!'), '*Hello World\\!*');
    assert.strictEqual(telegram.italic('Italic.Text'), '_Italic\\.Text_');
    assert.strictEqual(telegram.code('0x1234_abcd'), '`0x1234_abcd`');
    assert.strictEqual(telegram.pre('const x = 1;', 'javascript'), '```javascript\nconst x = 1;\n```');
    assert.strictEqual(telegram.link('NexPlay', 'https://nexplaygame.xyz'), '[NexPlay](https://nexplaygame.xyz)');
  });

  // ==========================================
  // 7. Telegram Keyboard Builder & Limits
  // ==========================================
  console.log('\n--- 7. Telegram Keyboard Builder & Limits ---');

  test('createCallbackButton, createUrlButton, createWebAppButton produce valid Telegram markup', () => {
    const cb = telegram.createCallbackButton('Profile', 'nx:profile:view');
    assert.strictEqual(cb.text, 'Profile');
    assert.strictEqual(cb.callback_data, 'nx:profile:view');

    const urlBtn = telegram.createUrlButton('Website', 'https://example.com');
    assert.strictEqual(urlBtn.url, 'https://example.com');

    const webAppBtn = telegram.createWebAppButton('Launch', 'https://example.com/app');
    assert.strictEqual(webAppBtn.web_app.url, 'https://example.com/app');
  });

  test('Telegram callback_data truncation defensively respects 64-byte limit', () => {
    const hugeCallback = 'nx:tournament:action:param:' + 'x'.repeat(100);
    const btn = telegram.createCallbackButton('Action', hugeCallback);
    const byteLen = Buffer.from(btn.callback_data, 'utf8').length;
    assert(byteLen <= Limits.TELEGRAM.CALLBACK_DATA_BYTES_MAX);
  });

  test('chunkButtons creates grid keyboard layout', () => {
    const buttons = [
      telegram.createCallbackButton('B1', '1'),
      telegram.createCallbackButton('B2', '2'),
      telegram.createCallbackButton('B3', '3'),
      telegram.createCallbackButton('B4', '4'),
    ];
    const grid = telegram.chunkButtons(buttons, 2);
    assert.strictEqual(grid.length, 2);
    assert.strictEqual(grid[0].length, 2);
    assert.strictEqual(grid[1].length, 2);
  });

  // ==========================================
  // 8. Telegram Navigation & States
  // ==========================================
  console.log('\n--- 8. Telegram Navigation & Standard States ---');

  test('TelegramNavigation.createNavigationRow generates back, home, refresh buttons', () => {
    const row = telegram.TelegramNavigation.createNavigationRow({
      back: 'nx:back',
      home: 'nx:home',
      refresh: 'nx:refresh',
    });
    assert.strictEqual(row.length, 3);
    assert.strictEqual(row[0].callback_data, 'nx:back');
  });

  test('TelegramStateRenderer renders loading, empty, and unauthorized states', () => {
    const loading = telegram.TelegramStateRenderer.renderLoadingState({ message: 'Connecting...' });
    assert(loading.text.includes('Processing Request'));
    assert.strictEqual(loading.parse_mode, 'MarkdownV2');

    const unauth = telegram.TelegramStateRenderer.renderUnauthorizedState({ username: 'PlayerX' });
    assert(unauth.text.includes('Account Link Required'));
    assert(unauth.reply_markup.inline_keyboard.length > 0);
  });

  // ==========================================
  // 9. Telegram Feature Renderer with ViewModels
  // ==========================================
  console.log('\n--- 9. Telegram Feature Renderer (ViewModels) ---');

  test('renderHome transforms HomeViewModel into Telegram message and keyboard', () => {
    const vm = new HomeViewModel({ username: 'TGHero', level: 3, xp: 150 });
    const rendered = telegram.TelegramFeatureRenderer.renderHome(vm);
    assert(rendered.text.includes('TGHero'));
    assert.strictEqual(rendered.parse_mode, 'MarkdownV2');
    assert(rendered.reply_markup.inline_keyboard[0][0].web_app !== undefined);
  });

  test('renderDuel transforms DuelViewModel into Telegram duel message', () => {
    const vm = new DuelViewModel({
      duelId: 'tg-duel-1',
      challengerUsername: 'Alice',
      opponentUsername: 'Bob',
      game: 'CHESS',
      status: 'PENDING',
    });
    const rendered = telegram.TelegramFeatureRenderer.renderDuel(vm);
    assert(rendered.text.includes('1v1 Challenge Issued'));
    assert.strictEqual(rendered.reply_markup.inline_keyboard[0].length, 2);
    assert.strictEqual(rendered.reply_markup.inline_keyboard[0][0].callback_data, 'nx:duel:acc:tg-duel-1');
  });

  test('renderDaily and renderWallet transform ViewModels into Telegram cards', () => {
    const dvm = new DailyViewModel({
      userId: 'u1',
      username: 'DailyPlayer',
      success: true,
      currentStreak: 4,
      rewardXp: 50,
    });
    const dailyRender = telegram.TelegramFeatureRenderer.renderDaily(dvm);
    assert(dailyRender.text.includes('Daily Check\\-In Claimed\\!'));

    const wvm = new WalletViewModel({
      userId: 'u1',
      username: 'TGUser',
      walletAddress: '0x1111222233334444555566667777888899990000',
      balances: { usdc: '100.00', eth: '0.50' },
    });
    const walletRender = telegram.TelegramFeatureRenderer.renderWallet(wvm);
    assert(walletRender.text.includes('100.00'));
  });

  console.log(`\n==========================================`);
  console.log(`Phase 2 Rendering Tests Summary: ${passed} passed, ${failed} failed`);
  console.log(`==========================================\n`);

  if (failed > 0) {
    process.exit(1);
  } else {
    process.exit(0);
  }
}

runRenderingTests().catch((err) => {
  console.error('Fatal rendering test error:', err);
  process.exit(1);
});
