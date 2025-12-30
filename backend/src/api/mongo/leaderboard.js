const express = require('express');
const { getDatabase } = require('../../db/mongoConnection');

const router = express.Router();

// Helper func to get season
async function getCurrentSeason(db) {
    const metadataCol = db.collection("system_metadata");
    const seasonMeta = await metadataCol.findOne({ key: "current_season" });
    return seasonMeta ? parseInt(seasonMeta.value) : 1;
}

// GET /api/leaderboard
router.get('/', async (req, res) => {
    try {
        const { limit = 50, sortBy, season } = req.query;
        const db = getDatabase();

        // Determine Season
        let seasonFilter;
        if (season) {
            seasonFilter = parseInt(season);
        } else {
            seasonFilter = await getCurrentSeason(db);
        }

        // 1v1 Leaderboard (Wins)
        if (sortBy === 'wins') {
            const battlesCollection = db.collection("battles");

            const leaderboard = await battlesCollection.aggregate([
                {
                    $match: {
                        status: { $in: ['completed', 'COMPLETED'] },
                        winner_wallet: { $exists: true, $ne: 'draw' },
                        $or: [
                            { season: seasonFilter },
                            { season: { $exists: false } }, // Legacy support
                            { season: null }
                        ]
                    }
                },
                {
                    $addFields: {
                        winner_wallet: { $toLower: "$winner_wallet" }
                    }
                },
                {
                    $group: {
                        _id: "$winner_wallet",
                        wins: { $sum: 1 },
                        lastBattle: { $first: "$$ROOT" }
                    }
                },
                { $sort: { wins: -1 } },
                { $limit: parseInt(limit) },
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
                {
                    $project: {
                        _id: 0,
                        owner_wallet: "$_id",
                        lastBattle: 1,
                        userDetails: 1,
                        wins: 1
                    }
                }
            ]).toArray();

            // Process Usernames (JS Logic Ported from Next.js v6)
            const rankedLeaderboard = leaderboard.map((entry, index) => {
                const wallet = entry.owner_wallet;
                const p1 = entry.lastBattle?.player1;
                const p2 = entry.lastBattle?.player2;
                const userProfile = entry.userDetails;

                const p1Addr = p1?.address?.toLowerCase();
                const p2Addr = p2?.address?.toLowerCase();

                let battleUsername = null;
                let battleAvatar = null;
                let battleTwitter = null;

                if (p1Addr === wallet) {
                    battleUsername = p1.username;
                    battleAvatar = p1.avatar;
                    battleTwitter = p1.twitterHandle;
                } else if (p2Addr === wallet) {
                    battleUsername = p2.username;
                    battleAvatar = p2.avatar;
                    battleTwitter = p2.twitterHandle;
                }

                const isBadName = (name) => !name || /unknown\s*battler/i.test(name) || name === 'Player 1' || name === 'Unknown';

                let finalUsername =
                    (!isBadName(battleUsername)) ? battleUsername :
                        (!isBadName(userProfile?.username)) ? userProfile.username :
                            (!isBadName(battleTwitter)) ? battleTwitter :
                                `User ${wallet.substring(0, 6)}...`;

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
                    isUser: true
                };
            });

            return res.json({
                leaderboard: rankedLeaderboard,
                season: seasonFilter,
                meta: { version: "v6-backend-sync", timestamp: Date.now() }
            });
        }

        // Default Squads Leaderboard
        const squadsCollection = db.collection("squads");
        const squadLeaderboard = await squadsCollection.find({
            $or: [
                { season: seasonFilter },
                { season: { $exists: false } },
                { season: null }
            ]
        })
            .sort({ score: -1 })
            .limit(parseInt(limit))
            .toArray();

        const rankedSquads = squadLeaderboard.map((squad, index) => ({
            ...squad,
            rank: index + 1
        }));

        res.json({ leaderboard: rankedSquads, season: seasonFilter });

    } catch (error) {
        console.error('Error fetching leaderboard:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

module.exports = router;
