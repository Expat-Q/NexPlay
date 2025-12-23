-- Database schema for Base Miniapp

-- Users table
CREATE TABLE IF NOT EXISTS users (
  wallet TEXT PRIMARY KEY,
  username TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  last_seen TIMESTAMPTZ,
  x_handle TEXT,
  farcaster_id TEXT,
  base_app_link TEXT,
  meta JSONB -- optional - preferences
);

-- Squads table (persistent drafts + published)
CREATE TABLE IF NOT EXISTS squads (
  team_id TEXT PRIMARY KEY,        -- unique ID (UUID or ipfs CID prefix)
  owner_wallet TEXT REFERENCES users(wallet),
  team_name TEXT,
  sport TEXT,
  players JSONB,                   -- player objects
  team_strength NUMERIC DEFAULT 0, -- computed off-chain
  metadata_cid TEXT,               -- IPFS CID for full metadata
  published BOOLEAN DEFAULT FALSE,
  published_tx TEXT,               -- txHash
  published_block BIGINT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Votes table (one row per on-chain vote)
CREATE TABLE IF NOT EXISTS votes (
  tx_hash TEXT PRIMARY KEY,
  voter_wallet TEXT,
  team_id TEXT REFERENCES squads(team_id),
  amount_wei NUMERIC,
  block_number BIGINT,
  timestamp TIMESTAMPTZ DEFAULT NOW()
);

-- Arcade Games table
CREATE TABLE IF NOT EXISTS arcade_games (
  game_id SERIAL PRIMARY KEY,
  team_id TEXT REFERENCES squads(team_id),
  player_wallet TEXT,
  score NUMERIC,
  enc_data TEXT, -- anti-cheat encrypted payload
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Pending transactions table (frontend places a pending record when a tx is sent)
CREATE TABLE IF NOT EXISTS pending_tx (
  tx_hash TEXT PRIMARY KEY,
  wallet TEXT,
  team_id TEXT,
  type TEXT,        -- 'vote'|'publish'
  created_at TIMESTAMPTZ DEFAULT NOW(),
  resolved BOOLEAN DEFAULT FALSE,
  success BOOLEAN DEFAULT NULL
);

-- Leaderboard snapshot table (computed table, materialized or cached)
CREATE TABLE IF NOT EXISTS leaderboard (
  team_id TEXT PRIMARY KEY,
  owner_wallet TEXT,
  team_name TEXT,
  votes_count INT,
  team_strength NUMERIC,
  score NUMERIC,
  rank INT,
  last_updated TIMESTAMPTZ
);

-- Distributions table (audit trail)
CREATE TABLE IF NOT EXISTS distributions (
  id SERIAL PRIMARY KEY,
  tx_hash TEXT,
  total_amount_wei NUMERIC,
  distribution_meta JSONB,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Indexes for better performance
CREATE INDEX IF NOT EXISTS idx_squads_owner_wallet ON squads(owner_wallet);
CREATE INDEX IF NOT EXISTS idx_squads_published ON squads(published);
CREATE INDEX IF NOT EXISTS idx_votes_team_id ON votes(team_id);
CREATE INDEX IF NOT EXISTS idx_votes_voter_wallet ON votes(voter_wallet);
CREATE INDEX IF NOT EXISTS idx_pending_tx_resolved ON pending_tx(resolved);
CREATE INDEX IF NOT EXISTS idx_leaderboard_score ON leaderboard(score DESC);
CREATE INDEX IF NOT EXISTS idx_leaderboard_rank ON leaderboard(rank);