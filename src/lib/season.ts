
import clientPromise from './mongodb';
import { ObjectId } from 'mongodb';

export const COLLECTION_METADATA = 'system_metadata';
export const METADATA_ID_SEASON = 'season_info';

export type SeasonPhase = 'PRE_SEASON' | 'ACTIVE' | 'ENDED';

export interface SeasonConfig {
    currentSeason: number;
    cycleStart: Date; // When the current cycle (Pre-Season) began
    registrationDurationDays: number;
    activeDurationDays: number;
}

export interface SeasonStatus {
    seasonId: number;
    phase: SeasonPhase;
    registrationOpen: boolean;
    leagueActive: boolean;
    dates: {
        cycleStart: Date;
        registrationDeadline: Date;
        seasonEnd: Date;
        now: Date;
    };
    config: SeasonConfig;
}

const DEFAULT_CONFIG = {
    currentSeason: 1,
    registrationDurationDays: 7, // 1 Week
    activeDurationDays: 21,      // 3 Weeks
};

async function getCollection() {
    const client = await clientPromise;
    const db = client.db(process.env.MONGODB_DB_NAME || "baseminiappv2");
    return db.collection(COLLECTION_METADATA);
}

export async function getSeasonStatus(): Promise<SeasonStatus> {
    const collection = await getCollection();
    let info = await collection.findOne({ _id: METADATA_ID_SEASON as any });

    // Initialize if missing
    if (!info) {
        const initialConfig = {
            ...DEFAULT_CONFIG,
            cycleStart: new Date(), // Start NOW
        };
        await collection.updateOne(
            { _id: METADATA_ID_SEASON as any },
            { $set: initialConfig },
            { upsert: true }
        );
        info = initialConfig as any;
    }

    const config = info as unknown as SeasonConfig;
    const cycleStart = new Date(config.cycleStart);
    const now = new Date();

    // Calculate Milestones
    const regDeadline = new Date(cycleStart.getTime() + (config.registrationDurationDays * 24 * 60 * 60 * 1000));
    const seasonEnd = new Date(regDeadline.getTime() + (config.activeDurationDays * 24 * 60 * 60 * 1000));

    // Check for Rollover (If we are past seasonEnd)
    if (now > seasonEnd) {
        return await autoRolloverSeason(collection, config);
    }

    // Determine Phase
    let phase: SeasonPhase = 'PRE_SEASON';
    if (now > regDeadline) {
        phase = 'ACTIVE';
    }

    const registrationOpen = phase === 'PRE_SEASON';
    const leagueActive = phase === 'ACTIVE';

    return {
        seasonId: config.currentSeason,
        phase,
        registrationOpen,
        leagueActive,
        dates: {
            cycleStart,
            registrationDeadline: regDeadline,
            seasonEnd,
            now
        },
        config
    };
}

async function autoRolloverSeason(collection: any, oldConfig: SeasonConfig): Promise<SeasonStatus> {
    console.log(`[Season] Auto-Rolling over from Season ${oldConfig.currentSeason}`);

    // Start new cycle NOW
    const newConfig = {
        ...oldConfig,
        currentSeason: oldConfig.currentSeason + 1,
        cycleStart: new Date()
    };

    await collection.updateOne(
        { _id: METADATA_ID_SEASON as any },
        { $set: newConfig }
    );

    // Recursively get the new status (which will now be PRE_SEASON of next season)
    return getSeasonStatus();
}

// Helper to manual override (for Admin)
export async function updateSeasonConfig(updates: Partial<SeasonConfig>) {
    const collection = await getCollection();

    // Ensure dates are Dates
    if (updates.cycleStart) {
        updates.cycleStart = new Date(updates.cycleStart);
    }

    await collection.updateOne(
        { _id: METADATA_ID_SEASON as any },
        { $set: updates }
    );
}

// Keep legacy export for compatibility (assumes active or pre-season is 'current')
export async function getCurrentSeason(): Promise<number> {
    const status = await getSeasonStatus();
    return status.seasonId;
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
