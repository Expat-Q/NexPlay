const BASE_URL = 'https://base-miniapp.onrender.com';

async function run() {
    console.log('--- SEEDING & SIMULATING LEAGUE ON RENDER ---');

    try {
        console.log(`Calling ${BASE_URL}/api/league/simulation?play=true...`);
        // Switched from admin/seed to simulation to avoid potential routing issues
        const res = await fetch(`${BASE_URL}/api/league/simulation?play=true`, {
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
