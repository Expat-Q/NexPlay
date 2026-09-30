const { connectToDatabase, closeConnection } = require('../src/db/mongoConnection');
const readline = require('readline');

const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout
});

const collections = [
    'users',
    'squads',
    'votes',
    'battles',
    'arcade_games',
    'pending_tx'
];

async function resetDb() {
    try {
        const db = await connectToDatabase();
        console.log('Connected to database.');

        for (const name of collections) {
            try {
                const result = await db.collection(name).deleteMany({});
                console.log(`Cleared ${name}: ${result.deletedCount} documents deleted.`);
            } catch (e) {
                console.warn(`Error clearing ${name}: ${e.message}`);
            }
        }

        console.log('Database reset complete.');
    } catch (error) {
        console.error('Error resetting database:', error);
    } finally {
        await closeConnection();
        rl.close();
        process.exit(0);
    }
}

// Check for --force flag
if (process.argv.includes('--force')) {
    resetDb();
} else {
    rl.question('WARNING: This will delete ALL data from the database. Are you sure? (Type "yes" to confirm): ', (answer) => {
        if (answer.toLowerCase() === 'yes') {
            resetDb();
        } else {
            console.log('Operation cancelled.');
            rl.close();
            process.exit(0);
        }
    });
}
