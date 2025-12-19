import { NextApiRequest, NextApiResponse } from 'next';
import { squadsStore } from '../mock_squads_store';
import { randomUUID } from 'crypto';

export default function handler(req: NextApiRequest, res: NextApiResponse) {
    if (req.method === 'GET') {
        const { owner } = req.query;
        if (owner && typeof owner === 'string') {
            const userSquads = squadsStore.squads.filter(s => s.owner_wallet.toLowerCase() === owner.toLowerCase());
            return res.status(200).json({ squads: userSquads });
        }
        return res.status(200).json({ squads: squadsStore.squads });
    }

    if (req.method === 'POST') {
        // Handle Create Squad
        const data = req.body;

        // Validate required fields
        if (!data.owner_wallet || !data.sport || !data.squadName) {
            return res.status(400).json({ error: 'Missing required fields' });
        }

        const newSquad = {
            id: `squad_${Date.now()}`,
            team_id: Date.now().toString(),
            team_name: data.squadName,
            sport: data.sport,
            formation: data.formation || "Unknown",
            owner_wallet: data.owner_wallet,
            vote_count: 0,
            team_strength: data.squadStrength || 50, // Default or calculate
            created_at: new Date().toISOString(),
            players: data.roster || [],
            is_minted: true, // Auto-mint for mvp
            score: 0,
            rank: squadsStore.squads.length + 1
        };

        squadsStore.squads.push(newSquad);

        console.log("New Squad Saved to Store:", newSquad.id);

        return res.status(200).json({ squad: newSquad });
    }

    return res.status(405).json({ error: 'Method not allowed' });
}
