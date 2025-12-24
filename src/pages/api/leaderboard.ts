import { NextApiRequest, NextApiResponse } from 'next';
import clientPromise from '@/lib/mongodb';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
    if (req.method === 'GET') {
        const { limit = 50, sortBy } = req.query;

        try {
            const client = await clientPromise;
            const db = client.db("base-miniapp");

            // 1v1 Leaderboard (Aggregated Battle Wins)
            if (sortBy === 'wins') {
                const battlesCollection = db.collection("battles");

                const leaderboard = await battlesCollection.aggregate([
                    // 1. Filter for valid completed battles
                    {
                        $match: {
                            status: { $in: ['completed', 'COMPLETED'] },
                            winner_wallet: { $exists: true, $ne: 'draw' }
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
                            foreignField: "wallet",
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
                                    "$userDetails.username",
                                    {
                                        $cond: {
                                            if: { $eq: ["$lastBattle.creator_wallet", "$_id"] },
                                            then: "$lastBattle.creator_username",
                                            else: "$lastBattle.opponent_username"
                                        }
                                    },
                                    "Unknown Battler"
                                ]
                            },
                            // Priority: 1. User Profile 2. Battle Snapshot
                            owner_avatar: {
                                $ifNull: [
                                    "$userDetails.avatar",
                                    {
                                        $cond: {
                                            if: { $eq: ["$lastBattle.creator_wallet", "$_id"] },
                                            then: "$lastBattle.player1.avatar",
                                            else: "$lastBattle.player2.avatar"
                                        }
                                    },
                                    null
                                ]
                            },
                            score: "$wins",
                            xp: { $ifNull: ["$userDetails.xp_balance", 0] },
                            isUser: true
                        }
                    }
                ]).toArray();

                // Add ranks
                const rankedLeaderboard = leaderboard.map((entry, index) => ({
                    ...entry,
                    rank: index + 1
                }));

                return res.status(200).json({ leaderboard: rankedLeaderboard });
            }

            const squadsCollection = db.collection("squads");

            // Sort by score descending
            const leaderboard = await squadsCollection.find({})
                .sort({ score: -1 })
                .limit(Number(limit))
                .toArray();

            // Calculate rank (index + 1)
            const rankedLeaderboard = leaderboard.map((squad, index) => ({
                ...squad,
                rank: index + 1
            }));

            return res.status(200).json({ leaderboard: rankedLeaderboard });
        } catch (error) {
            console.error("Error fetching leaderboard:", error);
            return res.status(500).json({ error: "Failed to fetch leaderboard" });
        }
    }

    return res.status(405).json({ error: 'Method not allowed' });
}
