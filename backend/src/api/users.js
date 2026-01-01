const express = require('express');
const { query } = require('../db/connection');

const router = express.Router();

// Register a new user
router.post('/register', async (req, res) => {
  try {
    const { wallet, username } = req.body;

    if (!wallet) {
      return res.status(400).json({ error: 'Wallet address is required' });
    }

    // Insert or update user
    const insertQuery = `
      INSERT INTO users (wallet, username, created_at, last_seen)
      VALUES ($1, $2, NOW(), NOW())
      ON CONFLICT (wallet) 
      DO UPDATE SET 
        username = COALESCE(EXCLUDED.username, users.username),
        last_seen = NOW()
      RETURNING *
    `;

    const result = await query(insertQuery, [wallet.toLowerCase(), username]);
    const user = result.rows[0];

    res.status(201).json({ user });
  } catch (error) {
    console.error('Error registering user:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});
});

// Update user profile
router.post('/:wallet/update', async (req, res) => {
  try {
    const { wallet } = req.params;
    const { x_handle, farcaster_id, base_app_link } = req.body;

    if (!wallet) {
      return res.status(400).json({ error: 'Wallet address is required' });
    }

    const updateQuery = `
      UPDATE users 
      SET 
        x_handle = COALESCE($2, x_handle), 
        farcaster_id = COALESCE($3, farcaster_id), 
        base_app_link = COALESCE($4, base_app_link),
        last_seen = NOW()
      WHERE wallet = $1
      RETURNING *
    `;

    const result = await query(updateQuery, [
      wallet.toLowerCase(),
      x_handle,
      farcaster_id,
      base_app_link
    ]);

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'User not found' });
    }

    res.json({ user: result.rows[0] });
  } catch (error) {
    console.error('Error updating user:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get user profile
router.get('/:wallet', async (req, res) => {
  try {
    const { wallet } = req.params;

    // Get user details
    const userQuery = `
      SELECT wallet, username, created_at, last_seen, x_handle, farcaster_id, base_app_link
      FROM users
      WHERE wallet = $1
    `;

    const userResult = await query(userQuery, [wallet.toLowerCase()]);

    if (userResult.rows.length === 0) {
      return res.status(404).json({ error: 'User not found' });
    }

    const user = userResult.rows[0];

    // Get user's squads
    const squadsQuery = `
      SELECT team_id, team_name, sport, published, created_at, updated_at
      FROM squads
      WHERE owner_wallet = $1
      ORDER BY created_at DESC
    `;

    const squadsResult = await query(squadsQuery, [wallet.toLowerCase()]);
    const squads = squadsResult.rows;

    // Get user's votes
    const votesQuery = `
      SELECT team_id
      FROM votes
      WHERE voter_wallet = $1
    `;

    const votesResult = await query(votesQuery, [wallet.toLowerCase()]);
    const totalVotes = votesResult.rows.length;
    const votedSquadIds = votesResult.rows.map(row => row.team_id); // Extract IDs

    // Get votes received by user's squads
    const votesReceivedQuery = `
      SELECT COUNT(*) as votes_received
      FROM votes v
      JOIN squads s ON v.team_id = s.team_id
      WHERE s.owner_wallet = $1
    `;

    const votesReceivedResult = await query(votesReceivedQuery, [wallet.toLowerCase()]);
    const votesReceived = parseInt(votesReceivedResult.rows[0].votes_received);

    res.json({
      user,
      squads,
      stats: {
        totalVotes,
        votesReceived
      },
      voted_squad_ids: votedSquadIds // Return list of IDs for persistence
    });
  } catch (error) {
    console.error('Error fetching user profile:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

module.exports = router;