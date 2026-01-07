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

-- Influencers table (Dynamic Management)
CREATE TABLE IF NOT EXISTS influencers (
  handle TEXT PRIMARY KEY,
  followers INT DEFAULT 0,
  avatar_url TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  active BOOLEAN DEFAULT TRUE
);

-- Seasons table
CREATE TABLE IF NOT EXISTS seasons (
  id SERIAL PRIMARY KEY,
  status TEXT DEFAULT 'active', -- 'active', 'completed'
  current_week INT DEFAULT 1,
  start_date TIMESTAMPTZ DEFAULT NOW(),
  end_date TIMESTAMPTZ
);

-- Squads table (persistent drafts + published)
CREATE TABLE IF NOT EXISTS squads (
  team_id TEXT PRIMARY KEY,        -- unique ID (UUID or ipfs CID prefix)
  owner_wallet TEXT REFERENCES users(wallet),
  team_name TEXT,
  sport TEXT, -- 'Football', 'Basketball', 'Volleyball'
  players JSONB,                   -- player objects
  influencers JSONB DEFAULT '[]',  -- purchased influencers
  team_strength NUMERIC DEFAULT 0, -- computed off-chain
  metadata_cid TEXT,               -- IPFS CID for full metadata
  published BOOLEAN DEFAULT FALSE,
  published_tx TEXT,               -- txHash
  published_block BIGINT,
  
  -- League Stats
  season_id INT REFERENCES seasons(id),
  league_points INT DEFAULT 0,
  matches_played INT DEFAULT 0,
  wins INT DEFAULT 0,
  draws INT DEFAULT 0,
  losses INT DEFAULT 0,
  
  formation TEXT,
  lineup JSONB, -- { "GK": "addr", "ST": "addr" }
  
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- League Matches table
CREATE TABLE IF NOT EXISTS league_matches (
  id SERIAL PRIMARY KEY,
  season_id INT REFERENCES seasons(id),
  week_num INT,
  game_type TEXT, -- 'word-connect', 'fill-box', 'obstacle'
  home_team_id TEXT REFERENCES squads(team_id),
  away_team_id TEXT REFERENCES squads(team_id),
  home_score NUMERIC DEFAULT 0,
  away_score NUMERIC DEFAULT 0,
  home_status TEXT DEFAULT 'pending', -- 'played', 'pending'
  away_status TEXT DEFAULT 'pending',
  status TEXT DEFAULT 'pending', -- 'completed' when both play or manual resolve
  winner_id TEXT, -- team_id or 'DRAW'
  deadline TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW()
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
-- (Updated to reflect League Points as primary rank)
CREATE TABLE IF NOT EXISTS leaderboard (
  team_id TEXT PRIMARY KEY,
  owner_wallet TEXT,
  team_name TEXT,
  league_points INT,
  matches_played INT,
  wins INT,
  draws INT,
  losses INT,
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
CREATE INDEX IF NOT EXISTS idx_squads_season ON squads(season_id);
CREATE INDEX IF NOT EXISTS idx_league_matches_season_week ON league_matches(season_id, week_num);
CREATE INDEX IF NOT EXISTS idx_votes_team_id ON votes(team_id);
CREATE INDEX IF NOT EXISTS idx_votes_voter_wallet ON votes(voter_wallet);
CREATE INDEX IF NOT EXISTS idx_pending_tx_resolved ON pending_tx(resolved);
CREATE INDEX IF NOT EXISTS idx_leaderboard_points ON leaderboard(league_points DESC);

-- Migrations (Idempotent column additions)
DO $$
BEGIN
    BEGIN
        ALTER TABLE squads ADD COLUMN season_id INT REFERENCES seasons(id);
    EXCEPTION WHEN duplicate_column THEN END;
    
    BEGIN
        ALTER TABLE squads ADD COLUMN league_points INT DEFAULT 0;
    EXCEPTION WHEN duplicate_column THEN END;

    BEGIN
        ALTER TABLE squads ADD COLUMN matches_played INT DEFAULT 0;
    EXCEPTION WHEN duplicate_column THEN END;

    BEGIN
        ALTER TABLE squads ADD COLUMN wins INT DEFAULT 0;
    EXCEPTION WHEN duplicate_column THEN END;

    BEGIN
        ALTER TABLE squads ADD COLUMN draws INT DEFAULT 0;
    EXCEPTION WHEN duplicate_column THEN END;

    BEGIN
        ALTER TABLE squads ADD COLUMN losses INT DEFAULT 0;
    EXCEPTION WHEN duplicate_column THEN END;

    BEGIN
        ALTER TABLE squads ADD COLUMN influencers JSONB DEFAULT '[]';
    EXCEPTION WHEN duplicate_column THEN END;

    BEGIN
        ALTER TABLE squads ADD COLUMN formation TEXT;
    EXCEPTION WHEN duplicate_column THEN END;

    BEGIN
        ALTER TABLE squads ADD COLUMN lineup JSONB;
    EXCEPTION WHEN duplicate_column THEN END;
END $$;

-- Migrations (Idempotent column additions for existing tables)
DO $$
BEGIN
    BEGIN
        ALTER TABLE squads ADD COLUMN season_id INT REFERENCES seasons(id);
    EXCEPTION WHEN duplicate_column THEN END;
    
    BEGIN
        ALTER TABLE squads ADD COLUMN league_points INT DEFAULT 0;
    EXCEPTION WHEN duplicate_column THEN END;

    BEGIN
        ALTER TABLE squads ADD COLUMN matches_played INT DEFAULT 0;
    EXCEPTION WHEN duplicate_column THEN END;

    BEGIN
        ALTER TABLE squads ADD COLUMN wins INT DEFAULT 0;
    EXCEPTION WHEN duplicate_column THEN END;

    BEGIN
        ALTER TABLE squads ADD COLUMN draws INT DEFAULT 0;
    EXCEPTION WHEN duplicate_column THEN END;

    BEGIN
        ALTER TABLE squads ADD COLUMN losses INT DEFAULT 0;
    EXCEPTION WHEN duplicate_column THEN END;

    BEGIN
        ALTER TABLE squads ADD COLUMN influencers JSONB DEFAULT '[]';
    EXCEPTION WHEN duplicate_column THEN END;

    BEGIN
        ALTER TABLE squads ADD COLUMN formation TEXT;
    EXCEPTION WHEN duplicate_column THEN END;

    BEGIN
        ALTER TABLE squads ADD COLUMN lineup JSONB;
    EXCEPTION WHEN duplicate_column THEN END;
END $$;
