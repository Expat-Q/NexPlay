const BASE_URL = 'http://localhost:3000';

async function check() {
    console.log(`Checking API at ${BASE_URL}...`);
    try {
        // 1. Standings
        console.log('\n--- STANDINGS ---');
        const sRes = await fetch(`${BASE_URL}/api/league/standings`);
        if (sRes.ok) {
            const data = await sRes.json();
            const standings = data.standings || data;
            console.log(`Count: ${standings.length}`);
            if (standings.length > 0) console.log('Sample:', standings[0]);
        } else {
            console.log(`Error: ${sRes.status} ${sRes.statusText}`);
        }

        // 2. Fixtures
        console.log('\n--- FIXTURES ---');
        const fRes = await fetch(`${BASE_URL}/api/league/fixtures`); // Global fetch
        if (fRes.ok) {
            const data = await fRes.json();
            const fixtures = data.fixtures || data;
            console.log(`Count: ${fixtures.length}`);
            if (fixtures.length > 0) console.log('Sample:', fixtures[0]);
        } else {
            console.log(`Error: ${fRes.status} ${fRes.statusText}`);
        }

    } catch (e) {
        console.error("Fetch failed:", e.message);
    }
}

check();
