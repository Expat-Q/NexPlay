const express = require('express');
const memoryStore = require('../../db/memoryStore');

const router = express.Router();

// Register a new user
router.post('/register', async (req, res) => {
  try {
    const { wallet, username } = req.body;
    
    if (!wallet) {
      return res.status(400).json({ error: 'Wallet address is required' });
    }
    
    // Insert or update user
    const user = memoryStore.upsertUser(wallet, { username });
    
    res.status(201).json({ user });
  } catch (error) {
    console.error('Error registering user:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get user profile
router.get('/:wallet', async (req, res) => {
  try {
    const { wallet } = req.params;
    
    // Get user details
    const user = memoryStore.getUser(wallet);
    
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }
    
    // Update last seen
    memoryStore.upsertUser(wallet, { last_seen: new Date() });
    
    // Get user's squads
    const squads = memoryStore.getSquadsByOwner(wallet);
    
    // Get user's votes
    const userVotes = memoryStore.getVotesByVoter(wallet);
    const totalVotes = userVotes.length;
    
    // Get votes received by user's squads
    let votesReceived = 0;
    squads.forEach(squad => {
      const squadVotes = memoryStore.getVotesByTeamId(squad.team_id);
      votesReceived += squadVotes.length;
    });
    
    res.json({
      user,
      squads,
      stats: {
        totalVotes,
        votesReceived
      }
    });
  } catch (error) {
    console.error('Error fetching user profile:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

module.exports = router;