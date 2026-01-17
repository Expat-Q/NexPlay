import { NextApiRequest, NextApiResponse } from 'next';
import clientPromise from '@/lib/mongodb';
import { getCurrentSeason } from '@/lib/season';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
    if (req.method !== 'POST') return res.status(405).end();

    try {
        const { matchId, score, wallet } = req.body;

        if (!matchId || score === undefined || !wallet) {
            return res.status(400).json({ error: 'Missing required fields' });
        }

        const client = await clientPromise;
        const db = client.db(process.env.MONGODB_DB_NAME || "baseminiappv2");

        // 0. Check Season Status
        const { getSeasonStatus } = require('@/lib/season');
        const status = await getSeasonStatus();

        if (!status.leagueActive) {
            return res.status(403).json({ error: 'League is currently in Pre-Season. Matches do not count yet!' });
        }

        // 1. Find Fixture
        const fixture = await db.collection("league_fixtures").findOne({ id: matchId });

        if (!fixture) {
            return res.status(404).json({ error: 'Match not found' });
        }

        if (fixture.status === 'completed') {
            return res.status(400).json({ error: 'Match already completed' });
        }

        // 2. Determine Home/Away
        const isHome = fixture.home_owner.toLowerCase() === wallet.toLowerCase();
        const isAway = fixture.away_owner.toLowerCase() === wallet.toLowerCase();

        if (!isHome && !isAway) {
            return res.status(403).json({ error: 'Not a participant in this match' });
        }

        // 3. Squad Strength Multiplier
        // Fetch registration to get total_rating
        const registration = await db.collection("league_registrations").findOne({
            wallet: wallet.toLowerCase(),
            season_id: fixture.season_id
        });

        const squadStrength = registration?.total_rating || 0;
        // Formula: 1 + (Strength / 200). e.g. 100 Strength = 1.5x Multiplier.
        const multiplier = 1 + (squadStrength / 200);
        const finalScore = Math.round(score * multiplier);

        console.log(`[Score] Wallet: ${wallet}, Raw: ${score}, Strength: ${squadStrength}, Mult: ${multiplier.toFixed(2)}, Final: ${finalScore}`);

        // 4. Update Score
        const updateField = isHome ? { home_score: finalScore, home_status: 'played', home_played: true } : { away_score: finalScore, away_status: 'played', away_played: true };

        await db.collection("league_fixtures").updateOne(
            { id: matchId },
            { $set: updateField }
        );

        // --- BOT AUTO-PLAY LOGIC ---
        const opponentWallet = isHome ? fixture.away_owner : fixture.home_owner;
        const opponentReg = await db.collection("league_registrations").findOne({ wallet: opponentWallet, season_id: fixture.season_id });

        if (opponentReg && opponentReg.is_bot) {
            console.log(`[League] Auto-playing bot: ${opponentWallet}`);
            const botScore = Math.floor(Math.random() * 2500) + 1500;
            const botUpdate = isHome
                ? { away_score: botScore, away_status: 'played', away_played: true }
                : { home_score: botScore, home_status: 'played', home_played: true };

            await db.collection("league_fixtures").updateOne(
                { id: matchId },
                { $set: botUpdate }
            );
        }

        // 4. Check if Match Complete (Both Played)
        const updatedFixture = await db.collection("league_fixtures").findOne({ id: matchId });

        const isHomeDone = updatedFixture?.home_status === 'played' || updatedFixture?.home_played;
        const isAwayDone = updatedFixture?.away_status === 'played' || updatedFixture?.away_played;

        if (updatedFixture && isHomeDone && isAwayDone) {
            // Determine Winner
            let winnerWallet = null;
            let homePoints = 0;
            let awayPoints = 0;

            if (updatedFixture.home_score > updatedFixture.away_score) {
                winnerWallet = updatedFixture.home_owner;
                homePoints = 20;
                awayPoints = -3;
            } else if (updatedFixture.away_score > updatedFixture.home_score) {
                winnerWallet = updatedFixture.away_owner;
                homePoints = -3;
                awayPoints = 20;
            } else {
                // Draw
                homePoints = 10;
                awayPoints = 10;
            }

            await db.collection("league_fixtures").updateOne(
                { id: matchId },
                { $set: { status: 'completed', winner_wallet: winnerWallet } }
            );

            // Update League Table (Points)
            const seasonId = updatedFixture.season_id;

            // Home Stats
            await db.collection("league_registrations").updateOne(
                { wallet: updatedFixture.home_owner, season_id: seasonId },
                {
                    $inc: {
                        league_points: homePoints,
                        matches_played: 1,
                        wins: homePoints === 20 ? 1 : 0,
                        losses: homePoints === -3 ? 1 : 0,
                        draws: homePoints === 10 ? 1 : 0,
                        goals_for: updatedFixture.home_score,
                        goals_against: updatedFixture.away_score
                    }
                }
            );

            // Away Stats
            await db.collection("league_registrations").updateOne(
                { wallet: updatedFixture.away_owner, season_id: seasonId },
                {
                    $inc: {
                        league_points: awayPoints,
                        matches_played: 1,
                        wins: awayPoints === 20 ? 1 : 0,
                        losses: awayPoints === -3 ? 1 : 0,
                        draws: awayPoints === 10 ? 1 : 0,
                        goals_for: updatedFixture.away_score,
                        goals_against: updatedFixture.home_score
                    }
                }
            );
        }

        return res.status(200).json({ success: true, message: 'Score submitted' });

    } catch (error) {
        console.error("League Submit Error:", error);
        return res.status(500).json({ error: 'Internal server error' });
    }
}
