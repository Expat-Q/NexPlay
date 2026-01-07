const path = require('path');
const fs = require('fs');
// Handle dotenv
require('dotenv').config({ path: path.resolve(__dirname, '../backend/.env') });

const { initDatabase } = require('../backend/src/db/init.js');

async function run() {
    const log = (msg) => fs.appendFileSync('db_init.log', msg + '\n');
    log('Forcing DB Init...');
    try {
        await initDatabase();
        log('DB Init Complete.');
    } catch (e) {
        log('DB Init Failed: ' + e.stack);
    }
}

run();
