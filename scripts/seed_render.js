const BASE_URL = 'https://base-miniapp.onrender.com';

async function run() {
    console.log('--- SEEDING & SIMULATING LEAGUE ON RENDER ---');

    try {
        console.log(`Calling ${BASE_URL}/api/league/admin/seed?play=true...`);
        // Switching to GET as some Next.js API routes behave differently or deployment might block POST without auth?
        // Actually, 404 usually means file not found.
        const res = await fetch(`${BASE_URL}/api/league/admin/seed?play=true`, {
            method: 'GET',
            headers: { 'Content-Type': 'application/json' }
        });

        if (!res.ok) {
            console.error(`Error: ${res.status} ${res.statusText}`);
            const text = await res.text();
            console.error(text);
            return;
        }

        const data = await res.json();
        console.log('Success:', data);

    } catch (err) {
        console.error('Script Error:', err.message);
    }

    console.log('\n--- DONE ---');
}

run();
