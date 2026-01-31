const fetch = require('node-fetch'); // Ensure node-fetch is available or use native fetch in Node 18+

const URL = 'http://localhost:3000/api/battles'; // Target endpoint
const CONCURRENT_USERS = 500;
const TOTAL_REQUESTS = 1000;

async function runLoadTest() {
    console.log(`🚀 Starting Load Test: ${CONCURRENT_USERS} concurrent users, ${TOTAL_REQUESTS} total requests`);

    const startTime = Date.now();
    let successCount = 0;
    let failCount = 0;

    const requests = Array.from({ length: CONCURRENT_USERS }).map(async (_, i) => {
        try {
            const start = Date.now();
            const res = await fetch(URL);
            const duration = Date.now() - start;

            if (res.ok) {
                successCount++;
                // console.log(`Req ${i}: ✅ ${duration}ms`);
            } else {
                failCount++;
                console.error(`Req ${i}: ❌ ${res.status}`);
            }
        } catch (err) {
            failCount++;
            console.error(`Req ${i}: ❌ Error: ${err.message}`);
        }
    });

    await Promise.all(requests);

    const totalTime = (Date.now() - startTime) / 1000;
    console.log(`\n📊 Test Completed in ${totalTime}s`);
    console.log(`✅ Success: ${successCount}`);
    console.log(`❌ Failed: ${failCount}`);
    console.log(`RPS: ${(CONCURRENT_USERS / totalTime).toFixed(2)} req/s`);
}

runLoadTest();
