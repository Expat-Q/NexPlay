const express = require('express');
const { query } = require('../db/connection');

const router = express.Router();

// Create a pending transaction
router.post('/', async (req, res) => {
  try {
    const { tx_hash, wallet, team_id, type } = req.body;
    
    if (!tx_hash || !wallet || !team_id || !type) {
      return res.status(400).json({ error: 'Missing required fields' });
    }
    
    // Insert pending transaction
    const insertQuery = `
      INSERT INTO pending_tx (tx_hash, wallet, team_id, type, created_at, resolved, success)
      VALUES ($1, $2, $3, $4, NOW(), false, null)
      ON CONFLICT (tx_hash) DO NOTHING
      RETURNING *
    `;
    
    const result = await query(insertQuery, [
      tx_hash,
      wallet.toLowerCase(),
      team_id,
      type // 'vote' or 'publish'
    ]);
    
    if (result.rows.length === 0) {
      // Transaction already exists, fetch it
      const selectQuery = 'SELECT * FROM pending_tx WHERE tx_hash = $1';
      const selectResult = await query(selectQuery, [tx_hash]);
      const pendingTx = selectResult.rows[0];
      return res.json({ pendingTx });
    }
    
    const pendingTx = result.rows[0];
    res.status(201).json({ pendingTx });
  } catch (error) {
    console.error('Error creating pending transaction:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get pending transaction status
router.get('/:tx_hash', async (req, res) => {
  try {
    const { tx_hash } = req.params;
    
    const queryText = 'SELECT * FROM pending_tx WHERE tx_hash = $1';
    const result = await query(queryText, [tx_hash]);
    
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Pending transaction not found' });
    }
    
    const pendingTx = result.rows[0];
    res.json({ pendingTx });
  } catch (error) {
    console.error('Error fetching pending transaction:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Update pending transaction status
router.put('/:tx_hash', async (req, res) => {
  try {
    const { tx_hash } = req.params;
    const { resolved, success } = req.body;
    
    const updateQuery = `
      UPDATE pending_tx 
      SET resolved = $1, success = $2, updated_at = NOW()
      WHERE tx_hash = $3
      RETURNING *
    `;
    
    const result = await query(updateQuery, [resolved, success, tx_hash]);
    
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Pending transaction not found' });
    }
    
    const pendingTx = result.rows[0];
    res.json({ pendingTx });
  } catch (error) {
    console.error('Error updating pending transaction:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

module.exports = router;