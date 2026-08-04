
const fetch = require('node-fetch');

// Config
const BASE_URL = 'https://base-miniapp.onrender.com';
const FIXTURES_URL = `${BASE_URL}/api/league/fixtures`;

async function run() {
    try {
        console.log(`Fetching fixtures from ${FIXTURES_URL}...`);
        const res = await fetch(FIXTURES_URL);
        if (!res.ok) throw new Error(`Failed to fetch fixtures: ${res.statusText}`);

        const data = await res.json();
        const fixtures = data.fixtures || [];
        console.log(`Found ${fixtures.length} total fixtures.`);

        // Find a completed fixture
        const completed = fixtures.find(f => f.status === 'completed' || f.home_score > 0);

        if (completed) {
            console.log("\nCOMPLETED FIXTURE DETAILS:");
            console.log(JSON.stringify(completed, null, 2));
        } else {
            console.log("\nNo completed fixtures found.");
        }

        // Also pending fixture
        const pending = fixtures.find(f => f.status === 'pending');
        if (pending) {
            console.log("\nPENDING FIXTURE DETAILS:");
            console.log(JSON.stringify(pending, null, 2));
        }

    } catch (e) {
        console.error("Error:", e);
    }
}

run();
