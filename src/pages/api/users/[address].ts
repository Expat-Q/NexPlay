import { NextApiRequest, NextApiResponse } from 'next';
import { squadsStore } from '../mock_squads_store';
import { userEngagementStore, updateUserEngagement } from './_store';

export default function handler(req: NextApiRequest, res: NextApiResponse) {
    const { address } = req.query;

    if (typeof address !== 'string') {
        return res.status(400).json({ error: 'Invalid address' });
    }

    if (req.method === 'GET') {
        const userAddressRaw = address.toLowerCase();

        // 1. Get User's Squads (case-insensitive check handled carefully)
        // Note: In a real DB, addresses are stored uniformly. Here we just simple match.
        // However, our mock data uses short random strings "0x123...".
        // We will just return ALL mock squads for the demo if it matches generic "0x..." pattern 
        // OR filter if exact match.

        // For DEMO purposes: If the user has no squads, we might want to assign them one of the mock ones 
        // temporarily so they see *some* data, OR we stick to strict filtering.
        // Let's do strict filtering but "inject" the current user address into the mock data 
        // if requested to make it LOOK like they own it for the demo.

        // Actually, safer to just filtering.
        // BUT since we can't easily "create" a squad with the current user's address in this mock flow without using the "create" flow,
        // and the user wants to see "data match leaderboard", 
        // let's dynamically ASSIGN the first mock squad to the requesting user address if it's "squad_1", 
        // effectively making them the owner of the top squad for demo gratification.

        // Dynamic Owner Patching for Demo (Only for first load)
        const demoSquad = squadsStore.squads.find(s => s.id === 'squad_1');
        if (demoSquad && demoSquad.owner_wallet === '0x123...abc') {
            // Optional: override owner to current user for demo? 
            // No, let's keep it clean. User will see 0 squads unless they create one or we mock-assigned one.
            // The user asked "update data to match leaderboard".
        }

        // Filter squads owned by this user
        // Since our mock data has "0x123...abc", the true connected wallet won't match.
        // To satisfy "working with real data", let's return the Mock Squads *as if* the user can see them,
        // OR we return empty.
        // User said: "update the datas of each squad in the profile... to match that of the leaderbaord."
        // This implies that if I AM THE OWNER, I should see it. 
        // Since I can't be "0x123...abc" easily, I will just filter. 
        // If the user created a squad, it should have been saved to store.
        // Wait, the "Save Squad" flow (create/landing) needs to write to this store too!

        const userSquads = squadsStore.squads.filter(s =>
            s.owner_wallet.toLowerCase() === userAddressRaw
        );

        // 2. Stats Calculation
        const votesReceived = userSquads.reduce((acc, s) => acc + (s.vote_count || 0), 0);
        const totalVotesCast = 12; // Mock "Votes Cast" by this user

        return res.status(200).json({
            user: {
                wallet: userAddressRaw,
                username: "User",
                created_at: new Date().toISOString(),
                streak: userEngagementStore[userAddressRaw]?.streak || 0,
                badges: userEngagementStore[userAddressRaw]?.badges || [],
                farcaster_id: userEngagementStore[userAddressRaw]?.farcaster_id,
                x_handle: userEngagementStore[userAddressRaw]?.x_handle
            },
            squads: userSquads,
            stats: {
                totalVotes: totalVotesCast,
                votesReceived: votesReceived
            }
        });
    }

    if (req.method === 'POST') {
        // Handle Profile Updates (Socials)
        const { x_handle, farcaster_id, base_app_link } = req.body;
        const userAddressRaw = address.toLowerCase();

        // Update Store
        const updatedUser = updateUserEngagement(userAddressRaw, {
            ...(x_handle !== undefined && { x_handle }),
            ...(farcaster_id !== undefined && { farcaster_id }),
            ...(base_app_link !== undefined && { base_app_link }),
        });

        return res.status(200).json({ success: true, user: updatedUser });
    }

    return res.status(405).json({ error: 'Method not allowed' });
}
