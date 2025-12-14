const { expect } = require('chai');
const { ethers } = require('ethers');
const { query } = require('../db/connection');
const { processSquadMinted, processSquadVoted } = require('../indexer/index');

describe('Backend Integration Tests', () => {
  before(async () => {
    // Initialize database tables
    // This would typically be done by running the init script
  });

  describe('Database Operations', () => {
    it('should connect to the database', async () => {
      const result = await query('SELECT NOW()');
      expect(result.rows).to.have.length(1);
    });

    it('should create and query users table', async () => {
      // Insert a test user
      const wallet = '0x1234567890123456789012345678901234567890';
      const username = 'testuser';
      
      await query(
        'INSERT INTO users (wallet, username, created_at, last_seen) VALUES ($1, $2, NOW(), NOW()) ON CONFLICT (wallet) DO NOTHING',
        [wallet, username]
      );
      
      // Query the user
      const result = await query('SELECT * FROM users WHERE wallet = $1', [wallet]);
      expect(result.rows).to.have.length(1);
      expect(result.rows[0].username).to.equal(username);
    });
  });

  describe('Event Processing', () => {
    it('should process SquadMinted events', async () => {
      // Mock event data
      const tokenId = 1n;
      const owner = '0x1234567890123456789012345678901234567890';
      const name = 'Test Squad';
      const sport = 'football';
      const formation = '4-4-2';
      
      const mockEvent = {
        blockNumber: 1000,
        transactionHash: '0x1234567890abcdef',
        getBlock: async () => ({ timestamp: Math.floor(Date.now() / 1000) })
      };
      
      // Process the event
      await processSquadMinted(tokenId, owner, name, sport, formation, mockEvent);
      
      // Verify the squad was inserted
      const result = await query('SELECT * FROM squads WHERE team_id = $1', [tokenId.toString()]);
      expect(result.rows).to.have.length(1);
      expect(result.rows[0].team_name).to.equal(name);
      expect(result.rows[0].owner_wallet).to.equal(owner.toLowerCase());
    });

    it('should process SquadVoted events', async () => {
      // First create a squad to vote on
      const tokenId = 2n;
      const owner = '0x1234567890123456789012345678901234567890';
      const name = 'Test Squad 2';
      const sport = 'basketball';
      
      await query(`
        INSERT INTO squads (team_id, owner_wallet, team_name, sport, published, created_at, updated_at)
        VALUES ($1, $2, $3, $4, true, NOW(), NOW())
        ON CONFLICT (team_id) DO NOTHING
      `, [tokenId.toString(), owner, name, sport]);
      
      // Mock vote event
      const voter = '0x0987654321098765432109876543210987654321';
      const amount = ethers.parseEther('0.00015');
      
      const mockEvent = {
        blockNumber: 1001,
        transactionHash: '0xabcdef1234567890',
        getBlock: async () => ({ timestamp: Math.floor(Date.now() / 1000) })
      };
      
      // Process the vote
      await processSquadVoted(tokenId, voter, amount, mockEvent);
      
      // Verify the vote was recorded
      const result = await query('SELECT * FROM votes WHERE team_id = $1', [tokenId.toString()]);
      expect(result.rows).to.have.length(1);
      expect(result.rows[0].voter_wallet).to.equal(voter.toLowerCase());
      expect(result.rows[0].amount_wei).to.equal(amount.toString());
    });
  });

  describe('API Endpoints', () => {
    // These would typically be tested with supertest or similar
    // For now, we'll just verify the routes are defined
    it('should have user registration endpoint', () => {
      const usersRouter = require('../api/users');
      expect(usersRouter).to.not.be.undefined;
    });

    it('should have squads endpoint', () => {
      const squadsRouter = require('../api/squads');
      expect(squadsRouter).to.not.be.undefined;
    });

    it('should have leaderboard endpoint', () => {
      const leaderboardRouter = require('../api/leaderboard');
      expect(leaderboardRouter).to.not.be.undefined;
    });
  });
});