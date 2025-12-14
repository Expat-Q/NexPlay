const express = require('express');
const { query } = require('../db/connection');

const router = express.Router();

// Get leaderboard
router.get('/', async (req, res) => {
  try {
    const { limit = 50, offset = 0 } = req.query;
    
    const queryText = `
      SELECT team_id, owner_wallet, team_name, votes_count, team_strength, score, rank
      FROM leaderboard
      ORDER BY rank ASC
      LIMIT $1 OFFSET $2
    `;
    
    const result = await query(queryText, [limit, offset]);
    const leaderboard = result.rows;
    
    res.json({ leaderboard });
  } catch (error) {
    console.error('Error fetching leaderboard:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get leaderboard stats
router.get('/stats', async (req, res) => {
  try {
    // Get total squads count
    const squadsQuery = 'SELECT COUNT(*) as total_squads FROM squads WHERE published = true';
    const squadsResult = await query(squadsQuery);
    const totalSquads = parseInt(squadsResult.rows[0].total_squads);
    
    // Get total votes count
    const votesQuery = 'SELECT COUNT(*) as total_votes FROM votes';
    const votesResult = await query(votesQuery);
    const totalVotes = parseInt(votesResult.rows[0].total_votes);
    
    // Get total users count
    const usersQuery = 'SELECT COUNT(*) as total_users FROM users';
    const usersResult = await query(usersQuery);
    const totalUsers = parseInt(usersResult.rows[0].total_users);
    
    res.json({
      totalSquads,
      totalVotes,
      totalUsers
    });
  } catch (error) {
    console.error('Error fetching leaderboard stats:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

module.exports = router;