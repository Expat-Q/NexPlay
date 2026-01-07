const BASE_URL = 'http://127.0.0.1:8080';

const DUMMY_PLAYERS = Array.from({ length: 18 }, (_, i) => ({
    username: `player_${i}`,
    custodyAddress: `0x_p_${i}`,
    fid: i + 1000
}));

const LINEUP = {};
for (let i = 0; i < 11; i++) {
    LINEUP[`pos_${i}`] = DUMMY_PLAYERS[i];
}

async function run() {
    console.log('--- SEEDING LEAGUE ---');

    try {
        // 1. Start Season
        console.log('1. Starting Season...');
        let seasonRes = await fetch(`${BASE_URL}/api/league/admin/start-season`, { method: 'POST' });
        let seasonData = await seasonRes.json();
        console.log('Start Season Result:', seasonRes.status, seasonData);

        // 2. Register 10 Squads
        console.log('\n2. Registering 10 Squads...');
        for (let i = 1; i <= 10; i++) {
            const wallet = `0x_user_${i}`;
            const payload = {
                wallet: wallet,
                sport: 'Football',
                team_name: `Team ${i} FC`,
                players: DUMMY_PLAYERS,
                influencers: [],
                formation: '4-4-2',
                lineup: LINEUP,
                tx_hash: `0x_tx_${Date.now()}_${i}`
            };

            const res = await fetch(`${BASE_URL}/api/league/register`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });
            const data = await res.json();
            console.log(`Squad ${i} (${wallet}): ${res.status} -`, data.team_id ? 'Success' : JSON.stringify(data));
            // await new Promise(r => setTimeout(r, 50));
        }

        // 3. Generate Fixtures
        console.log('\n3. Generating Fixtures...');
        const fixRes = await fetch(`${BASE_URL}/api/league/admin/generate-fixtures`, { method: 'POST' });
        const fixData = await fixRes.json();
        console.log('Generate Fixtures Result:', fixRes.status, fixData);

    } catch (err) {
        console.error('Script Error:', err.message);
    }

    console.log('\n--- DONE ---');
}

run();
