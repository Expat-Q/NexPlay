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
                            // allow legacy battles (no season) to count towards Season 1
                            $or: [
                                { season: seasonFilter },
                                { season: { $exists: false } },
                                { season: null }
                            ]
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
                    // 6. Format Output (Minimal projection, handle logic in JS for robustness)
                    {
                        $project: {
                            _id: 0,
                            owner_wallet: "$_id",
                            // Pass through raw data for JS processing
                            lastBattle: 1,
                            userDetails: 1,
                            wins: 1
                        }
                    }
                ]).toArray();

                // Add ranks and process username logic
                const rankedLeaderboard = leaderboard.map((entry, index) => {
                    const wallet = entry.owner_wallet;
                    const p1 = entry.lastBattle?.player1;
                    const p2 = entry.lastBattle?.player2;
                    const userProfile = entry.userDetails;

                    // Logic: Determine which player matches the winner wallet
                    // Note: player1.address is unreliable case, so lower it.
                    let battleUsername = null;
                    let battleAvatar = null;
                    let battleTwitter = null;

                    if (p1 && p1.address && p1.address.toLowerCase() === wallet) {
                        battleUsername = p1.username;
                        battleAvatar = p1.avatar;
                        battleTwitter = p1.twitterHandle;
                    } else if (p2 && p2.address && p2.address.toLowerCase() === wallet) {
                        battleUsername = p2.username;
                        battleAvatar = p2.avatar;
                        battleTwitter = p2.twitterHandle;
                    }

                    // Priority: 1. Battle Username 2. Profile Username 3. Battle Handle 4. Fallback
                    const isBadName = (name: string) => !name || /unknown\s*battler/i.test(name) || name === 'Player 1' || name === 'Unknown';

                    let finalUsername =
                        (!isBadName(battleUsername)) ? battleUsername :
                            (!isBadName(userProfile?.username)) ? userProfile.username :
                                (!isBadName(battleTwitter)) ? battleTwitter :
                                    `User ${wallet.substring(0, 6)}...`;

                    // Safety net: If somehow it still snuck through (e.g. from twitter)
                    if (isBadName(finalUsername)) {
                        finalUsername = `User ${wallet.substring(0, 6)}...`;
                    }

                    const finalAvatar = userProfile?.avatar || battleAvatar || null;

                    return {
                        rank: index + 1,
                        owner_wallet: wallet,
                        owner_username: finalUsername,
                        owner_avatar: finalAvatar,
                        score: entry.wins,
                        xp: userProfile?.xp || 0,
                        isUser: true,
                        debug: {
                            ver: "v6-audit",
                            battleRaw: battleUsername,
                            battleBad: isBadName(battleUsername),
                            profileRaw: userProfile?.username,
                            profileBad: isBadName(userProfile?.username),
                            twitterRaw: battleTwitter,
                            twitterBad: isBadName(battleTwitter),
                            final: finalUsername
                        }
                    };
                });

                return res.status(200).json({
                    leaderboard: rankedLeaderboard,
                    season: seasonFilter,
                    meta: { version: "v4-js-logic-fix", timestamp: Date.now() }
                });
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
        } catch (e: any) {
            console.error(e);
            return res.status(500).json({
                error: "Failed to fetch leaderboard",
                details: e.message,
                stack: process.env.NODE_ENV === 'development' ? e.stack : undefined
            });
        }
    }

    return res.status(405).json({ error: 'Method not allowed' });
}

