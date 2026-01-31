const axios = require('axios');
const path = require('path');
const fs = require('fs');

// Load environment variables manually or via dotenv
const envPath = path.join(__dirname, '../.env');
let BASE_URL = 'http://localhost:8080';

if (fs.existsSync(envPath)) {
    const envConfig = require('dotenv').config({ path: envPath }).parsed;
    if (envConfig && envConfig.NEXT_PUBLIC_BACKEND_API_URL) {
        BASE_URL = envConfig.NEXT_PUBLIC_BACKEND_API_URL;
    }
}

console.log(`🚀 Starting Load Test against: ${BASE_URL}`);

async function runLoadTest() {
    const TOTAL_USERS = 50;
    const wallets = [];

    console.log(`\n--- 1. Registering ${TOTAL_USERS} Users & Squads ---`);
    const startReg = Date.now();
    let successCount = 0;

    for (let i = 0; i < TOTAL_USERS; i++) {
        const wallet = `0xLoadTestUser_${i}_${Date.now()}`;
        wallets.push(wallet);
        const teamName = `Load Squad ${i}`;

        try {
            await axios.post(`${BASE_URL}/api/league/register`, {
                wallet,
                sport: 'football',
                team_name: teamName,
                players: Array(18).fill('player_id'),
                influencers: [],
                tx_hash: '0x_mock_tx_hash',
                formation: '4-4-2',
                lineup: {}
            });
            process.stdout.write('.');
            successCount++;
        } catch (e) {
            process.stdout.write('x');
        }
    }

    const regTime = (Date.now() - startReg) / 1000;
    console.log(`\n✅ Registered ${successCount}/${TOTAL_USERS} squads in ${regTime.toFixed(2)}s`);

    if (successCount < 10) {
        console.error("❌ Too many failures. Aborting.");
        return;
    }

    console.log(`\n--- 2. Generating Fixtures ---`);
    try {
        const res = await axios.post(`${BASE_URL}/api/league/admin/generate-fixtures`);
        console.log('✅ Fixtures:', res.data);
    } catch (e) {
        console.error('Fixture Error:', e.response?.data || e.message);
    }

    console.log(`\n--- 3. Fetching Standings (Measure Latency) ---`);
    const startFetch = Date.now();
    try {
        const res = await axios.get(`${BASE_URL}/api/league/standings`);
        const duration = Date.now() - startFetch;
        const count = res.data.standings ? res.data.standings.length : 0;

        console.log(`📊 Standings Fetch: ${duration}ms`);
        console.log(`📦 Rows Returned: ${count}`);

        if (duration > 1000) console.warn("⚠️ Slow Response (>1s)");
        else console.log("⚡ Performance: Excellent (<1s)");

    } catch (e) {
        console.error('Fetch Error:', e.message);
    }

    console.log('\n--- Load Test Complete ---');
}

runLoadTest();
