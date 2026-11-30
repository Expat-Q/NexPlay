import { NextApiRequest, NextApiResponse } from 'next';
import clientPromise from '@/lib/mongodb';
import { userEngagementStore, updateUserEngagement } from './_store';

// Helper function to get the current season from metadata (Same as Leaderboard)
async function getCurrentSeason(db: any): Promise<number> {
    const metadataCol = db.collection("system_metadata");
    const seasonMeta = await metadataCol.findOne({ key: "current_season" });
    return seasonMeta ? parseInt(seasonMeta.value) : 1;
}

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
    const { address } = req.query;

    if (typeof address !== 'string') {
        return res.status(400).json({ error: 'Invalid address' });
    }

    const userAddressRaw = address.toLowerCase();

    if (req.method === 'GET') {
        try {
            const client = await clientPromise;
            const db = client.db(process.env.MONGODB_DB_NAME || "baseminiappv2");

            // 1. Fetch User Config from Mongo
            let mongoUser = await db.collection("users").findOne({
                $or: [{ wallet: userAddressRaw }, { wallet_address: userAddressRaw }]
            });

            // Merge Mongo data with engagement store defaults
            const engagement: any = userEngagementStore[userAddressRaw] || {};

            const userResponse = {
                wallet: userAddressRaw,
                username: mongoUser?.username || "User",
                created_at: mongoUser?.created_at || new Date().toISOString(),
                // Use MongoDB streak/badges preferably, fallback to memory
                streak: (mongoUser?.streak !== undefined) ? mongoUser.streak : (engagement.streak || 0),
                badges: (mongoUser?.badges !== undefined) ? mongoUser.badges : (engagement.badges || []),
                farcaster_id: mongoUser?.farcaster_id || engagement.farcaster_id,
                x_handle: mongoUser?.x_handle || mongoUser?.twitter_handle || engagement.x_handle,
                base_app_link: mongoUser?.base_app_link || engagement.base_app_link
            };

            // 2. Fetch User's Squads from MongoDB
            // Logic aligned with Leaderboard: find squads owned by user, but strictly case-insensitive
            const currentSeason = await getCurrentSeason(db);

            const userSquads = await db.collection("squads").find({
                owner_wallet: { $regex: new RegExp(`^${userAddressRaw}$`, 'i') }
                // We do NOT filter by season here so the profile shows History, 
                // but we can highlight the active one in the frontend if needed.
            }).toArray();

            // 2b. For each squad, fetch real-time stats (Wins/Score from Battles)
            // matching the Leaderboard logic.
            const squadsWithStats = await Promise.all(userSquads.map(async (s: any) => {
                const season = s.season || 1; // Default to 1 if missing

                // Calculate Score (Wins) from Battles
                const winsCount = await db.collection("battles").countDocuments({
                    status: { $in: ['completed', 'COMPLETED'] },
                    winner_wallet: { $regex: new RegExp(`^${userAddressRaw}$`, 'i') }, // Case insensitive match
                    season: season
                });

                // Calculate Player Count (if positions map exists)
                // Assuming s.positions is { "FW": "pid", "GK": "pid2" ... }
                let playerCount = 0;
                if (s.positions && typeof s.positions === 'object') {
                    playerCount = Object.values(s.positions).filter(p => p).length;
                } else if (s.roster && Array.isArray(s.roster)) {
                    playerCount = s.roster.length;
                }

                return {
                    ...s,
                    id: s.team_id || s._id.toString(),
                    isCurrentSeason: s.season === currentSeason,
                    score: s.score || (s.votes || s.vote_count || 0) * (s.team_strength || 0), // PRESERVE existing score (Leaderboard logic)
                    wins: winsCount, // Send wins separately if needed
                    players: playerCount,
                    votes: s.votes || s.vote_count || 0
                };
            }));

            // Log for debugging
            if (squadsWithStats.length > 0) {
                console.log(`[UserProfile] Processed Squad:`, {
                    id: squadsWithStats[0].id,
                    score: squadsWithStats[0].score,
                    players: squadsWithStats[0].players
                });
            }

            // 3. Stats Calculation
            const votesReceived = squadsWithStats.reduce((acc: number, s: any) => acc + (s.votes || s.vote_count || 0), 0);

            // 4. Fetch User's Voted Squads (History)
            console.log(`[ProfileAPI] Searching votes for: ${userAddressRaw}`);
            const votesCastDocs = await db.collection("votes").find({ voter_wallet: { $regex: new RegExp(`^${userAddressRaw}$`, 'i') } }).toArray();
            console.log(`[ProfileAPI] Found ${votesCastDocs.length} votes.`);
            const votesInfo = votesCastDocs.map((v: any) => v.team_id);

            // Force No-Cache
            res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');

            return res.status(200).json({
                user: userResponse,
                squads: squadsWithStats,
                stats: {
                    squadsCreated: squadsWithStats.length,
                    votesReceived: votesReceived,
                    votesCast: votesInfo.length // Count
                },
                voted_squad_ids: votesInfo // Array of IDs
            });


        } catch (error) {
            console.error("Error fetching user profile:", error);
            return res.status(500).json({ error: "Failed to fetch profile" });
        }
    }

    if (req.method === 'POST') {
        // Handle Profile Updates (Socials)
        const { x_handle, farcaster_id, base_app_link } = req.body;

        // Update In-Memory Store (optional, for speed)
        updateUserEngagement(userAddressRaw, {
            ...(x_handle !== undefined && { x_handle }),
            ...(farcaster_id !== undefined && { farcaster_id }),
            ...(base_app_link !== undefined && { base_app_link }),
        });

        // Update MongoDB (Primary)
        try {
            const client = await clientPromise;
            const db = client.db(process.env.MONGODB_DB_NAME || "baseminiappv2");

            // Construct update object
            const setFields: any = {};
            if (x_handle !== undefined) {
                setFields.x_handle = x_handle;
                setFields.twitter_handle = x_handle; // Store both for redundancy support
            }
            if (farcaster_id !== undefined) setFields.farcaster_id = farcaster_id;
            if (base_app_link !== undefined) setFields.base_app_link = base_app_link;

            await db.collection("users").updateOne(
                { $or: [{ wallet: userAddressRaw }, { wallet_address: userAddressRaw }] },
                { 
                    $set: setFields,
                    $setOnInsert: {
                        wallet: userAddressRaw,
                        wallet_address: userAddressRaw,
                        createdAt: new Date().toISOString()
                    }
                },
                { upsert: true }
            );

            // Update In-Memory return
            const engagement = userEngagementStore[userAddressRaw] || {};
            const updatedUser = {
                ...engagement,
                ...setFields
            };

            return res.status(200).json({ success: true, user: updatedUser });

        } catch (e) {
            console.error("Failed to persist user update", e);
            return res.status(500).json({ error: "Failed to update profile" });
        }
    }

    res.setHeader('Allow', ['GET', 'POST']);
    return res.status(405).json({ error: `Method ${req.method} Not Allowed` });
}
