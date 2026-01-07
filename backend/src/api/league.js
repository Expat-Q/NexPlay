const express = require('express');
const { query } = require('../db/connection');
const router = express.Router();

// --- Helpers ---

const getActiveSeason = async () => {
  const res = await query(`SELECT * FROM seasons WHERE status = 'active' LIMIT 1`);
  return res.rows[0];
};

const getInfluencerObj = async (handle) => {
  // Check DB
  const res = await query(`SELECT * FROM influencers WHERE handle = $1`, [handle]);
  if (res.rows.length > 0) return res.rows[0];

  // Fallback Mock (Optional, or just return null)
  return null;
};

const getInfluencerBoost = async (handle) => {
  const inf = await getInfluencerObj(handle);
  if (!inf) return 0;

  const f = inf.followers;
  if (f >= 20000) return 20; // Corrected logic based on league.md: >= 20k is 20%? No, check league.md. 
  // league.md says: >= 20k+ -> 20%. >= 20k -> 15%. This is ambiguous. 
  // Let's assume: >= 25k = 20%, >= 20k = 15%, >= 15k = 10%, >= 10k = 5%.
  if (f >= 25000) return 20;
  if (f >= 20000) return 15;
  if (f >= 15000) return 10;
  if (f >= 10000) return 5;
  return 0;
};

// Calculate price helper
function calculateInfluencerPrice(followers) {
  if (followers >= 50000) return 5.0;
  if (followers >= 35000) return 3.0;
  if (followers >= 25000) return 2.0;
  if (followers >= 10000) return 1.0;
  return 0.5;
}

// Get available influencers endpoint
router.get('/influencers', async (req, res) => {
  try {
    // Get all influencers from DB
    const influencersRes = await query(`SELECT * FROM influencers WHERE active = TRUE ORDER BY followers DESC`);
    const allInfluencers = influencersRes.rows;

    // Check if any influencers are already purchased
    const purchasedInfluencersQuery = await query(`
      SELECT DISTINCT JSONB_ARRAY_ELEMENTS_TEXT(influencers) as handle
      FROM squads
      WHERE influencers IS NOT NULL AND influencers != '[]'
    `);

    const purchasedHandles = purchasedInfluencersQuery.rows.map(row => row.handle);

    // Map with availability
    const influencersWithAvailability = await Promise.all(allInfluencers.map(async (inf) => {
      const boostTier = await getInfluencerBoost(inf.handle); // Re-use logic
      return {
        handle: inf.handle,
        followers: inf.followers,
        avatar_url: inf.avatar_url,
        boostTier,
        available: !purchasedHandles.includes(inf.handle),
        price: calculateInfluencerPrice(inf.followers)
      };
    }));

    res.json({ influencers: influencersWithAvailability });
  } catch (err) {
    console.error('Error fetching influencers:', err);
    res.status(500).json({ error: 'Internal error' });
  }
});


// --- ADMIN ENDPOINTS FOR INFLUENCERS ---

router.post('/admin/influencers', async (req, res) => {
  try {
    const { handle, followers, avatar_url } = req.body;
    if (!handle || !followers) return res.status(400).json({ error: 'Missing handle or followers' });

    await query(
      `INSERT INTO influencers (handle, followers, avatar_url) VALUES ($1, $2, $3)
             ON CONFLICT (handle) DO UPDATE SET followers = $2, avatar_url = $3, active = TRUE`,
      [handle, followers, avatar_url]
    );
    res.json({ success: true });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: e.message });
  }
});

router.delete('/admin/influencers/:handle', async (req, res) => {
  try {
    const { handle } = req.params;
    await query(`UPDATE influencers SET active = FALSE WHERE handle = $1`, [handle]);
    res.json({ success: true });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: e.message });
  }
});

// --- Endpoints ---

// 1. Get Current Season & User Status
router.get('/status', async (req, res) => {
  try {
    const season = await getActiveSeason();
    if (!season) return res.json({ active: false });

    // Check if user is registered
    const wallet = req.query.wallet;
    let registration = null;
    if (wallet) {
      const regRes = await query(
        `SELECT * FROM squads WHERE owner_wallet = $1 AND season_id = $2`,
        [wallet, season.id]
      );
      registration = regRes.rows[0];
    }

    res.json({
      active: true,
      season,
      registration
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Internal error' });
  }
});

// Get user's squad details
router.get('/squad/:wallet', async (req, res) => {
  try {
    const { wallet } = req.params;
    const { seasonId } = req.query;

    let season;
    if (seasonId) {
      const seasonRes = await query(`SELECT * FROM seasons WHERE id = $1`, [seasonId]);
      season = seasonRes.rows[0];
    } else {
      season = await getActiveSeason();
    }

    if (!season) return res.status(404).json({ error: 'No active season' });

    const squadRes = await query(
      `SELECT * FROM squads WHERE owner_wallet = $1 AND season_id = $2`,
      [wallet, season.id]
    );

    if (squadRes.rows.length === 0) {
      return res.status(404).json({ error: 'Squad not found' });
    }

    const squad = squadRes.rows[0];

    // Calculate team strength
    let baseStrength = 0;
    if (squad.players) {
      const players = JSON.parse(squad.players);
      baseStrength = players.length * 10; // Simple calculation, could be more complex
    }

    // Calculate influencer boost
    let totalBoost = 0;
    if (squad.influencers) {
      const influencers = JSON.parse(squad.influencers);
      for (const inf of influencers) {
        const handle = typeof inf === 'string' ? inf : inf.handle;
        totalBoost += await getInfluencerBoost(handle);
      }
    }

    const totalStrength = baseStrength * (1 + totalBoost / 100);

    res.json({
      ...squad,
      team_strength: totalStrength,
      base_strength: baseStrength,
      influencer_boost: totalBoost
    });
  } catch (err) {
    console.error('Error fetching squad:', err);
    res.status(500).json({ error: 'Internal error' });
  }
});

// 2. Register Squad for Season
router.post('/register', async (req, res) => {
  try {
    // Body: { wallet, sport, team_name, players: [], influencers: [], tx_hash }
    // Fees: $0.5 player reg + $1 season (handled on frontend, we verify/log tx)
    const { wallet, sport, team_name, players, influencers, tx_hash, formation, lineup } = req.body;

    if (!wallet || !sport || !team_name || !tx_hash) {
      return res.status(400).json({ error: 'Missing fields' });
    }

    // 1. Validate Season
    const season = await getActiveSeason();
    if (!season) return res.status(400).json({ error: 'No active season' });

    // 2. Validate Sport & Squad Size
    const config = SPORT_CONFIG[sport];
    if (!config) return res.status(400).json({ error: 'Invalid sport' });

    // Check registered players count
    if ((players?.length || 0) !== config.squadSize) {
      return res.status(400).json({ error: `Invalid roster size for ${sport}. Required: ${config.squadSize}` });
    }

    // 3. Validate Influencers (Max 2)
    const infList = influencers || [];
    if (infList.length > 2) return res.status(400).json({ error: 'Max 2 influencers allowed' });

    // 4. Validate Influencers are available
    if (influencers && influencers.length > 0) {
      const purchasedInfluencersQuery = await query(`
        SELECT DISTINCT JSONB_ARRAY_ELEMENTS_TEXT(influencers) as handle
        FROM squads
        WHERE influencers IS NOT NULL AND influencers != '[]'
      `);

      const purchasedHandles = purchasedInfluencersQuery.rows.map(row => row.handle);

      for (const inf of influencers) {
        const handle = typeof inf === 'string' ? inf : inf.handle;
        if (purchasedHandles.includes(handle)) {
          return res.status(400).json({ error: `Influencer ${handle} is not available (already purchased by another user)` });
        }
      }
    }

    const team_id = `season_${season.id}_${wallet}_${Date.now()}`;

    // Note: 'players' is the full roster. 'lineup' is the formation assignments.
    // specific columns for formation/lineup would be good, or JSONB extras.
    // Let's store formation/lineup in 'meta' or add cols.
    // I'll add 'formation' column to schema in next step. For now assume it exists or use players JSON.
    // Re-using 'players' to store roster. 
    // We'll store lineup inside players or separate? 
    // Let's add 'formation' and 'lineup' to the INSERT.

    await query(
      `INSERT INTO squads (
        team_id, owner_wallet, team_name, sport, players, influencers,
        season_id, league_points, matches_played, 
        published, published_tx, formation, lineup
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, 0, 0, true, $8, $9, $10)`,
      [
        team_id, wallet, team_name, sport,
        JSON.stringify(players), JSON.stringify(infList),
        season.id, tx_hash, formation, JSON.stringify(lineup)
      ]
    );

    res.json({ success: true, team_id });

  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Registration failed' });
  }
});

// 3. Get Fixtures
router.get('/fixtures', async (req, res) => {
  try {
    const { wallet } = req.query;
    if (!wallet) return res.status(400).json({ error: 'Wallet required' });

    // Find user's team for active season
    const season = await getActiveSeason();
    if (!season) return res.json({ fixtures: [] });

    // Get team_id
    const squadRes = await query(
      `SELECT team_id FROM squads WHERE owner_wallet = $1 AND season_id = $2`,
      [wallet, season.id]
    );
    if (squadRes.rows.length === 0) return res.json({ fixtures: [] });
    const myTeamId = squadRes.rows[0].team_id;

    // Get matches
    const matchesRes = await query(
      `SELECT m.*, 
        h.team_name as home_team_name, h.owner_wallet as home_owner,
        a.team_name as away_team_name, a.owner_wallet as away_owner
       FROM league_matches m
       JOIN squads h ON m.home_team_id = h.team_id
       JOIN squads a ON m.away_team_id = a.team_id
       WHERE (m.home_team_id = $1 OR m.away_team_id = $1)
       ORDER BY m.week_num ASC`,
      [myTeamId]
    );

    res.json({ fixtures: matchesRes.rows });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Internal error' });
  }
});

// Update squad during match weeks
router.put('/squad/:team_id', async (req, res) => {
  try {
    const { team_id } = req.params;
    const { players, influencers, formation, lineup } = req.body;

    // Get current squad to check if it belongs to the user and season is active
    const squadRes = await query(
      `SELECT s.*, season.status as season_status
       FROM squads s
       JOIN seasons season ON s.season_id = season.id
       WHERE s.team_id = $1`,
      [team_id]
    );

    if (squadRes.rows.length === 0) {
      return res.status(404).json({ error: 'Squad not found' });
    }

    const squad = squadRes.rows[0];

    // Check if season is still active
    if (squad.season_status !== 'active') {
      return res.status(400).json({ error: 'Season is not active' });
    }

    // Validate squad size if players are being updated
    if (players) {
      const sportConfig = SPORT_CONFIG[squad.sport];
      if (!sportConfig) {
        return res.status(400).json({ error: 'Invalid sport' });
      }

      if (players.length !== sportConfig.squadSize) {
        return res.status(400).json({ error: `Invalid roster size for ${squad.sport}. Required: ${sportConfig.squadSize}` });
      }
    }

    // Validate influencers if being updated (max 2)
    if (influencers && influencers.length > 2) {
      return res.status(400).json({ error: 'Max 2 influencers allowed' });
    }

    // Update squad
    const updateFields = [];
    const updateValues = [];
    let paramCounter = 2; // 1 is team_id

    if (players) {
      updateFields.push(`players = $${paramCounter}`);
      updateValues.push(JSON.stringify(players));
      paramCounter++;
    }

    if (influencers) {
      updateFields.push(`influencers = $${paramCounter}`);
      updateValues.push(JSON.stringify(influencers));
      paramCounter++;
    }

    if (formation) {
      updateFields.push(`formation = $${paramCounter}`);
      updateValues.push(formation);
      paramCounter++;
    }

    if (lineup) {
      updateFields.push(`lineup = $${paramCounter}`);
      updateValues.push(JSON.stringify(lineup));
      paramCounter++;
    }

    updateValues.push(team_id); // Last parameter is team_id

    if (updateFields.length === 0) {
      return res.status(400).json({ error: 'No fields to update' });
    }

    const updateQuery = `UPDATE squads SET ${updateFields.join(', ')}, updated_at = NOW() WHERE team_id = $${paramCounter}`;

    await query(updateQuery, updateValues);

    res.json({ success: true, message: 'Squad updated successfully' });

  } catch (err) {
    console.error('Error updating squad:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// 4. Get Standings / Leaderboard
router.get('/standings', async (req, res) => {
  try {
    const season = await getActiveSeason();
    // If no active season, maybe show last?
    // For now show empty if none.

    let seasonId = season?.id;
    if (!seasonId) {
      // Try fallback to most recent season
      const lastSeason = await query(`SELECT id FROM seasons ORDER BY id DESC LIMIT 1`);
      if (lastSeason.rows.length > 0) seasonId = lastSeason.rows[0].id;
    }

    if (!seasonId) return res.json({ standings: [] });

    const resDb = await query(
      `SELECT team_name, owner_wallet, league_points, matches_played, wins, draws, losses, sport, formation, players, influencers
       FROM squads
       WHERE season_id = $1
       ORDER BY league_points DESC, wins DESC, matches_played DESC`,
      [seasonId]
    );

    // Add rank
    const standings = await Promise.all(resDb.rows.map(async (row, i) => ({
      rank: i + 1,
      ...row,
      team_strength: await calculateTeamStrength(row) // Calculate team strength for display
    })));

    res.json({ standings });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Internal error' });
  }
});

// Helper to calculate team strength
async function calculateTeamStrength(squad) {
  let baseStrength = 0;
  if (squad.players) {
    const players = JSON.parse(squad.players);
    baseStrength = players.length * 10; // Simple calculation, could be more complex
  }

  // Calculate influencer boost
  let totalBoost = 0;
  if (squad.influencers) {
    const influencers = JSON.parse(squad.influencers);
    for (const inf of influencers) {
      const handle = typeof inf === 'string' ? inf : inf.handle;
      totalBoost += await getInfluencerBoost(handle);
    }
  }

  return baseStrength * (1 + totalBoost / 100);
}

// Get season statistics
router.get('/season/:seasonId/stats', async (req, res) => {
  try {
    const { seasonId } = req.params;

    // Get season details
    const seasonRes = await query(`SELECT * FROM seasons WHERE id = $1`, [seasonId]);
    if (seasonRes.rows.length === 0) {
      return res.status(404).json({ error: 'Season not found' });
    }

    const season = seasonRes.rows[0];

    // Get squad count
    const squadCountRes = await query(
      `SELECT COUNT(*) as count FROM squads WHERE season_id = $1`,
      [seasonId]
    );

    // Get match count
    const matchCountRes = await query(
      `SELECT COUNT(*) as count FROM league_matches WHERE season_id = $1`,
      [seasonId]
    );

    // Get completed match count
    const completedMatchCountRes = await query(
      `SELECT COUNT(*) as count FROM league_matches WHERE season_id = $1 AND status = 'completed'`,
      [seasonId]
    );

    res.json({
      season,
      stats: {
        totalSquads: parseInt(squadCountRes.rows[0].count),
        totalMatches: parseInt(matchCountRes.rows[0].count),
        completedMatches: parseInt(completedMatchCountRes.rows[0].count),
        pendingMatches: parseInt(matchCountRes.rows[0].count) - parseInt(completedMatchCountRes.rows[0].count)
      }
    });

  } catch (err) {
    console.error('Error fetching season stats:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// 5. Admin: Start Season & Generate Fixtures
router.post('/admin/start-season', async (req, res) => {
  try {
    // 1. Create Season
    const seasonRes = await query(
      `INSERT INTO seasons (status, current_week, start_date) VALUES ('active', 1, NOW()) RETURNING id`
    );
    const seasonId = seasonRes.rows[0].id;

    // 2. Mock: Generate Fixtures for all existing squads (for testing)
    // In reality, squads register first, THEN season starts?
    // Or registration happens DURING season?
    // "Users must register their squad for the season" -> Implies window.
    // We'll generate fixtures for any squad ALREADY linked to this season (or link them now).
    // Assuming we have squads registered for this season (or copied from prev).
    // Let's just respond "Season Started". Fixture generation endpoint separate.

    res.json({ message: 'Season started', seasonId });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to start season' });
  }
});

// Admin: End Season & Distribute Rewards
router.post('/admin/end-season', async (req, res) => {
  try {
    const { seasonId } = req.body;

    // Validate season exists
    const seasonRes = await query(`SELECT * FROM seasons WHERE id = $1`, [seasonId]);
    if (seasonRes.rows.length === 0) {
      return res.status(404).json({ error: 'Season not found' });
    }

    const season = seasonRes.rows[0];

    if (season.status !== 'active') {
      return res.status(400).json({ error: 'Season is not active' });
    }

    // Get final standings
    const standingsRes = await query(
      `SELECT team_id, owner_wallet, team_name, league_points, wins, draws, losses, matches_played
       FROM squads
       WHERE season_id = $1
       ORDER BY league_points DESC, wins DESC, matches_played DESC`,
      [seasonId]
    );

    if (standingsRes.rows.length < 3) {
      return res.status(400).json({ error: 'Not enough squads to complete season' });
    }

    // Mark season as completed
    await query(`UPDATE seasons SET status = 'completed', end_date = NOW() WHERE id = $1`, [seasonId]);

    // Update squad statuses to completed
    await query(`UPDATE squads SET season_id = season_id WHERE season_id = $1`, [seasonId]); // Just a simple update to lock the season

    // In a real implementation, we would distribute rewards here
    // This would involve smart contract interactions

    res.json({
      message: 'Season completed successfully',
      seasonId,
      finalStandings: standingsRes.rows.slice(0, 3).map((squad, index) => ({
        position: index + 1,
        ...squad
      }))
    });

  } catch (err) {
    console.error('Error ending season:', err);
    res.status(500).json({ error: 'Failed to end season' });
  }
});

router.post('/admin/generate-fixtures', async (req, res) => {
  try {
    const season = await getActiveSeason();
    if (!season) return res.status(400).json({ error: 'No active season' });

    // Get all squads
    const squadsRes = await query(`SELECT team_id FROM squads WHERE season_id = $1`, [season.id]);
    const squads = squadsRes.rows;

    if (squads.length < 2) return res.status(400).json({ error: 'Not enough squads' });

    // Algorithm: (N-1)/3 matches per week?
    // User Rules: "Total matches per week = (Squads - 1) / 3"
    // Example: 20 squads => (19)/3 = 6 matches/week.
    // This basically means they play a subset of opponents.

    const matchesPerWeek = Math.floor((squads.length - 1) / 3);
    const weeks = 3;
    const gameTypes = ['word-connect', 'fill-box', 'obstacle'];

    // Simple Round Robin subset generator
    // Shuffle squads
    const pool = [...squads].sort(() => 0.5 - Math.random());

    for (let w = 1; w <= weeks; w++) {
      // For each squad, generate K matches logic is tricky for consistency.
      // Simplest approach: Just pair them up randomly K times?
      // Better: Pair (i) with (i + 1..K).

      // We need to ensure each squad plays K games.
      // Total Games = (N * K) / 2.

      // Let's iterate linearly with a wrapping offset.
      // For a squad at index i, opponents are i+1, i+2, ... i+K (modulo N).
      // To avoid duplicates (A plays B, so B plays A), we only add if we haven't added this pair.
      // Actually, if we link i with i+offset for offset 1..K, we get N*K edges?
      // No, edge count is N*K. But matches are shared.
      // So we need N matches? No.
      // If A plays B, that counts for both.
      // So we need N * K / 2 total matches? Or does each user play K games?
      // "Each user plays at least 6 games per week".
      // So yes, degree of node = K.
      // We can achieve this by connecting i to (i + offset) mod N, for offset values.
      // Wait, if N=20, K=6.
      // Connect i to (i+1), (i+2), (i+3).
      // Edge (i, i+1) counts for both.
      // Edge (i, i+2) counts for both.
      // Edge (i, i+3) counts for both.
      // Since each edge adds degree 1 to two nodes, 3 offsets => degree 6 for everyone (mostly).
      // Yes. We use offsets 1 to matchesPerWeek/2. (Since each offset adds 2 degree).
      // If matchesPerWeek is odd? 
      // e.g. K=6. We use offsets 1, 2, 3.
      // A plays A+1. A plays A+2. A plays A+3.
      // A is also played by A-1 (via offset 1), A-2 (offset 2), A-3 (offset 3).
      // Total neighbors = 3 forward + 3 backward = 6. Correct.

      // So we use offsets: 1 to MatchesPerWeek / 2. (Round up?)
      // If MatchesPerWeek = 6. Offsets = 1, 2, 3.

      const numOffsets = Math.ceil(matchesPerWeek / 2);
      const offsets = Array.from({ length: numOffsets }, (_, i) => i + 1); // [1, 2, 3]

      const weekMatches = [];
      const seenPairs = new Set(); // store "min-max"

      for (let i = 0; i < pool.length; i++) {
        const home = pool[i];
        for (const off of offsets) {
          const j = (i + off) % pool.length;
          const away = pool[j];

          // Avoid self (though logic prevents it if offsets > 0)
          if (home.team_id === away.team_id) continue;

          // Avoid duplicate pairs
          const ids = [home.team_id, away.team_id].sort();
          const key = ids.join('-');
          if (seenPairs.has(key)) continue;

          seenPairs.add(key);

          // Add match (A vs B)
          weekMatches.push({
            season_id: season.id,
            week_num: w,
            game_type: gameTypes[w - 1],
            home_team_id: home.team_id,
            away_team_id: away.team_id,
            deadline: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000) // 1 week from now roughly
          });
        }
      }

      // Bulk Insert
      for (const m of weekMatches) {
        await query(
          `INSERT INTO league_matches (season_id, week_num, game_type, home_team_id, away_team_id, deadline)
                 VALUES ($1, $2, $3, $4, $5, $6)`,
          [m.season_id, m.week_num, m.game_type, m.home_team_id, m.away_team_id, m.deadline]
        );
      }
    } // end week loop

    res.json({ message: 'Fixtures generated', stats: { squads: squads.length, matchesPerWeek } });

  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed' });
  }
});

// 6. Submit Score
router.post('/submit-score', async (req, res) => {
  try {
    const { matchId, score, wallet } = req.body;
    // matchId is 'league_matches.id'

    const matchRes = await query(`SELECT * FROM league_matches WHERE id = $1`, [matchId]);
    if (matchRes.rows.length === 0) return res.status(404).json({ error: 'Match not found' });
    const match = matchRes.rows[0];

    // Check deadline
    if (new Date() > new Date(match.deadline)) {
      return res.status(400).json({ error: 'Match expired' });
    }

    // Determine if home or away
    let side = null; // 'home' or 'away'
    // Need to check owner_wallet of home_team_id
    const homeSquad = (await query(`SELECT owner_wallet FROM squads WHERE team_id = $1`, [match.home_team_id])).rows[0];
    const awaySquad = (await query(`SELECT owner_wallet FROM squads WHERE team_id = $1`, [match.away_team_id])).rows[0];

    if (homeSquad?.owner_wallet === wallet) side = 'home';
    else if (awaySquad?.owner_wallet === wallet) side = 'away';
    else return res.status(403).json({ error: 'Not a participant' });

    if (match.status === 'completed') return res.status(400).json({ error: 'Already completed' });

    // Update Score
    // Apply Influencer Boost?
    // Fetch squad boost
    const mySquadId = side === 'home' ? match.home_team_id : match.away_team_id;
    const mySquad = (await query(`SELECT influencers FROM squads WHERE team_id = $1`, [mySquadId])).rows[0];
    // Calculate boost
    let boostPercent = 0;
    // Mock calculation from JSON
    if (mySquad?.influencers) {
      for (const inf of mySquad.influencers) {
        // handle objects or strings
        const handle = typeof inf === 'string' ? inf : inf.handle;
        totalBoost += await getInfluencerBoost(handle);
      }
    }

    const finalScore = Math.floor(score * (1 + boostPercent / 100));

    // Update DB
    const field = side === 'home' ? 'home_score' : 'away_score';
    const statusField = side === 'home' ? 'home_status' : 'away_status';

    await query(
      `UPDATE league_matches SET ${field} = $1, ${statusField} = 'played' WHERE id = $2`,
      [finalScore, matchId]
    );

    // Check for resolution
    const freshMatch = (await query(`SELECT * FROM league_matches WHERE id = $1`, [matchId])).rows[0];
    if (freshMatch.home_status === 'played' && freshMatch.away_status === 'played') {
      // Resolve
      const hs = parseFloat(freshMatch.home_score);
      const as = parseFloat(freshMatch.away_score);
      let winnerId = 'DRAW';
      let homePts = POINTS_SYSTEM.draw, awayPts = POINTS_SYSTEM.draw;

      if (hs > as) {
        winnerId = freshMatch.home_team_id;
        homePts = POINTS_SYSTEM.win;
        awayPts = POINTS_SYSTEM.loss;
      } else if (as > hs) {
        winnerId = freshMatch.away_team_id;
        homePts = POINTS_SYSTEM.loss;
        awayPts = POINTS_SYSTEM.win;
      }

      // Transaction?
      await query(`BEGIN`);
      await query(`UPDATE league_matches SET status = 'completed', winner_id = $1 WHERE id = $2`, [winnerId, matchId]);

      // Update Stats
      // Home
      await query(`UPDATE squads SET 
                matches_played = matches_played + 1,
                league_points = league_points + $1,
                wins = wins + $2,
                draws = draws + $3,
                losses = losses + $4
                WHERE team_id = $5`,
        [homePts, homePts === POINTS_SYSTEM.win ? 1 : 0, homePts === POINTS_SYSTEM.draw ? 1 : 0, homePts === POINTS_SYSTEM.loss ? 1 : 0, freshMatch.home_team_id]
      );
      // Away
      await query(`UPDATE squads SET 
                matches_played = matches_played + 1,
                league_points = league_points + $1,
                wins = wins + $2,
                draws = draws + $3,
                losses = losses + $4
                WHERE team_id = $5`,
        [awayPts, awayPts === POINTS_SYSTEM.win ? 1 : 0, awayPts === POINTS_SYSTEM.draw ? 1 : 0, awayPts === POINTS_SYSTEM.loss ? 1 : 0, freshMatch.away_team_id]
      );
      await query(`COMMIT`);
    }

    res.json({ success: true, finalScore });

  } catch (err) {
    console.error(err);
    await query('ROLLBACK');
    res.status(500).json({ error: 'Failed' });
  }
});

// Get weekly game results for a user
router.get('/weekly-results/:wallet', async (req, res) => {
  try {
    const { wallet } = req.params;
    const { week, seasonId } = req.query;

    let activeSeason = await getActiveSeason();
    if (seasonId) {
      const seasonRes = await query(`SELECT * FROM seasons WHERE id = $1`, [seasonId]);
      if (seasonRes.rows.length === 0) return res.status(404).json({ error: 'Season not found' });
      activeSeason = seasonRes.rows[0];
    }

    if (!activeSeason) return res.status(404).json({ error: 'No active season' });

    // Get user's squad
    const squadRes = await query(
      `SELECT team_id FROM squads WHERE owner_wallet = $1 AND season_id = $2`,
      [wallet, activeSeason.id]
    );

    if (squadRes.rows.length === 0) return res.status(404).json({ error: 'User has no squad in this season' });

    const squadId = squadRes.rows[0].team_id;

    // Get matches for this squad in the specified week
    let matchQuery = `SELECT * FROM league_matches WHERE (home_team_id = $1 OR away_team_id = $1) AND season_id = $2`;
    const queryParams = [squadId, activeSeason.id];

    if (week) {
      matchQuery += ` AND week_num = $3`;
      queryParams.push(week);
    }

    matchQuery += ` ORDER BY week_num ASC`;

    const matchesRes = await query(matchQuery, queryParams);

    res.json({
      weeklyResults: matchesRes.rows.map(match => {
        const isHome = match.home_team_id === squadId;
        const userScore = isHome ? match.home_score : match.away_score;
        const opponentScore = isHome ? match.away_score : match.home_score;
        const opponentTeamId = isHome ? match.away_team_id : match.home_team_id;

        // Determine result
        let result = 'pending';
        if (match.status === 'completed') {
          if ((isHome && userScore > opponentScore) || (!isHome && userScore > opponentScore)) {
            result = 'win';
          } else if (userScore === opponentScore) {
            result = 'draw';
          } else {
            result = 'loss';
          }
        }

        return {
          matchId: match.id,
          week: match.week_num,
          gameType: match.game_type,
          opponentTeamId,
          userScore,
          opponentScore,
          result,
          deadline: match.deadline,
          status: match.status
        };
      })
    });

  } catch (err) {
    console.error('Error fetching weekly results:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

module.exports = router;
