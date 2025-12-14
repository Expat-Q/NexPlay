const express = require('express');
const { uploadToIPFS, getFromIPFS } = require('../utils/ipfs');

const router = express.Router();

// Upload squad metadata to IPFS
router.post('/upload', async (req, res) => {
  try {
    const { team_id, team_name, owner, sport, players, design } = req.body;
    
    // Validate required fields
    if (!team_id || !team_name || !owner || !sport) {
      return res.status(400).json({ error: 'Missing required fields' });
    }
    
    // Create metadata object
    const metadata = {
      team_id,
      team_name,
      owner,
      sport,
      players: players || [],
      design: design || {},
      created_at: new Date().toISOString()
    };
    
    // Upload to IPFS
    const cid = await uploadToIPFS(metadata);
    
    res.status(201).json({ 
      cid,
      metadata
    });
  } catch (error) {
    console.error('Error uploading metadata to IPFS:', error);
    res.status(500).json({ error: 'Failed to upload metadata to IPFS' });
  }
});

// Retrieve squad metadata from IPFS
router.get('/:cid', async (req, res) => {
  try {
    const { cid } = req.params;
    
    // Retrieve from IPFS
    const metadata = await getFromIPFS(cid);
    
    res.json({ 
      cid,
      metadata
    });
  } catch (error) {
    console.error('Error retrieving metadata from IPFS:', error);
    res.status(500).json({ error: 'Failed to retrieve metadata from IPFS' });
  }
});

module.exports = router;