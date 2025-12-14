const express = require('express');
const { query } = require('../db/connection');

const router = express.Router();

// Save a squad draft
router.post('/', async (req, res) => {
  try {
    const { team_id, owner_wallet, team_name, sport, players, metadata_cid } = req.body;
    
    if (!team_id || !owner_wallet || !team_name || !sport) {
      return res.status(400).json({ error: 'Missing required fields' });
    }
    
    // Insert or update squad
    const insertQuery = `
      INSERT INTO squads (
        team_id, owner_wallet, team_name, sport, players, metadata_cid, published, created_at, updated_at
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, NOW(), NOW())
      ON CONFLICT (team_id) 
      DO UPDATE SET 
        owner_wallet = EXCLUDED.owner_wallet,
        team_name = EXCLUDED.team_name,
        sport = EXCLUDED.sport,
        players = EXCLUDED.players,
        metadata_cid = EXCLUDED.metadata_cid,
        updated_at = NOW()
      RETURNING *
    `;
    
    const result = await query(insertQuery, [
      team_id,
      owner_wallet.toLowerCase(),
      team_name,
      sport,
      players ? JSON.stringify(players) : null,
      metadata_cid,
      false // published
    ]);
    
    const squad = result.rows[0];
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
    
    // Update squad as published
    const updateQuery = `
      UPDATE squads 
      SET published = true, published_tx = $1, published_block = $2, updated_at = NOW()
      WHERE team_id = $3
      RETURNING *
    `;
    
    const result = await query(updateQuery, [tx_hash, block_number, team_id]);
    
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Squad not found' });
    }
    
    const squad = result.rows[0];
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
    
    // Insert vote record
    const insertQuery = `
      INSERT INTO votes (tx_hash, voter_wallet, team_id, amount_wei, block_number, timestamp)
      VALUES ($1, $2, $3, $4, $5, NOW())
      ON CONFLICT (tx_hash) DO NOTHING
      RETURNING *
    `;
    
    const result = await query(insertQuery, [
      tx_hash,
      voter_wallet.toLowerCase(),
      team_id,
      amount_wei,
      block_number
    ]);
    
    // If vote was already recorded, return success
    if (result.rows.length === 0) {
      return res.json({ message: 'Vote already recorded' });
    }
    
    const vote = result.rows[0];
    
    // Mark pending transaction as resolved if it exists
    const updatePendingQuery = `
      UPDATE pending_tx 
      SET resolved = true, success = true 
      WHERE tx_hash = $1 AND resolved = false
    `;
    
    await query(updatePendingQuery, [tx_hash]);
    
    res.status(201).json({ vote });
  } catch (error) {
    console.error('Error recording vote:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get a specific squad
router.get('/:team_id', async (req, res) => {
  try {
    const { team_id } = req.params;
    
    const queryText = `
      SELECT s.*, u.username as owner_username
      FROM squads s
      LEFT JOIN users u ON s.owner_wallet = u.wallet
      WHERE s.team_id = $1
    `;
    
    const result = await query(queryText, [team_id]);
    
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Squad not found' });
    }
    
    const squad = result.rows[0];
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
    
    const queryText = `
      SELECT s.*, u.username as owner_username,
             COUNT(v.tx_hash) as vote_count
      FROM squads s
      LEFT JOIN users u ON s.owner_wallet = u.wallet
      LEFT JOIN votes v ON s.team_id = v.team_id
      WHERE s.published = $3
      GROUP BY s.team_id, u.username
      ORDER BY s.created_at DESC
      LIMIT $1 OFFSET $2
    `;
    
    const result = await query(queryText, [limit, offset, published]);
    const squads = result.rows;
    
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
    
    const queryText = `
      SELECT s.*, u.username as owner_username,
             COUNT(v.tx_hash) as vote_count
      FROM squads s
      LEFT JOIN users u ON s.owner_wallet = u.wallet
      LEFT JOIN votes v ON s.team_id = v.team_id
      WHERE s.owner_wallet = $3
      GROUP BY s.team_id, u.username
      ORDER BY s.created_at DESC
      LIMIT $1 OFFSET $2
    `;
    
    const result = await query(queryText, [limit, offset, wallet.toLowerCase()]);
    const squads = result.rows;
    
    res.json({ squads });
  } catch (error) {
    console.error('Error fetching squads by owner:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

module.exports = router;