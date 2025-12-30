import { NextApiRequest, NextApiResponse } from 'next';
import clientPromise from '@/lib/mongodb';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
    // Basic security check (can be enhanced)
    // if (process.env.NODE_ENV === 'production') {
    //  return res.status(403).json({ error: 'Admin use only' });
    // }

    try {
        const client = await clientPromise;
        const db = client.db(process.env.MONGODB_DB_NAME || "base_miniapp");
        const usersCol = db.collection("users");

        // 1. Fetch all users
        const allUsers = await usersCol.find({}).toArray();
        const usersByAddress: Record<string, any[]> = {};

        // 2. Group by normalized address
        allUsers.forEach(user => {
            // Check both fields
            const rawAddress = user.wallet_address || user.wallet;
            if (rawAddress) {
                const normalized = rawAddress.toLowerCase();
                if (!usersByAddress[normalized]) {
                    usersByAddress[normalized] = [];
                }
                usersByAddress[normalized].push(user);
            }
        });

        const updates = [];
        const deletions = [];
        let mergedCount = 0;
        let normalizedCount = 0;

        // 3. Identify duplicates and merge
        for (const address in usersByAddress) {
            const records = usersByAddress[address];

            // Helper to normalize a single record's data
            const normalizeRecord = (data: any) => {
                const normalized = { ...data };
                let modified = false;

                // Ensure wallet fields
                if (!normalized.wallet || !normalized.wallet_address) {
                    normalized.wallet = address;
                    normalized.wallet_address = address;
                    modified = true;
                }

                // Migrate last_checkin -> last_check_in
                if (normalized.last_checkin && !normalized.last_check_in) {
                    normalized.last_check_in = normalized.last_checkin;
                    delete normalized.last_checkin;
                    modified = true;
                }

                // Migrate xp_balance -> xp
                if (normalized.xp_balance !== undefined && (normalized.xp === undefined || normalized.xp_balance > normalized.xp)) {
                    normalized.xp = normalized.xp_balance;
                    delete normalized.xp_balance;
                    modified = true;
                }

                return { normalized, modified };
            };

            if (records.length > 1) {
                console.log(`Found duplicate for ${address}: ${records.length} records`);

                let survivor = records.find(r => r.wallet_address) || records[0];
                const others = records.filter(r => r._id.toString() !== survivor._id.toString());

                // Start with normalized survivor
                const { normalized: mergedData } = normalizeRecord(survivor);

                // Merge Logic
                others.forEach(other => {
                    const { normalized: otherData } = normalizeRecord(other);

                    // Max XP
                    mergedData.xp = Math.max(mergedData.xp || 0, otherData.xp || 0);
                    // Max Streak
                    mergedData.streak = Math.max(mergedData.streak || 0, otherData.streak || 0);
                    // Merge Badges
                    const badges = new Set([...(mergedData.badges || []), ...(otherData.badges || [])]);
                    mergedData.badges = Array.from(badges);
                    // Prefer non-null username
                    if (!mergedData.username && otherData.username) mergedData.username = otherData.username;
                    // Prefer non-null avatar
                    if (!mergedData.avatar && otherData.avatar) mergedData.avatar = otherData.avatar;
                    // Prefer latest check-in
                    const timeA = mergedData.last_check_in ? new Date(mergedData.last_check_in).getTime() : 0;
                    const timeB = otherData.last_check_in ? new Date(otherData.last_check_in).getTime() : 0;
                    if (timeB > timeA) mergedData.last_check_in = otherData.last_check_in;

                    deletions.push(other._id);
                });

                // Update the survivor
                // We must use $set for fields and $unset for removed fields
                const updateOp: any = { $set: mergedData };
                const checks = ['last_checkin', 'xp_balance'];
                const checksUnset: any = {};
                checks.forEach(f => { if (!mergedData[f]) checksUnset[f] = ""; });
                if (Object.keys(checksUnset).length > 0) updateOp.$unset = checksUnset;

                await usersCol.updateOne({ _id: survivor._id }, updateOp);
                mergedCount++;

            } else {
                // Non-duplicate: just normalize fields
                const user = records[0];
                const { normalized, modified } = normalizeRecord(user);

                if (modified) {
                    const updateOp: any = { $set: normalized };
                    // explicit unset if keys removed
                    const unsets: any = {};
                    if ('last_checkin' in user && !('last_checkin' in normalized)) unsets.last_checkin = "";
                    if ('xp_balance' in user && !('xp_balance' in normalized)) unsets.xp_balance = "";

                    if (Object.keys(unsets).length > 0) updateOp.$unset = unsets;

                    await usersCol.updateOne({ _id: user._id }, updateOp);
                    normalizedCount++;
                }
            }
        }

        // Execute Deletions
        if (deletions.length > 0) {
            await usersCol.deleteMany({
                _id: { $in: deletions }
            });
        }

        return res.status(200).json({
            success: true,
            message: `Scanned ${allUsers.length} users. Merged ${mergedCount} duplicates. Normalized ${normalizedCount} records. Deleted ${deletions.length} redundant records.`,
            details: { mergedCount, normalizedCount, deletedCount: deletions.length }
        });

    } catch (error: any) {
        console.error("Cleanup Error:", error);
        return res.status(500).json({ error: error.message || 'Cleanup failed' });
    }
}
