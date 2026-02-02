import { NextApiRequest, NextApiResponse } from 'next';
import clientPromise from '@/lib/mongodb';
import { getCurrentSeason } from '@/lib/season';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
    if (req.method !== 'GET') return res.status(405).end();

    try {
        const { wallet } = req.query;
        // if (!wallet) return res.status(400).json({ error: 'Missing wallet' });

        const client = await clientPromise;
        const db = client.db(process.env.MONGODB_DB_NAME || "baseminiappv2");

        const currentSeason = await getCurrentSeason();
        const seasonId = currentSeason;

        const query: any = { season_id: seasonId };

        // If wallet provided, filter by it. Otherwise return all (limit 50).
        if (wallet) {
            query.$or = [
                { home_owner: (wallet as string).toLowerCase() },
                { away_owner: (wallet as string).toLowerCase() }
            ];
        }

        const fixtures = await db.collection("league_fixtures").aggregate([
            { $match: query },
            // Lookup Home User
            {
                $lookup: {
                    from: "users",
                    localField: "home_owner",
                    foreignField: "wallet_address",
                    as: "home_user"
                }
            },
            { $unwind: { path: "$home_user", preserveNullAndEmptyArrays: true } },
            // Lookup Away User
            {
                $lookup: {
                    from: "users",
                    localField: "away_owner",
                    foreignField: "wallet_address",
                    as: "away_user"
                }
            },
            { $unwind: { path: "$away_user", preserveNullAndEmptyArrays: true } },
            // Sort
            { $sort: { week_num: 1, _id: 1 } },
            // Limit (only if no wallet filter, to avoid fetching too much data globally)
            ...(wallet ? [] : [{ $limit: 100 }]),
            // Project
            {
                $project: {
                    _id: 1,
                    season_id: 1,
                    week_num: 1,
                    home_owner: 1,
                    home_team_name: 1,
                    away_owner: 1,
                    away_team_name: 1,
                    status: 1,
                    home_score: 1,
                    away_score: 1,
                    home_status: 1,
                    away_status: 1,
                    created_at: 1,
                    completed_at: 1,
                    // Avatar Logic: Twitter > Farcaster > Custom > Placeholder
                    home_avatar: {
                        $ifNull: ["$home_user.twitter_pfp", { $ifNull: ["$home_user.farcaster_pfp", "$home_user.avatar"] }]
                    },
                    away_avatar: {
                        $ifNull: ["$away_user.twitter_pfp", { $ifNull: ["$away_user.farcaster_pfp", "$away_user.avatar"] }]
                    }
                }
            }
        ]).toArray();

        return res.status(200).json({ fixtures });

    } catch (error) {
        console.error("League Fixtures Error:", error);
        return res.status(500).json({ error: 'Internal server error' });
    }
}
