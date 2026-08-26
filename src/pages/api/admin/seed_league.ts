import { NextApiRequest, NextApiResponse } from 'next';
import clientPromise from '@/lib/mongodb';
import { ObjectId } from 'mongodb';
import { verifyAdminAuth } from '@/lib/adminAuth';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
    if (req.method !== 'POST') return res.status(405).end();

    if (!verifyAdminAuth(req, res)) {
        return;
    }

    try {
        const client = await clientPromise;
        const db = client.db(process.env.MONGODB_DB_NAME || "baseminiappv2");

        const { action, currentUserWallet } = req.body;

        if (action === 'reset_and_seed') {
            // 1. Wipe Data
            await db.collection("league_registrations").deleteMany({});
            await db.collection("league_fixtures").deleteMany({});

            // 2. Reset Season
            await db.collection("season_config").updateOne(
                { id: "main_season" },
                {
                    $set: {
                        currentSeason: 1,
                        cycleStart: new Date(), // Starts NOW (Pre-Season)
                        registrationDurationDays: 1, // Short for testing
                        activeDurationDays: 3
                    }
                },
                { upsert: true }
            );

            // 3. Seed 8 Teams
            const teams = [
                { name: "Cyber United (YOU)", wallet: currentUserWallet || "0x1111111111111111111111111111111111111111", sport: "football" },
                { name: "Pixel FC", wallet: "0x2222222222222222222222222222222222222222", sport: "football" },
                { name: "Crypto City", wallet: "0x3333333333333333333333333333333333333333", sport: "football" },
                { name: "Meta Madrid", wallet: "0x4444444444444444444444444444444444444444", sport: "football" },
                { name: "Blockchain Bayern", wallet: "0x5555555555555555555555555555555555555555", sport: "football" },
                { name: "Token Tottenham", wallet: "0x6666666666666666666666666666666666666666", sport: "football" },
                { name: "DeFi Dortmund", wallet: "0x7777777777777777777777777777777777777777", sport: "football" },
                { name: "NFT Napoli", wallet: "0x8888888888888888888888888888888888888888", sport: "football" },
            ];

            const registrations = teams.map(t => ({
                wallet: t.wallet,
                sport: t.sport,
                team_name: t.name,
                players: [], // Dummy
                influencers: [], // Dummy
                season_id: 1,
                joined_at: new Date(),
                league_points: 0,
                wins: 0,
                draws: 0,
                losses: 0,
                goals_for: 0,
                goals_against: 0,
                matches_played: 0,
                total_rating: Math.floor(Math.random() * 20) + 70, // Random rating 70-90
                influencer_boost: 0
            }));

            await db.collection("league_registrations").insertMany(registrations);

            // 4. Generate Fixtures (Simple Round Robin - 1 Week)
            // Just generate Week 1 fixtures for now: 1v2, 3v4, 5v6, 7v8
            const fixtures = [];
            for (let i = 0; i < teams.length; i += 2) {
                fixtures.push({
                    season_id: 1,
                    week_num: 1,
                    home_owner: teams[i].wallet,
                    home_team_name: teams[i].name,
                    away_owner: teams[i + 1].wallet,
                    away_team_name: teams[i + 1].name,
                    status: 'pending', // or 'played' if we want to simulate some history
                    home_score: 0,
                    away_score: 0,
                    created_at: new Date()
                });
            }
            // Generate Week 2 fixtures as well: 1v3, 2v4... just shuffle slightly
            const shuffled = [...teams].sort(() => 0.5 - Math.random());
            for (let i = 0; i < shuffled.length; i += 2) {
                fixtures.push({
                    season_id: 1,
                    week_num: 2,
                    home_owner: shuffled[i].wallet,
                    home_team_name: shuffled[i].name,
                    away_owner: shuffled[i + 1].wallet,
                    away_team_name: shuffled[i + 1].name,
                    status: 'pending',
                    home_score: 0,
                    away_score: 0,
                    created_at: new Date()
                });
            }

            await db.collection("league_fixtures").insertMany(fixtures);

            return res.status(200).json({ success: true, message: "League Reset & Seeded (8 Teams, Season 1)" });
        }

        return res.status(400).json({ error: "Invalid action" });

    } catch (e) {
        console.error(e);
        return res.status(500).json({ error: "Failed to seed" });
    }
}
