const { Pool } = require('pg');
require('dotenv').config();

const pool = new Pool({
    connectionString: process.env.DATABASE_URL
});

async function migrate() {
    try {
        console.log('Starting migration...');
        const client = await pool.connect();
        try {
            await client.query('BEGIN');

            // Add columns if they don't exist
            await client.query('ALTER TABLE users ADD COLUMN IF NOT EXISTS x_handle TEXT;');
            await client.query('ALTER TABLE users ADD COLUMN IF NOT EXISTS farcaster_id TEXT;');
            await client.query('ALTER TABLE users ADD COLUMN IF NOT EXISTS base_app_link TEXT;');

            await client.query('COMMIT');
            console.log('Migration successful: Social columns added.');
        } catch (e) {
            await client.query('ROLLBACK');
            throw e;
        } finally {
            client.release();
        }
    } catch (err) {
        console.error('Migration failed:', err);
    } finally {
        await pool.end();
    }
}

migrate();
