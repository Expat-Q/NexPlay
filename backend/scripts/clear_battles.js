const { connectToDatabase, closeConnection } = require('../src/db/mongoConnection');

async function clearBattles() {
    try {
        const db = await connectToDatabase();
        console.log('Connected to database.');

        const result = await db.collection('battles').deleteMany({});
        console.log(`Cleared battles: ${result.deletedCount} battles deleted.`);

    } catch (error) {
        console.error('Error clearing battles:', error);
    } finally {
        await closeConnection();
        process.exit(0);
    }
}

clearBattles();
