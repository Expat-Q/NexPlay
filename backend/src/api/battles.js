const express = require('express');
const { query } = require('../db/connection');

const router = express.Router();

// Get active battles
router.get('/', async (req, res) => {
    try {
        const { limit = 20, offset = 0 } = req.query;

        // In a real implementation, you would join with squads table to get names
        const queryText = `
      SELECT b.*, 
             s1.team_name as squad1_name, s1.score as squad1_score,
             s2.team_name as squad2_name, s2.score as squad2_score
      FROM battles b
      JOIN squads s1 ON b.squad1_id = s1.team_id
      JOIN squads s2 ON b.squad2_id = s2.team_id
      WHERE b.status = 'active'
      ORDER BY b.end_time ASC
      LIMIT $1 OFFSET $2
    `;

        // Mock response for now if DB not set up
        // const result = await query(queryText, [limit, offset]);
        // res.json({ battles: result.rows });

        res.json({ battles: [] }); // Empty for now
    } catch (error) {
        console.error('Error fetching battles:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

// Create a battle
router.post('/', async (req, res) => {
    try {
        const { squad1_id, squad2_id, creator_wallet } = req.body;

        // Check if squads exist and are valid for battle
        // ...

        const endTime = new Date(Date.now() + 24 * 60 * 60 * 1000); // 24 hours from now

        const insertQuery = `
      INSERT INTO battles (squad1_id, squad2_id, creator_wallet, start_time, end_time, status)
      VALUES ($1, $2, $3, NOW(), $4, 'active')
      RETURNING *
    `;

        // await query(insertQuery, [squad1_id, squad2_id, creator_wallet, endTime]);

        res.status(201).json({ message: "Battle created" });
    } catch (error) {
        console.error('Error creating battle:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

// Join a battle
router.post('/join', async (req, res) => {
    try {
        const { battle_id, player_wallet } = req.body;
        // In a real implementation with DB:
        // 1. UPDATE battles SET player2_wallet = $1, status = 'active', start_time = NOW() WHERE id = $2 AND status = 'pending'

        // Mocking success for now as we don't have the full DB schema/migration for PvP
        console.log(`[Backend] Player ${player_wallet} joining battle ${battle_id}`);

        // Return a mock active battle structure
        res.json({
            battle: {
                id: battle_id,
                status: 'ACTIVE',
                startTime: Date.now(),
                player2: { address: player_wallet }
            }
        });
    } catch (error) {
        console.error('Error joining battle:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

// Submit Game Score (Generic/Battle)
// Note: This matches the src/pages/api/games/submit.ts logic but adapting to Express
router.post('/submit-score', async (req, res) => { // frontend calls /api/games/submit usually, but here we might need a specific route or mount it in main app
    // Wait, backendApi.ts calls `${BACKEND_API_URL}/api/games/submit`
    // I need to check if there is a games.js router or if I should put it here.
    // If backendApi calls /api/games/submit, I need to find where /api/games is mounted.
    // For now, I'll put it here but the path might be wrong if this file is mounted at /api/battles.
    // I will double check index.js
});

// Vote on a battle
router.post('/vote', async (req, res) => {
    // Logic to register a vote for squad1 or squad2
});

module.exports = router;
