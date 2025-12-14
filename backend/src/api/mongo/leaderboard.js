const express = require('express');
const { getDatabase } = require('../../db/mongoConnection');

const router = express.Router();

// Get leaderboard
router.get('/', async (req, res) => {
  try {
    const { limit = 50, offset = 0 } = req.query;
    
    const db = getDatabase();
    const squadsCollection = db.collection('squads');
    const usersCollection = db.collection('users');
    const votesCollection = db.collection('votes');
    
    // Find published squads and calculate vote counts
    const squads = await squadsCollection
      .find({ published: true })
      .sort({ created_at: -1 })
      .skip(parseInt(offset))
      .limit(parseInt(limit))
      .toArray();
    
    // Calculate vote counts and enrich data
    const leaderboard = [];
    for (const squad of squads) {
      // Get vote count for this squad
      const voteCount = await votesCollection.countDocuments({ team_id: squad.team_id });
      
      // Get owner username
      const owner = await usersCollection.findOne({ wallet: squad.owner_wallet });
      
      // Add to leaderboard array
      leaderboard.push({
        team_id: squad.team_id,
        owner_wallet: squad.owner_wallet,
        team_name: squad.team_name,
        votes_count: voteCount,
        team_strength: squad.team_strength || 0,
        // Simple scoring algorithm: votes * 10 + strength
        score: (voteCount * 10) + (squad.team_strength || 0),
        owner_username: owner ? owner.username : null
      });
    }
    
    // Sort by score descending and add ranks
    leaderboard.sort((a, b) => b.score - a.score);
    leaderboard.forEach((entry, index) => {
      entry.rank = index + 1;
    });
    
    res.json({ leaderboard });
  } catch (error) {
    console.error('Error fetching leaderboard:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get leaderboard stats
router.get('/stats', async (req, res) => {
  try {
    const db = getDatabase();
    const squadsCollection = db.collection('squads');
    const usersCollection = db.collection('users');
    const votesCollection = db.collection('votes');
    
    // Get total squads count
    const totalSquads = await squadsCollection.countDocuments({ published: true });
    
    // Get total votes count
    const totalVotes = await votesCollection.countDocuments({});
    
    // Get total users count
    const totalUsers = await usersCollection.countDocuments({});
    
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