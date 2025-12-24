const express = require('express');
const { getDatabase } = require('../../db/mongoConnection');

const router = express.Router();

// Submit a game score
router.post('/submit', async (req, res) => {
    try {
        let { team_id, player_wallet, score, enc_data, sport } = req.body;

        if (score === undefined) {
            return res.status(400).json({ error: 'Missing required fields' });
        }

        const db = getDatabase();
        const gamesCollection = db.collection('arcade_games');
        const squadsCollection = db.collection('squads');
        const battlesCollection = db.collection('battles');

        // Handle battle-specific logic if battleId is provided
        if (req.body.battleId) {
            const battleId = req.body.battleId;
            const battle = await battlesCollection.findOne({ battle_id: battleId });

            if (battle) {
                // Check if player is participant
                const isP1 = battle.creator_wallet === player_wallet.toLowerCase();
                const isP2 = battle.opponent_wallet === player_wallet.toLowerCase();

                if (isP1 || isP2) {
                    // Update player score in battle
                    const updateField = isP1 ? 'player1_score' : 'player2_score';
                    const updates = { [updateField]: parseFloat(score) };

                    // Check if BOTH have played (score > 0) to finish game
                    // We need to re-fetch or use current knowledge. 
                    // Since we are updating one, we check the OTHER.
                    const otherScore = isP1 ? battle.player2_score : battle.player1_score;

                    // If other player has already scored (and assuming score > 0 means played)
                    if (otherScore !== undefined && otherScore !== null) {
                        updates.status = 'completed';
                        updates.ended_at = new Date();

                        const p1Score = isP1 ? parseFloat(score) : otherScore;
                        const p2Score = isP1 ? otherScore : parseFloat(score);


                        if (p1Score > p2Score) {
                            updates.winner_wallet = battle.creator_wallet;
                        } else if (p2Score > p1Score) {
                            updates.winner_wallet = battle.opponent_wallet;
                        } else {
                            updates.winner_wallet = 'draw';
                        }

                        // AWARD WINNER
                        if (updates.winner_wallet && updates.winner_wallet !== 'draw') {
                            const usersCollection = db.collection('users');
                            await usersCollection.updateOne(
                                { wallet: updates.winner_wallet },
                                {
                                    $inc: {
                                        "stats.games_won": 1,
                                        xp_balance: 20 // Bonus for winning battle
                                    }
                                }
                            );
                        }
                    }

                    await battlesCollection.updateOne(
                        { battle_id: battleId },
                        { $set: updates }
                    );
                }
            }
        }

        // Auto-attribute squad if missing or generic
        if (!team_id || team_id === 'arcade_multiplier') {
            // 1. Try to find squad for this specific sport
            let squad = await squadsCollection.findOne({
                owner_wallet: player_wallet.toLowerCase(),
                sport: sport
            });

            // 2. If not found, find ANY squad owned by user (to apply multiplier somewhere)
            if (!squad) {
                squad = await squadsCollection.findOne({ owner_wallet: player_wallet.toLowerCase() });
            }

            if (squad) {
                team_id = squad.team_id;
            } else {
                // User has no squads at all. We can still save the score but it won't multiply anything yet.
                team_id = 'no_squad';
            }
        }

        // Insert game record
        const gameData = {
            team_id,
            player_wallet: player_wallet.toLowerCase(),
            score: parseFloat(score),
            sport: sport || 'unknown',
            game_type: req.body.game_type || sport || 'unknown',
            enc_data: enc_data || '',
            created_at: new Date()
        };

        // AWARD XP FOR ARCADE (Non-Battle)
        // If it's a battle, the winner gets XP in the logic above. 
        // But we should also award a small amount for playing or practice?
        // Let's award 10 XP for any submitted game validation to encourage play.
        if (!req.body.battleId) {
            const usersCollection = db.collection('users');
            await usersCollection.updateOne(
                { wallet: player_wallet.toLowerCase() },
                { $inc: { xp_balance: 10 } }
            );
        }

        const result = await gamesCollection.insertOne(gameData);

        res.status(201).json({ success: true, game: { _id: result.insertedId, ...gameData } });
    } catch (error) {
        console.error('Error submitting game score:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

// Get game stats for a squad
router.get('/squad/:team_id', async (req, res) => {
    try {
        const { team_id } = req.params;
        const db = getDatabase();
        const gamesCollection = db.collection('arcade_games');

        // Aggregate stats
        const stats = await gamesCollection.aggregate([
            { $match: { team_id } },
            {
                $group: {
                    _id: null,
                    totalGames: { $sum: 1 },
                    maxScore: { $max: "$score" },
                    avgScore: { $avg: "$score" }
                }
            }
        ]).toArray();

        res.json({ stats: stats[0] || { totalGames: 0, maxScore: 0, avgScore: 0 } });
    } catch (error) {
        console.error('Error fetching game stats:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

module.exports = router;
