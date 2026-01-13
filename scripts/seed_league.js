const BASE_URL = 'http://127.0.0.1:3002';

async function run() {
    console.log('--- SEEDING & SIMULATING LEAGUE ---');

    try {
        console.log(`Calling ${BASE_URL}/api/league/admin/seed?play=true...`);
        const res = await fetch(`${BASE_URL}/api/league/admin/seed?play=true`, { method: 'POST' }); // Using POST as handler might expect it, or GET based on file?
        // Handler in seed.ts checks req.method? It doesn't explicitly check method at top, but usually API routes allow GET/POST.
        // Let's assume GET or POST. The file logic doesn't guard method, so either works. 
        // I'll use GET as it takes query params easily, but wait, usually mutation is POST.

        const data = await res.json();
        console.log('Result:', res.status, data);

    } catch (err) {
        console.error('Script Error:', err.message);
    }

    console.log('\n--- DONE ---');
}

run();
