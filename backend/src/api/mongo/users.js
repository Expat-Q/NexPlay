const express = require('express');
const { getDatabase } = require('../../db/mongoConnection');

const router = express.Router();

// Register a new user
router.post('/register', async (req, res) => {
  try {
    const { wallet, username } = req.body;
    
    if (!wallet) {
      return res.status(400).json({ error: 'Wallet address is required' });
    }
    
    const db = getDatabase();
    const usersCollection = db.collection('users');
    
    // Insert or update user
    const result = await usersCollection.updateOne(
      { wallet: wallet.toLowerCase() },
      {
        $set: {
          wallet: wallet.toLowerCase(),
          username: username || null,
          updated_at: new Date()
        },
        $setOnInsert: {
          created_at: new Date(),
          last_seen: new Date()
        }
      },
      { upsert: true, returnDocument: 'after' }
    );
    
    // Get the updated/inserted document
    const user = await usersCollection.findOne({ wallet: wallet.toLowerCase() });
    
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
    
    const db = getDatabase();
    const usersCollection = db.collection('users');
    const squadsCollection = db.collection('squads');
    const votesCollection = db.collection('votes');
    
    // Get user details
    const user = await usersCollection.findOne({ wallet: wallet.toLowerCase() });
    
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }
    
    // Update last seen
    await usersCollection.updateOne(
      { wallet: wallet.toLowerCase() },
      { $set: { last_seen: new Date() } }
    );
    
    // Get user's squads
    const squads = await squadsCollection.find({ owner_wallet: wallet.toLowerCase() })
      .sort({ created_at: -1 })
      .toArray();
    
    // Get user's votes
    const totalVotes = await votesCollection.countDocuments({ voter_wallet: wallet.toLowerCase() });
    
    // Get votes received by user's squads
    const userSquadIds = squads.map(squad => squad.team_id);
    const votesReceived = userSquadIds.length > 0 
      ? await votesCollection.countDocuments({ team_id: { $in: userSquadIds } })
      : 0;
    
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