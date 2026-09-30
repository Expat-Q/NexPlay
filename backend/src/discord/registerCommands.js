const path = require('path');
// Load environment variables from backend/.env and .env.local
require('dotenv').config({ path: path.resolve(__dirname, '../../.env') });
require('dotenv').config({ path: path.resolve(__dirname, '../../../.env.local') });

const { SLASH_COMMANDS } = require('./bot');

const DISCORD_BOT_TOKEN = process.env.DISCORD_BOT_TOKEN;
const DISCORD_CLIENT_ID = process.env.DISCORD_CLIENT_ID || '1551541622599196753';

async function registerCommands() {
  if (!DISCORD_BOT_TOKEN || !DISCORD_CLIENT_ID) {
    console.error('[ERROR] DISCORD_BOT_TOKEN and DISCORD_CLIENT_ID must be configured in backend/.env');
    process.exit(1);
  }

  console.log(`[Discord] Registering ${SLASH_COMMANDS.length} global slash commands for Discord App ${DISCORD_CLIENT_ID}...`);

  try {
    const response = await fetch(`https://discord.com/api/v10/applications/${DISCORD_CLIENT_ID}/commands`, {
      method: 'PUT',
      headers: {
        'Authorization': `Bot ${DISCORD_BOT_TOKEN}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(SLASH_COMMANDS),
    });

    const data = await response.json();

    if (!response.ok) {
      console.error('[ERROR] Discord API Error:', data);
      process.exit(1);
    }

    console.log(`[Discord] Successfully registered ${data.length} global slash commands:`);
    data.forEach((cmd) => {
      console.log(`   - /${cmd.name}: ${cmd.description}`);
    });
  } catch (err) {
    console.error('[ERROR] Failed to register Discord slash commands:', err);
    process.exit(1);
  }
}

registerCommands();
