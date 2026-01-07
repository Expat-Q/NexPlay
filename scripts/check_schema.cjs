const { query } = require('../backend/src/db/connection');

async function check() {
    console.log('Checking DB Schema...');
    try {
        const res = await query(`SELECT tablename FROM pg_tables WHERE schemaname = 'public'`);
        console.log('Tables:', res.rows.map(r => r.tablename));

        // Check specific columns in squads
        console.log('Checking squads columns...');
        const cols = await query(`SELECT column_name, data_type FROM information_schema.columns WHERE table_name = 'squads'`);
        console.log('Squads Columns:', cols.rows.map(r => r.column_name));

    } catch (err) {
        console.error('Error:', err);
    }
    process.exit(0);
}

check();
