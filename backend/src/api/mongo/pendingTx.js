const express = require('express');
const { getDatabase } = require('../../db/mongoConnection');

const router = express.Router();

// Create a pending transaction
router.post('/', async (req, res) => {
  try {
    const { tx_hash, wallet, team_id, type } = req.body;
    
    if (!tx_hash || !wallet || !team_id || !type) {
      return res.status(400).json({ error: 'Missing required fields' });
    }
    
    const db = getDatabase();
    const pendingTxCollection = db.collection('pending_tx');
    
    // Create pending transaction document
    const pendingTxData = {
      tx_hash,
      wallet: wallet.toLowerCase(),
      team_id,
      type, // 'vote' or 'publish'
      created_at: new Date(),
      resolved: false,
      success: null,
      updated_at: new Date()
    };
    
    try {
      // Insert pending transaction
      const result = await pendingTxCollection.insertOne(pendingTxData);
      const pendingTx = { _id: result.insertedId, ...pendingTxData };
      res.status(201).json({ pendingTx });
    } catch (duplicateError) {
      // If transaction already exists, fetch it
      if (duplicateError.code === 11000) { // Duplicate key error
        const existingTx = await pendingTxCollection.findOne({ tx_hash });
        return res.json({ pendingTx: existingTx });
      }
      throw duplicateError;
    }
  } catch (error) {
    console.error('Error creating pending transaction:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get pending transaction status
router.get('/:tx_hash', async (req, res) => {
  try {
    const { tx_hash } = req.params;
    
    const db = getDatabase();
    const pendingTxCollection = db.collection('pending_tx');
    
    const pendingTx = await pendingTxCollection.findOne({ tx_hash });
    
    if (!pendingTx) {
      return res.status(404).json({ error: 'Pending transaction not found' });
    }
    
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
    
    const db = getDatabase();
    const pendingTxCollection = db.collection('pending_tx');
    
    const result = await pendingTxCollection.updateOne(
      { tx_hash },
      {
        $set: {
          resolved,
          success,
          updated_at: new Date()
        }
      }
    );
    
    if (result.matchedCount === 0) {
      return res.status(404).json({ error: 'Pending transaction not found' });
    }
    
    // Get the updated document
    const pendingTx = await pendingTxCollection.findOne({ tx_hash });
    
    res.json({ pendingTx });
  } catch (error) {
    console.error('Error updating pending transaction:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

module.exports = router;