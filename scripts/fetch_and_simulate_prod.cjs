
const fetch = require('node-fetch');

// Config
const BASE_URL = 'https://base-miniapp.onrender.com';
const FIXTURES_URL = `${BASE_URL}/api/league/fixtures`;
const SUBMIT_SCORE_URL = `${BASE_URL}/api/league/submit-score`;

async function run() {
    try {
        console.log(`Fetching fixtures from ${FIXTURES_URL}...`);
        const res = await fetch(FIXTURES_URL);
        if (!res.ok) throw new Error(`Failed to fetch fixtures: ${res.statusText}`);

        const data = await res.json();
        const fixtures = data.fixtures || [];
        console.log(`Found ${fixtures.length} total fixtures.`);

        // Filter pending
        const pending = fixtures.filter(f => f.status === 'pending');
        console.log(`Found ${pending.length} pending fixtures.`);

        if (pending.length === 0) {
            console.log("No pending fixtures to simulate.");
            return;
        }

        // Limit to 4 matches (Matchday 1 rough equivalent)
        const toSimulate = pending.slice(0, 4);

        for (const match of toSimulate) {
            console.log(`Simulating Match: ${match.home_team_name} vs ${match.away_team_name}`);

            // Random scores
            const homeScore = Math.floor(Math.random() * 2000) + 1000;
            const awayScore = Math.floor(Math.random() * 2000) + 1000;

            // 1. Submit Home Score
            const payloadHome = {
                matchId: match._id || match.id,
                score: homeScore,
                wallet: match.home_owner
            };

            const resHome = await fetch(SUBMIT_SCORE_URL, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payloadHome)
            });
            console.log(`Submitted Home Score (${homeScore})`);

            // 2. Submit Away Score
            const payloadAway = {
                matchId: match._id || match.id,
                score: awayScore,
                wallet: match.away_owner
            };

            const resAway = await fetch(SUBMIT_SCORE_URL, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payloadAway)
            });
            const jsonAway = await resAway.json();
            console.log(`Submitted Away Score (${awayScore}) -> Match Status Code: ${resAway.status}`);
        }

    } catch (e) {
        console.error("Error:", e);
    }
}

run();
