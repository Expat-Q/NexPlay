const express = require('express');
const { getDatabase } = require('../../db/mongoConnection');

const router = express.Router();

// Save a squad draft
router.post('/', async (req, res) => {
  try {
    const { team_id, owner_wallet, team_name, sport, players, metadata_cid } = req.body;

    if (!team_id || !owner_wallet || !team_name || !sport) {
      return res.status(400).json({ error: 'Missing required fields' });
    }

    const db = getDatabase();
    const squadsCollection = db.collection('squads');

    // Check if user already has a squad for this sport
    const existingSquad = await squadsCollection.findOne({
      owner_wallet: owner_wallet.toLowerCase(),
      sport
    });

    if (existingSquad && existingSquad.team_id !== team_id) {
      return res.status(400).json({ error: `You already have a ${sport} squad. You can only create one squad per sport.` });
    }

    // Insert or update squad
    const squadData = {
      team_id,
      owner_wallet: owner_wallet.toLowerCase(),
      team_name,
      sport,
      players: players || [],
      team_strength: req.body.team_strength || 0,
      metadata_cid,
      published: false,
      created_at: new Date(),
      updated_at: new Date()
    };

    const result = await squadsCollection.replaceOne(
      { team_id },
      squadData,
      { upsert: true }
    );

    // Get the inserted/updated document
    const squad = await squadsCollection.findOne({ team_id });

    res.status(201).json({ squad });
  } catch (error) {
    console.error('Error saving squad:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Publish a squad
router.post('/publish/:team_id', async (req, res) => {
  try {
    const { team_id } = req.params;
    const { tx_hash, block_number } = req.body;

    if (!tx_hash || !block_number) {
      return res.status(400).json({ error: 'Missing transaction hash or block number' });
    }

    const db = getDatabase();
    const squadsCollection = db.collection('squads');

    // Update squad as published
    const result = await squadsCollection.updateOne(
      { team_id },
      {
        $set: {
          published: true,
          published_tx: tx_hash,
          published_block: block_number,
          updated_at: new Date()
        }
      }
    );

    if (result.matchedCount === 0) {
      return res.status(404).json({ error: 'Squad not found' });
    }

    // Get the updated document
    const squad = await squadsCollection.findOne({ team_id });

    res.json({ squad });
  } catch (error) {
    console.error('Error publishing squad:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Vote for a squad
router.post('/vote', async (req, res) => {
  try {
    const { team_id, voter_wallet, amount_wei, tx_hash, block_number } = req.body;

    if (!team_id || !voter_wallet || !amount_wei || !tx_hash || !block_number) {
      return res.status(400).json({ error: 'Missing required fields' });
    }

    const db = getDatabase();
    const votesCollection = db.collection('votes');
    const pendingTxCollection = db.collection('pending_tx');

    // Check if user has already voted for this specific squad
    const existingVote = await votesCollection.findOne({
      voter_wallet: voter_wallet.toLowerCase(),
      team_id: team_id
    });

    if (existingVote) {
      return res.status(400).json({ error: 'You have already voted for this squad.' });
    }

    // Insert vote record
    const voteData = {
      tx_hash,
      voter_wallet: voter_wallet.toLowerCase(),
      team_id,
      amount_wei,
      block_number,
      timestamp: new Date()
    };

    // Use insertOne with duplicate key handling
    try {
      const result = await votesCollection.insertOne(voteData);

      // Mark pending transaction as resolved if it exists
      await pendingTxCollection.updateOne(
        { tx_hash, resolved: false },
        { $set: { resolved: true, success: true } }
      );

      // Update Squad Score and Vote Count
      const squadsCollection = db.collection('squads');
      await squadsCollection.updateOne(
        { team_id },
        { $inc: { vote_count: 1, score: 100 } }
      );

      res.status(201).json({ vote: { _id: result.insertedId, ...voteData } });
    } catch (duplicateError) {
      // If vote was already recorded, return success
      if (duplicateError.code === 11000) { // Duplicate key error
        return res.json({ message: 'Vote already recorded' });
      }
      throw duplicateError;
    }
  } catch (error) {
    console.error('Error recording vote:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get a specific squad
router.get('/:team_id', async (req, res) => {
  try {
    const { team_id } = req.params;

    const db = getDatabase();
    const squadsCollection = db.collection('squads');
    const usersCollection = db.collection('users');

    const squad = await squadsCollection.findOne({ team_id });

    if (!squad) {
      return res.status(404).json({ error: 'Squad not found' });
    }

    // Get owner username
    const owner = await usersCollection.findOne({ wallet: squad.owner_wallet });
    squad.owner_username = owner ? owner.username : null;

    res.json({ squad });
  } catch (error) {
    console.error('Error fetching squad:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get all squads (with pagination)
router.get('/', async (req, res) => {
  try {
    const { limit = 20, offset = 0, published = true } = req.query;

    const db = getDatabase();
    const squadsCollection = db.collection('squads');
    const usersCollection = db.collection('users');
    const votesCollection = db.collection('votes');

    // Find squads with pagination
    const squads = await squadsCollection
      .find({ published: published === 'true' })
      .sort({ created_at: -1 })
      .skip(parseInt(offset))
      .limit(parseInt(limit))
      .toArray();

    // Enrich squads with owner usernames and vote counts
    for (const squad of squads) {
      // Get owner username
      const owner = await usersCollection.findOne({ wallet: squad.owner_wallet });
      squad.owner_username = owner ? owner.username : null;

      // Get vote count
      const voteCount = await votesCollection.countDocuments({ team_id: squad.team_id });
      squad.vote_count = voteCount;
    }

    res.json({ squads });
  } catch (error) {
    console.error('Error fetching squads:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get squads by owner
router.get('/owner/:wallet', async (req, res) => {
  try {
    const { wallet } = req.params;
    const { limit = 20, offset = 0 } = req.query;

    const db = getDatabase();
    const squadsCollection = db.collection('squads');
    const usersCollection = db.collection('users');
    const votesCollection = db.collection('votes');

    // Find squads by owner with pagination
    const squads = await squadsCollection
      .find({ owner_wallet: wallet.toLowerCase() })
      .sort({ created_at: -1 })
      .skip(parseInt(offset))
      .limit(parseInt(limit))
      .toArray();

    // Enrich squads with owner usernames and vote counts
    for (const squad of squads) {
      // Get owner username
      const owner = await usersCollection.findOne({ wallet: squad.owner_wallet });
      squad.owner_username = owner ? owner.username : null;

      // Get vote count
      const voteCount = await votesCollection.countDocuments({ team_id: squad.team_id });
      squad.vote_count = voteCount;
    }

    res.json({ squads });
  } catch (error) {
    console.error('Error fetching squads by owner:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get global stats
router.get('/stats', async (req, res) => {
  try {
    const db = getDatabase();
    const squadsCollection = db.collection('squads');
    const usersCollection = db.collection('users');

    const totalSquads = await squadsCollection.countDocuments({ published: true });
    // Assuming players are stored in squads, otherwise need a players collection or aggregate
    // For now, let's just count total users as "Players Added" proxy or look at users collection?
    // The UI says "Players Added", which typically means players in squads.
    // Let's use an aggregation to count total players in all published squads.
    const playersAggregation = await squadsCollection.aggregate([
      { $match: { published: true } },
      { $project: { playerCount: { $size: "$players" } } },
      { $group: { _id: null, totalPlayers: { $sum: "$playerCount" } } }
    ]).toArray();

    const totalPlayers = playersAggregation.length > 0 ? playersAggregation[0].totalPlayers : 0;

    res.json({
      totalSquads,
      totalPlayers
    });
  } catch (error) {
    console.error('Error fetching stats:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

module.exports = router;