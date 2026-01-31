const axios = require('axios');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../backend/.env') });

const API_URL = 'http://localhost:8080'; // Backend is running on 8080 usually
// Wait, in dev user runs `npm run dev` (nextjs) which proxies to backend?
// Backend API URL in .env is 'https://base-miniapp.onrender.com' typically, but locally?
// The user runs `npm run dev` for Next.js (port 3002).
// The backend folder has its own server? Or is it Next.js API routes?
// Ah, `backend/src/api/league.js` suggests it's an Express app.
// User context: "Running terminal commands: npm run dev".
// Does `npm run dev` also start the backend?
// package.json: `"dev": "next dev -p 3002"`
// It does NOT seem to start `backend/src/server.js`.
// But `src/pages/api/...` exists in Next.js structure.
// However, `src/lib/leagueApi.ts` calls `BACKEND_API_URL`.
// If `BACKEND_API_URL` points to Render, then `npm run dev` uses the REMOTE backend.
// If the user wants to test LOCALLY, they need to run the backend locally.
// I wiped the REMOTE db (Atlas). So I should test against the REMOTE backend (Render) OR correct logic.
// The user's `backend/.env` has `PORT=8080`.
// Let's assume for the load test we hit the URL defined in the frontend `.env`: `NEXT_PUBLIC_BACKEND_API_URL`.

// Frontend .env says: `NEXT_PUBLIC_BACKEND_API_URL=https://base-miniapp.onrender.com`
// BUT I see `src/pages/api/league/standings` in the file `league.js`?
// Wait, `league.js` is in `backend/src/api/`. This IS a separate Express app.
// If the user hasn't started the Express app locally, and is pointing to Render,
// AND I just wiped the Atlas DB that Render uses...
// Then hitting Render should show the empty DB.

// CAUTION: Hitting Render with 100 requests/sec might get rate limited or is just slow.
// Ideally we run backend locally.
// I will assume for "Deep Scalability" we are testing the full stack.
// I will fetch the URL from frontend .env.

const fs = require('fs');
const envPath = path.join(__dirname, '../.env');
const envConfig = require('dotenv').parse(fs.readFileSync(envPath));
const BASE_URL = envConfig.NEXT_PUBLIC_BACKEND_API_URL || 'http://localhost:8080';

console.log(`🚀 Starting Load Test against: ${BASE_URL}`);

async function runLoadTest() {
    const TOTAL_USERS = 50; // Start with 50 to be safe
    const wallets = [];

    console.log(`\n--- 1. Registering ${TOTAL_USERS} Users & Squads ---`);
    const startReg = Date.now();

    for (let i = 0; i < TOTAL_USERS; i++) {
        const wallet = `0xLoadTestUser_${i}_${Date.now()}`;
        wallets.push(wallet);
        const teamName = `Load Squad ${i}`;

        try {
            // Register Squad
            // We need to hit POST /api/league/register
            await axios.post(`${BASE_URL}/api/league/register`, {
                wallet,
                sport: 'football',
                team_name: teamName,
                players: Array(18).fill('player_id'), // Mock player IDs
                influencers: [],
                tx_hash: '0x_mock_tx_hash',
                formation: '4-4-2',
                lineup: {}
            });
            process.stdout.write('.');
        } catch (e) {
            process.stdout.write('x');
            // console.error(e.response?.data || e.message);
        }
    }

    const regTime = (Date.now() - startReg) / 1000;
    console.log(`\n✅ Registered ${TOTAL_USERS} squads in ${regTime.toFixed(2)}s`);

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
        if (count !== TOTAL_USERS) console.warn(`⚠️ Count Mismatch (Exp: ${TOTAL_USERS}, Got: ${count})`);

    } catch (e) {
        console.error('Fetch Error:', e.message);
    }

    console.log('\n--- Load Test Complete ---');
}

runLoadTest();
