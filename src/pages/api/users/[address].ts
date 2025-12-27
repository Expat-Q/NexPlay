import { NextApiRequest, NextApiResponse } from 'next';
import clientPromise from '@/lib/mongodb';
import { userEngagementStore, updateUserEngagement } from './_store';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
    const { address } = req.query;

    if (typeof address !== 'string') {
        return res.status(400).json({ error: 'Invalid address' });
    }

    const userAddressRaw = address.toLowerCase();

    if (req.method === 'GET') {
        try {
            const client = await clientPromise;
            const db = client.db(process.env.MONGODB_DB_NAME || "base-miniapp");

            // 1. Fetch User Config from Mongo
            let mongoUser = await db.collection("users").findOne({ wallet_address: userAddressRaw });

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

            // 2. Fetch User's Squads from MongoDB (Correct Source of Truth)
            // Ensure we use the correct collection "squads" and case-insensitive search
            const userSquads = await db.collection("squads").find({
                owner_wallet: { $regex: new RegExp(`^${userAddressRaw}$`, 'i') }
            }).toArray();

            const squads = userSquads.map((s: any) => ({
                ...s,
                id: s.team_id || s._id.toString(), // ensure ID format
            }));

            // DEBUG: Log squad sample for troubleshooting
            if (squads.length > 0) {
                console.log(`[UserProfile] Loaded ${squads.length} squads for ${userAddressRaw}. Sample:`, {
                    id: squads[0].id,
                    hasScore: squads[0].score !== undefined,
                    score: squads[0].score,
                    hasRoster: Array.isArray(squads[0].roster),
                    rosterLen: squads[0].roster?.length,
                    season: squads[0].season
                });
            }

            // 3. Stats Calculation
            const votesReceived = squads.reduce((acc: number, s: any) => acc + (s.votes || s.vote_count || 0), 0);

            // Ensure stats.votesReceived aligns with squads

            return res.status(200).json({
                user: userResponse,
                squads: squads,
                stats: {
                    totalVotes: 0, // Placeholder or fetch actual votes cast
                    votesReceived: votesReceived
                }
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
            const db = client.db(process.env.MONGODB_DB_NAME || "base-miniapp");

            // Construct update object
            const setFields: any = {};
            if (x_handle !== undefined) {
                setFields.x_handle = x_handle;
                setFields.twitter_handle = x_handle; // Store both for redundancy support
            }
            if (farcaster_id !== undefined) setFields.farcaster_id = farcaster_id;
            if (base_app_link !== undefined) setFields.base_app_link = base_app_link;

            await db.collection("users").updateOne(
                { wallet_address: userAddressRaw },
                { $set: setFields },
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
