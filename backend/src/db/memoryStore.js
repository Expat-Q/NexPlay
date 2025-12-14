// In-memory data store for temporary use during development
// This is a temporary solution while we resolve networking issues

class MemoryStore {
  constructor() {
    this.data = {
      users: new Map(),
      squads: new Map(),
      votes: new Map(),
      pending_tx: new Map()
    };
    
    // Initialize with some sample data for testing
    this.initializeSampleData();
  }
  
  initializeSampleData() {
    // Add sample users
    this.data.users.set('0x1234567890123456789012345678901234567890', {
      wallet: '0x1234567890123456789012345678901234567890',
      username: 'testuser1',
      created_at: new Date(),
      last_seen: new Date(),
      updated_at: new Date()
    });
    
    this.data.users.set('0xabcdefabcdefabcdefabcdefabcdefabcdefabcd', {
      wallet: '0xabcdefabcdefabcdefabcdefabcdefabcdefabcd',
      username: 'testuser2',
      created_at: new Date(),
      last_seen: new Date(),
      updated_at: new Date()
    });
    
    // Add sample squads
    this.data.squads.set('team_12345', {
      team_id: 'team_12345',
      owner_wallet: '0x1234567890123456789012345678901234567890',
      team_name: 'Test Squad 1',
      sport: 'football',
      players: [],
      published: true,
      published_tx: '0x1234567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef',
      published_block: 1234567,
      created_at: new Date(),
      updated_at: new Date(),
      team_strength: 85
    });
    
    // Add sample votes
    this.data.votes.set('0xvote1234567890abcdef1234567890abcdef12', {
      tx_hash: '0xvote1234567890abcdef1234567890abcdef12',
      voter_wallet: '0xabcdefabcdefabcdefabcdefabcdefabcdefabcd',
      team_id: 'team_12345',
      amount_wei: '10000000000000000', // 0.01 ETH
      block_number: 1234568,
      timestamp: new Date()
    });
  }
  
  // Users collection methods
  getUsers() {
    return this.data.users;
  }
  
  getUser(wallet) {
    return this.data.users.get(wallet.toLowerCase());
  }
  
  upsertUser(wallet, userData) {
    const key = wallet.toLowerCase();
    const existingUser = this.data.users.get(key);
    
    if (existingUser) {
      // Update existing user
      this.data.users.set(key, {
        ...existingUser,
        ...userData,
        wallet: key,
        updated_at: new Date()
      });
    } else {
      // Create new user
      this.data.users.set(key, {
        wallet: key,
        username: userData.username || null,
        created_at: new Date(),
        last_seen: new Date(),
        updated_at: new Date(),
        ...userData
      });
    }
    
    return this.data.users.get(key);
  }
  
  // Squads collection methods
  getSquads() {
    return this.data.squads;
  }
  
  getSquad(team_id) {
    return this.data.squads.get(team_id);
  }
  
  upsertSquad(team_id, squadData) {
    this.data.squads.set(team_id, {
      ...squadData,
      team_id,
      updated_at: new Date()
    });
    
    return this.data.squads.get(team_id);
  }
  
  getSquadsByOwner(owner_wallet) {
    const result = [];
    const ownerKey = owner_wallet.toLowerCase();
    
    for (const [key, squad] of this.data.squads.entries()) {
      if (squad.owner_wallet.toLowerCase() === ownerKey) {
        result.push(squad);
      }
    }
    
    return result;
  }
  
  // Votes collection methods
  getVotes() {
    return this.data.votes;
  }
  
  getVote(tx_hash) {
    return this.data.votes.get(tx_hash);
  }
  
  insertVote(voteData) {
    // Check if vote already exists
    if (this.data.votes.has(voteData.tx_hash)) {
      return null; // Vote already exists
    }
    
    this.data.votes.set(voteData.tx_hash, {
      ...voteData,
      timestamp: new Date()
    });
    
    return this.data.votes.get(voteData.tx_hash);
  }
  
  getVotesByTeamId(team_id) {
    const result = [];
    
    for (const [key, vote] of this.data.votes.entries()) {
      if (vote.team_id === team_id) {
        result.push(vote);
      }
    }
    
    return result;
  }
  
  getVotesByVoter(voter_wallet) {
    const result = [];
    const voterKey = voter_wallet.toLowerCase();
    
    for (const [key, vote] of this.data.votes.entries()) {
      if (vote.voter_wallet.toLowerCase() === voterKey) {
        result.push(vote);
      }
    }
    
    return result;
  }
  
  // Pending transactions methods
  getPendingTransactions() {
    return this.data.pending_tx;
  }
  
  getPendingTransaction(tx_hash) {
    return this.data.pending_tx.get(tx_hash);
  }
  
  insertPendingTransaction(txData) {
    // Check if transaction already exists
    if (this.data.pending_tx.has(txData.tx_hash)) {
      return this.data.pending_tx.get(txData.tx_hash); // Return existing
    }
    
    const pendingTx = {
      ...txData,
      created_at: new Date(),
      updated_at: new Date()
    };
    
    this.data.pending_tx.set(txData.tx_hash, pendingTx);
    return pendingTx;
  }
  
  updatePendingTransaction(tx_hash, updateData) {
    const existingTx = this.data.pending_tx.get(tx_hash);
    if (!existingTx) {
      return null;
    }
    
    const updatedTx = {
      ...existingTx,
      ...updateData,
      updated_at: new Date()
    };
    
    this.data.pending_tx.set(tx_hash, updatedTx);
    return updatedTx;
  }
  
  // Utility methods
  count(collectionName) {
    if (this.data[collectionName]) {
      return this.data[collectionName].size;
    }
    return 0;
  }
  
  clear() {
    this.data.users.clear();
    this.data.squads.clear();
    this.data.votes.clear();
    this.data.pending_tx.clear();
  }
  
  // Get all data for debugging
  getAllData() {
    return {
      users: Array.from(this.data.users.values()),
      squads: Array.from(this.data.squads.values()),
      votes: Array.from(this.data.votes.values()),
      pending_tx: Array.from(this.data.pending_tx.values())
    };
  }
}

// Create a singleton instance
const memoryStore = new MemoryStore();

module.exports = memoryStore;