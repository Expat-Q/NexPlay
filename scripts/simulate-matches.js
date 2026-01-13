import { MongoClient } from 'mongodb';
import dotenv from 'dotenv';
dotenv.config();

const MONGODB_URI = process.env.MONGODB_URI || "mongodb://localhost:27017";
const DB_NAME = process.env.MONGODB_DB_NAME || "baseminiappv2";

async function simulate() {
    const client = new MongoClient(MONGODB_URI);
    try {
        await client.connect();
        const db = client.db(DB_NAME);
        console.log("Connected to DB");

        // 1. Get Pending Week 1 Matches for Bots
        // Bots have wallets starting with '0x_user_' (from seed script)
        const matches = await db.collection("league_fixtures").find({
            week_num: 1,
            status: 'pending',
            home_owner: { $regex: /^0x_user_/ },
            away_owner: { $regex: /^0x_user_/ }
        }).toArray();

        console.log(`Found ${matches.length} pending bot matches for Week 1.`);

        for (const match of matches) {
            // Random scores for Checkers (approx 1000 - 1800)
            const homeScore = 800 + Math.floor(Math.random() * 1000); // 800 - 1800
            const awayScore = 800 + Math.floor(Math.random() * 1000);

            console.log(`Simulating: ${match.home_team_name} (${homeScore}) vs ${match.away_team_name} (${awayScore})`);

            // Update Match
            await db.collection("league_fixtures").updateOne(
                { _id: match._id },
                {
                    $set: {
                        status: 'completed',
                        home_score: homeScore,
                        away_score: awayScore,
                        home_status: 'played',
                        away_status: 'played',
                        completed_at: new Date()
                    }
                }
            );

            // Update Standings (Points)
            // Winner gets 3 pts, Draw 1 pt
            let homePts = 0;
            let awayPts = 0;
            if (homeScore > awayScore) { homePts = 3; }
            else if (awayScore > homeScore) { awayPts = 3; }
            else { homePts = 1; awayPts = 1; }

            // Update Home Team
            await db.collection("league_registrations").updateOne(
                { owner_wallet: match.home_owner },
                {
                    $inc: {
                        league_points: homePts,
                        matches_played: 1,
                        wins: homePts === 3 ? 1 : 0,
                        draws: homePts === 1 ? 1 : 0,
                        losses: homePts === 0 ? 1 : 0,
                        goals_for: homeScore,
                        goals_against: awayScore
                    }
                }
            );

            // Update Away Team
            await db.collection("league_registrations").updateOne(
                { owner_wallet: match.away_owner },
                {
                    $inc: {
                        league_points: awayPts,
                        matches_played: 1,
                        wins: awayPts === 3 ? 1 : 0,
                        draws: awayPts === 1 ? 1 : 0,
                        losses: awayPts === 0 ? 1 : 0,
                        goals_for: awayScore,
                        goals_against: homeScore
                    }
                }
            );
        }

        console.log("Simulation Complete.");

    } catch (e) {
        console.error(e);
    } finally {
        await client.close();
    }
}

simulate();
