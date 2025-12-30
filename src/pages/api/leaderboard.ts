import { NextApiRequest, NextApiResponse } from 'next';
import clientPromise from '@/lib/mongodb';

// Helper function to get the current season from metadata
async function getCurrentSeason(db: any): Promise<number> {
    const metadataCol = db.collection("system_metadata");
    const seasonMeta = await metadataCol.findOne({ key: "current_season" });
    return seasonMeta ? parseInt(seasonMeta.value) : 1; // Default to season 1 if not found
}

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
    if (req.method === 'GET') {
        const { limit = 50, sortBy, season } = req.query;
        // Logic Update V3: Prioritize Battle Username -> Profile -> Fallback

        try {
            const client = await clientPromise;
            const db = client.db(process.env.MONGODB_DB_NAME || "base-miniapp");

            // Determine Season Filter
            // If season param is provided, use it. Otherwise default to current active season.
            let seasonFilter: number;
            if (season) {
                seasonFilter = parseInt(season as string);
            } else {
                seasonFilter = await getCurrentSeason(db);
            }

            // 1v1 Leaderboard (Aggregated Battle Wins)
            if (sortBy === 'wins') {
                const battlesCollection = db.collection("battles");

                const leaderboard = await battlesCollection.aggregate([
                    // 1. Filter for valid completed battles in the target season
                    {
                        $match: {
                            status: { $in: ['completed', 'COMPLETED'] },
                            winner_wallet: { $exists: true, $ne: 'draw' },
                            season: seasonFilter
                        }
                    },
                    // 1.5. Normalize winner_wallet to lowercase for consistent grouping/looking up
                    {
                        $addFields: {
                            winner_wallet: { $toLower: "$winner_wallet" }
                        }
                    },
                    // 2. Group by winner to count wins
                    {
                        $group: {
                            _id: "$winner_wallet",
                            wins: { $sum: 1 },
                            // Capture the latest battle to get the most recent handle used
                            lastBattle: { $first: "$$ROOT" }
                        }
                    },
                    // 3. Sort by most wins
                    { $sort: { wins: -1 } },
                    // 4. Limit results
                    { $limit: Number(limit) },
                    // 5. Lookup User Details (for Handle/Avatar)
                    {
                        $lookup: {
                            from: "users",
                            localField: "_id",
                            foreignField: "wallet_address",
                            as: "userDetails"
                        }
                    },
                    {
                        $unwind: {
                            path: "$userDetails",
                            preserveNullAndEmptyArrays: true
                        }
                    },
                    // 6. Format Output
                    {
                        $project: {
                            _id: 0,
                            owner_wallet: "$_id",
                            // Priority: 1. User Profile  2. Creator/Opponent Username from Battle  3. Fallback
                            owner_username: {
                                $ifNull: [
                                    {
                                        $cond: {
                                            if: { $eq: [{ $toLower: "$lastBattle.player1.address" }, "$_id"] },
                                            then: { $ifNull: ["$lastBattle.player1.username", "$lastBattle.player1.twitterHandle"] },
                                            else: { $ifNull: ["$lastBattle.player2.username", "$lastBattle.player2.twitterHandle"] }
                                        }
                                    },
                                    "$userDetails.username",
                                    { $concat: ["User ", { $substr: ["$_id", 0, 6] }, "..."] }
                                ]
                            },
                            // Priority: 1. User Profile 2. Battle Snapshot
                            owner_avatar: {
                                $ifNull: [
                                    "$userDetails.avatar",
                                    {
                                        $cond: {
                                            if: { $eq: [{ $toLower: "$lastBattle.player1.address" }, "$_id"] },
                                            then: "$lastBattle.player1.avatar",
                                            else: "$lastBattle.player2.avatar"
                                        }
                                    },
                                    null
                                ]
                            },
                            score: "$wins",
                            xp: { $ifNull: ["$userDetails.xp", 0] },
                            isUser: true
                        }
                    }
                ]).toArray();

                // Add ranks
                const rankedLeaderboard = leaderboard.map((entry, index) => ({
                    ...entry,
                    rank: index + 1
                }));

                return res.status(200).json({ leaderboard: rankedLeaderboard, season: seasonFilter });
            }

            const squadsCollection = db.collection("squads");

            // Sort by score descending, filter by season
            // Note: Legacy squads (no season field) will satisfy query { season: undefined } ? No.
            // { season: 1 } will only find items where season === 1.
            // If we want to support legacy squads as "season 0" or explicit null, we'd need logic.
            // But defining new season = 1 means we effectively archive old ones.
            const leaderboard = await squadsCollection.find({ season: seasonFilter })
                .sort({ score: -1 })
                .limit(Number(limit))
                .toArray();

            // Calculate rank (index + 1)
            const rankedLeaderboard = leaderboard.map((squad, index) => ({
                ...squad,
                rank: index + 1
            }));

            return res.status(200).json({ leaderboard: rankedLeaderboard, season: seasonFilter });
        } catch (error) {
            console.error("Error fetching leaderboard:", error);
            return res.status(500).json({ error: "Failed to fetch leaderboard" });
        }
    }

    return res.status(405).json({ error: 'Method not allowed' });
}
