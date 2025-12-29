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
        // Note: For a massive DB this is bad, but for MVP/Miniapp it's fine.
        // Better approach: Aggregate by normalized address.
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

        // 3. Identify duplicates and merge
        for (const address in usersByAddress) {
            const records = usersByAddress[address];
            if (records.length > 1) {
                console.log(`Found duplicate for ${address}: ${records.length} records`);

                // Sort by creation time (keep oldest? or newest? usually oldest is "original")
                // But maybe newest has better data?
                // Let's merge DATA into the one that has the most robust fields or just the first one.
                // We'll prioritize the one with 'wallet_address' if possible as that's our new standard.

                let survivor = records.find(r => r.wallet_address) || records[0];
                const others = records.filter(r => r._id.toString() !== survivor._id.toString());

                const mergedData: any = { ...survivor };

                // Merge Logic
                others.forEach(other => {
                    // Max XP
                    mergedData.xp = Math.max(mergedData.xp || 0, other.xp || 0);
                    // Max Streak
                    mergedData.streak = Math.max(mergedData.streak || 0, other.streak || 0);
                    // Merge Badges
                    const badges = new Set([...(mergedData.badges || []), ...(other.badges || [])]);
                    mergedData.badges = Array.from(badges);
                    // Prefer non-null username
                    if (!mergedData.username && other.username) mergedData.username = other.username;
                    // Prefer non-null avatar
                    if (!mergedData.avatar && other.avatar) mergedData.avatar = other.avatar;

                    deletions.push(other._id);
                });

                // Ensure standardization
                mergedData.wallet = address; // Legacy support
                mergedData.wallet_address = address; // Standard

                // Update the survivor
                await usersCol.updateOne(
                    { _id: survivor._id },
                    { $set: mergedData }
                );

                mergedCount++;
            } else {
                // Even for non-duplicates, ensures both fields exist for future safety
                const user = records[0];
                if (!user.wallet || !user.wallet_address) {
                    await usersCol.updateOne(
                        { _id: user._id },
                        {
                            $set: {
                                wallet: address,
                                wallet_address: address
                            }
                        }
                    );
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
            message: `Scanned ${allUsers.length} users. Merged ${mergedCount} duplicates. Deleted ${deletions.length} redundant records.`,
            details: { mergedCount, deletedCount: deletions.length }
        });

    } catch (error: any) {
        console.error("Cleanup Error:", error);
        return res.status(500).json({ error: error.message || 'Cleanup failed' });
    }
}
