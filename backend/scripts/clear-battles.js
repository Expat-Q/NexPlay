const { connectToDatabase, closeConnection } = require('../src/db/mongoConnection');

async function clearBattles() {
    try {
        console.log('Starting battle cleanup...');
        const db = await connectToDatabase();

        if (!db) {
            console.error('Failed to connect to database');
            process.exit(1);
        }

        const collection = db.collection('battles');

        // Count before deleting
        const pendingCount = await collection.countDocuments({ status: 'pending' });
        const activeCount = await collection.countDocuments({ status: 'active' });

        console.log(`Found ${pendingCount} pending battles and ${activeCount} active battles.`);

        // Delete pending and active battles
        const result = await collection.deleteMany({
            status: { $in: ['pending', 'active'] }
        });

        console.log(`Successfully deleted ${result.deletedCount} battles.`);

    } catch (error) {
        console.error('Error clearing battles:', error);
    } finally {
        await closeConnection();
        process.exit(0);
    }
}

clearBattles();
