import { NextApiRequest, NextApiResponse } from 'next';
import clientPromise from '@/lib/mongodb';
import { getCurrentSeason } from '@/lib/season';

// Helper to generate random squad name
const ADJECTIVES = ['Atomic', 'Cosmic', 'Digital', 'Electric', 'Furious', 'Galactic', 'Hyper', 'Iron', 'Jade', 'Kinetic'];
const NOUNS = ['Avengers', 'Blasters', 'Crushers', 'Dragons', 'Eagles', 'Falcons', 'Gladiators', 'Hunters', 'Invaders', 'Jaguars'];

const generateSquadName = () => {
    const adj = ADJECTIVES[Math.floor(Math.random() * ADJECTIVES.length)];
    const noun = NOUNS[Math.floor(Math.random() * NOUNS.length)];
    return `${adj} ${noun}`;
};

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
    // Admin only check (omitted for speed in dev simulation)
    // if (req.query.secret !== process.env.ADMIN_SECRET) ...

    try {
        const client = await clientPromise;
        const db = client.db(process.env.MONGODB_DB_NAME || "baseminiappv2");

        const currentSeason = await getCurrentSeason();
        const seasonId = currentSeason;

        // 1. Clear Existing Data (Optional - specific to Simulation request)
        await db.collection("league_registrations").deleteMany({ season_id: seasonId, is_bot: true });
        await db.collection("league_fixtures").deleteMany({ season_id: seasonId, is_simulation: true });

        // 2. Create 20 Bots
        const bots = [];
        for (let i = 0; i < 20; i++) {
            bots.push({
                wallet: `0xbot${i}${Date.now().toString().slice(-6)}`,
                sport: 'football',
                team_name: generateSquadName(),
                players: [],
                influencers: [],
                season_id: seasonId,
                joined_at: new Date(),
                league_points: 0, // Wins * 20
                wins: 0,
                draws: 0,
                losses: 0,
                matches_played: 0,
                is_bot: true
            });
        }

        await db.collection("league_registrations").insertMany(bots);

        // 3. Generate Fixtures (Everyone plays everyone? No, (N-1)/3 matches/week)
        // Week 1, 2, 3.
        // Simplified Logic: Pair them up randomly for 3 weeks.

        const allSquads = await db.collection("league_registrations").find({ season_id: seasonId }).toArray();
        const fixtures = [];

        for (let week = 1; week <= 3; week++) {
            // Shuffle
            const shuffled = [...allSquads].sort(() => 0.5 - Math.random());

            // Create Pairs
            for (let i = 0; i < shuffled.length; i += 2) {
                if (i + 1 < shuffled.length) {
                    const home = shuffled[i];
                    const away = shuffled[i + 1];

                    fixtures.push({
                        id: `sim-w${week}-${home._id}-${away._id}`,
                        season_id: seasonId,
                        week_num: week, // 1=Checkers, 2=Word, 3=Ludo
                        home_owner: home.wallet,
                        home_team_name: home.team_name,
                        away_owner: away.wallet,
                        away_team_name: away.team_name,
                        status: 'pending', // or 'played' if we simulate immediately? 
                        game_type: week === 1 ? 'checkers' : week === 2 ? 'word-connect' : 'connect4',
                        is_simulation: true,
                        deadline: new Date(Date.now() + 6 * 60 * 60 * 1000) // 6 Hours from now
                    });
                }
            }
        }

        await db.collection("league_fixtures").insertMany(fixtures);

        // 4. Simulate Matches (Optional - If 'play=true' query param)
        // If user wants to see standings update, we should play a few matches.
        if (req.query.play === 'true') {
            const matchesToPlay = fixtures.filter(f => f.week_num === 1); // Simulate Week 1
            for (const match of matchesToPlay) {
                // Random Result
                const homeWin = Math.random() > 0.5;
                const points = homeWin ? 20 : -3;
                const loserPoints = homeWin ? -3 : 20;

                // Update Fixture
                await db.collection("league_fixtures").updateOne(
                    { id: match.id },
                    {
                        $set: {
                            status: 'completed',
                            home_score: homeWin ? 2 : 0,
                            away_score: homeWin ? 0 : 2,
                            winner_wallet: homeWin ? match.home_owner : match.away_owner
                        }
                    }
                );

                // Update Standings
                await db.collection("league_registrations").updateOne(
                    { wallet: match.home_owner },
                    { $inc: { league_points: homeWin ? 20 : -3, wins: homeWin ? 1 : 0, losses: homeWin ? 0 : 1, matches_played: 1 } }
                );
                await db.collection("league_registrations").updateOne(
                    { wallet: match.away_owner },
                    { $inc: { league_points: loserPoints, wins: homeWin ? 0 : 1, losses: homeWin ? 1 : 0, matches_played: 1 } }
                );
            }
        }

        return res.status(200).json({
            success: true,
            message: `Created 20 Bots and ${fixtures.length} Fixtures.`,
            simulated: req.query.play === 'true'
        });

    } catch (error) {
        console.error("League Seed Error:", error);
        return res.status(500).json({ error: 'Internal server error' });
    }
}
