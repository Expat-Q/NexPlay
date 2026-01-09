import { NextApiRequest, NextApiResponse } from 'next';
import clientPromise from '@/lib/mongodb';
import { getCurrentSeason } from '@/lib/season';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
    const client = await clientPromise;
    const db = client.db(process.env.MONGODB_DB_NAME || "baseminiappv2");
    const squadsCollection = db.collection("squads");

    if (req.method === 'GET') {
        const { owner } = req.query;
        try {
            if (owner && typeof owner === 'string') {
                const userSquads = await squadsCollection.find({
                    owner_wallet: { $regex: new RegExp(`^${owner}$`, 'i') } // Case insensitive match 
                }).toArray();
                return res.status(200).json({ squads: userSquads });
            }

            const query: any = {};
            if (req.query.season) {
                query.season = Number(req.query.season);
            } else if (!owner) {
                // If no specific season AND no owner requested, default to CURRENT season (Leaderboard view)
                const currentSeason = await getCurrentSeason();
                query.season = currentSeason;
            }

            // Limit to recent 100 if no owner specified
            const allSquads = await squadsCollection.find(query).limit(100).sort({ score: -1, created_at: -1 }).toArray(); // Sort by score for leaderboard
            return res.status(200).json({ squads: allSquads });
        } catch (error) {
            console.error("Error fetching squads:", error);
            return res.status(500).json({ error: "Failed to fetch squads" });
        }
    }

    if (req.method === 'POST') {
        // Handle Create Squad
        const data = req.body;

        // Validate required fields
        if (!data.owner_wallet || !data.sport || !data.squadName && !data.team_name) {
            // support both squadName and team_name for compatibility
            return res.status(400).json({ error: 'Missing required fields' });
        }

        try {
            const currentSeason = await getCurrentSeason();

            // MVP RULE: One Squad Per Season
            const existingSquad = await squadsCollection.findOne({
                owner_wallet: { $regex: new RegExp(`^${data.owner_wallet}$`, 'i') },
                season: currentSeason
            });

            if (existingSquad) {
                return res.status(400).json({ error: 'Limit reached: You can only create one squad per season.' });
            }

            const newSquad = {
                id: `squad_${Date.now()}`,
                team_id: data.team_id || Date.now().toString(),
                team_name: data.squadName || data.team_name,
                sport: data.sport,
                formation: data.formation || "Unknown",
                owner_wallet: data.owner_wallet,
                vote_count: 0,
                team_strength: data.squadStrength || data.team_strength || 50,
                created_at: new Date(),
                players: data.players || data.roster || [],
                is_minted: true, // Auto-mint for mvp
                score: 0,
                rank: 0, // Rank will be calculated on read
                arcade_score: 0,
                season: currentSeason
            };

            await squadsCollection.insertOne(newSquad);

            return res.status(200).json({ squad: newSquad });
        } catch (error) {
            console.error("Error creating squad:", error);
            return res.status(500).json({ error: "Failed to create squad" });
        }
    }

    return res.status(405).json({ error: 'Method not allowed' });
}
