const { ethers } = require('ethers');
const contractABI = require('./contractABI');
const { query } = require('../db/connection');
require('dotenv').config();

// Initialize provider and contract
const provider = new ethers.JsonRpcProvider(process.env.RPC_URL);
const contract = new ethers.Contract(process.env.CONTRACT_ADDRESS, contractABI, provider);

// Confirmation blocks to wait before processing events
const CONFIRMATION_BLOCKS = parseInt(process.env.CONFIRMATION_BLOCKS || '3');

// Polling interval (in milliseconds)
const POLLING_INTERVAL = 30000; // 30 seconds

console.log('Starting blockchain indexer...');
console.log(`Contract Address: ${process.env.CONTRACT_ADDRESS}`);
console.log(`RPC URL: ${process.env.RPC_URL}`);
console.log(`Confirmation Blocks: ${CONFIRMATION_BLOCKS}`);
console.log(`Polling Interval: ${POLLING_INTERVAL}ms`);

// Process SquadMinted events
async function processSquadMinted(tokenId, owner, name, sport, formation, event) {
  try {
    console.log(`Processing SquadMinted event: tokenId=${tokenId}, owner=${owner}, name=${name}`);
    
    // Wait for confirmations
    await event.getBlock();
    const currentBlock = await provider.getBlockNumber();
    const confirmations = currentBlock - event.blockNumber;
    
    if (confirmations < CONFIRMATION_BLOCKS) {
      console.log(`Insufficient confirmations (${confirmations}), waiting...`);
      return;
    }
    
    // Insert or update squad in database
    const insertQuery = `
      INSERT INTO squads (team_id, owner_wallet, team_name, sport, published, published_tx, published_block, created_at, updated_at)
      VALUES ($1, $2, $3, $4, $5, $6, $7, NOW(), NOW())
      ON CONFLICT (team_id) 
      DO UPDATE SET 
        owner_wallet = EXCLUDED.owner_wallet,
        team_name = EXCLUDED.team_name,
        sport = EXCLUDED.sport,
        published = EXCLUDED.published,
        published_tx = EXCLUDED.published_tx,
        published_block = EXCLUDED.published_block,
        updated_at = NOW()
    `;
    
    await query(insertQuery, [
      tokenId.toString(),
      owner.toLowerCase(),
      name,
      sport,
      true, // published
      event.transactionHash,
      event.blockNumber
    ]);
    
    console.log(`Successfully processed SquadMinted event for team_id: ${tokenId}`);
  } catch (error) {
    console.error('Error processing SquadMinted event:', error);
  }
}

// Process SquadVoted events
async function processSquadVoted(tokenId, voter, amount, event) {
  try {
    console.log(`Processing SquadVoted event: tokenId=${tokenId}, voter=${voter}, amount=${amount}`);
    
    // Wait for confirmations
    await event.getBlock();
    const currentBlock = await provider.getBlockNumber();
    const confirmations = currentBlock - event.blockNumber;
    
    if (confirmations < CONFIRMATION_BLOCKS) {
      console.log(`Insufficient confirmations (${confirmations}), waiting...`);
      return;
    }
    
    // Insert vote record
    const insertQuery = `
      INSERT INTO votes (tx_hash, voter_wallet, team_id, amount_wei, block_number, timestamp)
      VALUES ($1, $2, $3, $4, $5, TO_TIMESTAMP($6))
      ON CONFLICT (tx_hash) DO NOTHING
    `;
    
    const block = await provider.getBlock(event.blockNumber);
    const timestamp = block.timestamp;
    
    await query(insertQuery, [
      event.transactionHash,
      voter.toLowerCase(),
      tokenId.toString(),
      amount.toString(),
      event.blockNumber,
      timestamp
    ]);
    
    // Mark pending transaction as resolved if it exists
    const updatePendingQuery = `
      UPDATE pending_tx 
      SET resolved = true, success = true 
      WHERE tx_hash = $1 AND resolved = false
    `;
    
    await query(updatePendingQuery, [event.transactionHash]);
    
    // Update leaderboard for the team
    await updateLeaderboard(tokenId.toString());
    
    console.log(`Successfully processed SquadVoted event for team_id: ${tokenId}`);
  } catch (error) {
    console.error('Error processing SquadVoted event:', error);
  }
}

// Update leaderboard for a specific team
async function updateLeaderboard(teamId) {
  try {
    // Get vote count for the team
    const voteCountResult = await query(
      'SELECT COUNT(*) as vote_count FROM votes WHERE team_id = $1',
      [teamId]
    );
    
    const voteCount = parseInt(voteCountResult.rows[0].vote_count);
    
    // Get team details
    const teamResult = await query(
      'SELECT owner_wallet, team_name FROM squads WHERE team_id = $1',
      [teamId]
    );
    
    if (teamResult.rows.length === 0) {
      console.log(`Team ${teamId} not found in squads table`);
      return;
    }
    
    const { owner_wallet, team_name } = teamResult.rows[0];
    
    // For MVP, we'll use a simple scoring: vote_count * 100 (since we don't have player data yet)
    const score = voteCount * 100;
    const teamStrength = 100; // Placeholder value
    
    // Upsert leaderboard entry
    const upsertQuery = `
      INSERT INTO leaderboard (team_id, owner_wallet, team_name, votes_count, team_strength, score, last_updated)
      VALUES ($1, $2, $3, $4, $5, $6, NOW())
      ON CONFLICT (team_id)
      DO UPDATE SET
        votes_count = EXCLUDED.votes_count,
        team_strength = EXCLUDED.team_strength,
        score = EXCLUDED.score,
        last_updated = NOW()
    `;
    
    await query(upsertQuery, [
      teamId,
      owner_wallet,
      team_name,
      voteCount,
      teamStrength,
      score
    ]);
    
    // Update ranks for all teams
    await updateRanks();
    
    console.log(`Updated leaderboard for team ${teamId}: ${voteCount} votes, score ${score}`);
  } catch (error) {
    console.error('Error updating leaderboard:', error);
  }
}

// Update ranks for all teams in the leaderboard
async function updateRanks() {
  try {
    const updateRanksQuery = `
      UPDATE leaderboard
      SET rank = ranked.rank
      FROM (
        SELECT team_id, ROW_NUMBER() OVER (ORDER BY score DESC, last_updated ASC) as rank
        FROM leaderboard
      ) as ranked
      WHERE leaderboard.team_id = ranked.team_id
    `;
    
    await query(updateRanksQuery);
    console.log('Updated leaderboard ranks');
  } catch (error) {
    console.error('Error updating ranks:', error);
  }
}

// Poll for events using getPastEvents equivalent
async function pollForEvents(fromBlock, toBlock) {
  try {
    console.log(`Polling for events from block ${fromBlock} to ${toBlock}`);
    
    // Get SquadMinted events
    const squadMintedEvents = await contract.queryFilter(
      contract.filters.SquadMinted(),
      fromBlock,
      toBlock
    );
    
    console.log(`Found ${squadMintedEvents.length} SquadMinted events`);
    
    // Process SquadMinted events
    for (const event of squadMintedEvents) {
      const { tokenId, owner, name, sport, formation } = event.args;
      await processSquadMinted(tokenId, owner, name, sport, formation, event);
    }
    
    // Get SquadVoted events
    const squadVotedEvents = await contract.queryFilter(
      contract.filters.SquadVoted(),
      fromBlock,
      toBlock
    );
    
    console.log(`Found ${squadVotedEvents.length} SquadVoted events`);
    
    // Process SquadVoted events
    for (const event of squadVotedEvents) {
      const { tokenId, voter, amount } = event.args;
      await processSquadVoted(tokenId, voter, amount, event);
    }
  } catch (error) {
    console.error('Error polling for events:', error);
  }
}

// Start polling for events
async function startPolling() {
  try {
    let lastProcessedBlock = await provider.getBlockNumber();
    console.log(`Starting event polling from block ${lastProcessedBlock}`);
    
    setInterval(async () => {
      try {
        const currentBlock = await provider.getBlockNumber();
        const toBlock = currentBlock - CONFIRMATION_BLOCKS; // Only process confirmed blocks
        
        if (toBlock > lastProcessedBlock) {
          await pollForEvents(lastProcessedBlock + 1, toBlock);
          lastProcessedBlock = toBlock;
        }
      } catch (error) {
        console.error('Error in polling interval:', error);
      }
    }, POLLING_INTERVAL);
  } catch (error) {
    console.error('Error starting polling:', error);
  }
}

// Start the indexer
function startIndexer() {
  try {
    startPolling();
    console.log('Blockchain indexer started successfully with polling');
  } catch (error) {
    console.error('Error starting indexer:', error);
  }
}

// Handle graceful shutdown
process.on('SIGTERM', () => {
  console.log('SIGTERM received, shutting down gracefully');
  process.exit(0);
});

process.on('SIGINT', () => {
  console.log('SIGINT received, shutting down gracefully');
  process.exit(0);
});

// For testing purposes
async function testEventProcessing() {
  console.log('Testing event processing...');
  
  // Simulate a SquadMinted event
  const mockSquadMintedEvent = {
    blockNumber: 1000,
    transactionHash: '0x1234567890abcdef',
    getBlock: async () => ({ timestamp: Math.floor(Date.now() / 1000) })
  };
  
  await processSquadMinted(
    1,
    '0x1234567890123456789012345678901234567890',
    'Test Team',
    'football',
    '4-4-2',
    mockSquadMintedEvent
  );
  
  // Simulate a SquadVoted event
  const mockSquadVotedEvent = {
    blockNumber: 1001,
    transactionHash: '0xabcdef1234567890',
    getBlock: async () => ({ timestamp: Math.floor(Date.now() / 1000) })
  };
  
  await processSquadVoted(
    1,
    '0x0987654321098765432109876543210987654321',
    ethers.parseEther('0.00015'),
    mockSquadVotedEvent
  );
  
  console.log('Test event processing completed');
}

// Start the indexer or run tests
if (require.main === module) {
  // Check if we're in test mode
  if (process.argv.includes('--test')) {
    testEventProcessing().then(() => {
      console.log('Test completed');
      process.exit(0);
    }).catch((error) => {
      console.error('Test failed:', error);
      process.exit(1);
    });
  } else {
    startIndexer();
  }
}

module.exports = {
  processSquadMinted,
  processSquadVoted,
  updateLeaderboard,
  updateRanks
};