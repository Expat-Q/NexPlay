const express = require('express');
const { getDatabase } = require('../../db/mongoConnection');

const router = express.Router();

// Submit a game score
router.post('/submit', async (req, res) => {
    try {
        let { team_id, player_wallet, score, enc_data, sport } = req.body;

        if (!player_wallet || score === undefined) {
            return res.status(400).json({ error: 'Missing required fields' });
        }

        const db = getDatabase();
        const gamesCollection = db.collection('arcade_games');
        const squadsCollection = db.collection('squads');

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
