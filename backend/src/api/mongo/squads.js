const express = require('express');
const { getDatabase } = require('../../db/mongoConnection');
const { verifyTransaction } = require('../../utils/paymentVerifier');

const router = express.Router();

// Fees (Hardcoded to match frontend contract constants)
const FEES = {
  CREATE_ETH: "0.00015",
  CREATE_USDC: "0.5",
  VOTE_ETH: "0.00035",
  VOTE_USDC: "1.0"
};

// Save a squad draft
router.post('/', async (req, res) => {
  // ... existing code ...
  try {
    const { team_id, owner_wallet, team_name, sport, players, metadata_cid } = req.body;
    // ... (rest of save draft code is unchanged, no payment here) ...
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

    await squadsCollection.replaceOne(
      { team_id },
      squadData,
      { upsert: true }
    );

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
    const { tx_hash, block_number, payment_method } = req.body; // payment_method: 'ETH' | 'USDC'

    if (!tx_hash || !block_number) {
      return res.status(400).json({ error: 'Missing transaction hash or block number' });
    }

    // Default to ETH if not specified (backward compatibility)
    const isUSDC = payment_method === 'USDC';
    const expectedAmount = isUSDC ? FEES.CREATE_USDC : FEES.CREATE_ETH;

    // SECURITY: Verify Payment On-Chain
    const verification = await verifyTransaction(tx_hash, expectedAmount, isUSDC);
    if (!verification.valid) {
      console.warn(`[Security] Invalid Squad Creation Payment (${isUSDC ? 'USDC' : 'ETH'}): ${team_id}`, verification.error);
      return res.status(400).json({ error: `Payment verification failed: ${verification.error}` });
    }

    const db = getDatabase();
    const squadsCollection = db.collection('squads');

    // Check if TX hash was already used (Replay Protection)
    const usedTx = await squadsCollection.findOne({ published_tx: tx_hash });
    if (usedTx) {
      return res.status(400).json({ error: 'Transaction hash already used' });
    }

    // Update squad as published
    const result = await squadsCollection.updateOne(
      { team_id },
      {
        $set: {
          published: true,
          published_tx: tx_hash,
          published_block: block_number,
          payment_method: isUSDC ? 'USDC' : 'ETH', // Store check
          updated_at: new Date()
        }
      }
    );

    if (result.matchedCount === 0) {
      return res.status(404).json({ error: 'Squad not found' });
    }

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

    // Default to ETH if not specified
    const isUSDC = req.body.payment_method === 'USDC';
    const expectedAmount = isUSDC ? FEES.VOTE_USDC : FEES.VOTE_ETH;

    // SECURITY: Verify Payment On-Chain (Vote Fee)
    const verification = await verifyTransaction(tx_hash, expectedAmount, isUSDC);
    if (!verification.valid) {
      console.warn(`[Security] Invalid Vote Payment (${isUSDC ? 'USDC' : 'ETH'}): ${voter_wallet} -> ${team_id}`, verification.error);
      return res.status(400).json({ error: `Payment verification failed: ${verification.error}` });
    }

    // Replay Protection is handled by unique index on tx_hash in votes collection usually, 
    // but explicit check is safer:
    const usedTx = await votesCollection.findOne({ tx_hash });
    if (usedTx) {
      return res.status(400).json({ error: 'Transaction hash already used' });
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

    // ... insert logic ...
    try {
      const result = await votesCollection.insertOne(voteData);

      // Mark pending transaction as resolved
      await pendingTxCollection.updateOne(
        { tx_hash, resolved: false },
        { $set: { resolved: true, success: true } }
      );

      // Update Squad Score and Vote Count
      const squadsCollection = db.collection('squads');

      // NEW LOGIC (Recalculate Multiplier)
      // We must increment generic count, but `squads/vote.ts` did complicated logic.
      // Wait, `squads/vote.ts` is the frontend one?
      // No, `squads.js` (this file) handles the POST request.

      // Re-implement multiplier logic here?
      // Step 4771/4796 showed logic for Users, but `squads.js` line 145 just did `$inc: { vote_count: 1, score: 100 }`.
      // This is the OLD logic. I need to update it to matches the New Spec (Multiplier).

      const squad = await squadsCollection.findOne({ team_id });
      if (squad) {
        const newVotes = (squad.vote_count || 0) + 1;
        const strength = squad.team_strength || 0;
        const arcade = squad.arcade_score || 0;
        const multiplier = 1.0 + (newVotes * 0.1);
        const newScore = Math.round((strength + arcade) * multiplier);

        await squadsCollection.updateOne(
          { team_id },
          {
            $set: {
              vote_count: newVotes,
              score: newScore
            }
          }
        );
      }

      res.status(201).json({ vote: { _id: result.insertedId, ...voteData } });
    } catch (duplicateError) {
      if (duplicateError.code === 11000) {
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