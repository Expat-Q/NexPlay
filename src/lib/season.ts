
import clientPromise from './mongodb';

export const COLLECTION_METADATA = 'system_metadata';
export const METADATA_ID_SEASON = 'season_info';

export async function getCurrentSeason(): Promise<number> {
    const client = await clientPromise;
    const db = client.db(process.env.MONGODB_DB_NAME || "baseminiappv2");
    const collection = db.collection(COLLECTION_METADATA);

    const info = await collection.findOne({ _id: METADATA_ID_SEASON as any });

    // Default to season 1 if not set
    if (!info) {
        await collection.updateOne(
            { _id: METADATA_ID_SEASON as any },
            { $set: { currentSeason: 1, startDate: new Date() } },
            { upsert: true }
        );
        return 1;
    }

    return info.currentSeason || 1;
}

export async function incrementSeason(): Promise<number> {
    const client = await clientPromise;
    const db = client.db(process.env.MONGODB_DB_NAME || "baseminiappv2");
    const collection = db.collection(COLLECTION_METADATA);

    const result = await collection.findOneAndUpdate(
        { _id: METADATA_ID_SEASON as any },
        {
            $inc: { currentSeason: 1 },
            $set: { lastResetDate: new Date() }
        },
        { upsert: true, returnDocument: 'after' }
    );

    return result?.currentSeason || 1;
}
