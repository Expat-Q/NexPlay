const express = require('express');
const { getDatabase } = require('../db/mongoConnection');
const router = express.Router();
const { ObjectId } = require('mongodb');

// --- Helpers ---

const getActiveSeason = async () => {
  const db = getDatabase();
  // Find season with status 'active'
  return await db.collection('seasons').findOne({ status: 'active' });
};

const getInfluencerObj = async (handle) => {
  const db = getDatabase();
  return await db.collection('influencers').findOne({ handle });
};

const getInfluencerBoost = async (handle) => {
  const inf = await getInfluencerObj(handle);
  if (!inf) return 0;

  const f = inf.followers;
  // Tier logic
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

// Helper to calculate team strength
async function calculateTeamStrength(squad) {
  let baseStrength = 0;
  let players = [];
  if (typeof squad.players === 'string') {
    try { players = JSON.parse(squad.players); } catch (e) { players = []; }
  } else {
    players = squad.players || [];
  }

  baseStrength = players.length * 10;

  // Calculate influencer boost
  let totalBoost = 0;
  let influencers = [];
  if (typeof squad.influencers === 'string') {
    try { influencers = JSON.parse(squad.influencers); } catch (e) { influencers = []; }
  } else {
    influencers = squad.influencers || [];
  }

  for (const inf of influencers) {
    const handle = typeof inf === 'string' ? inf : inf.handle;
    totalBoost += await getInfluencerBoost(handle);
  }

  return baseStrength * (1 + totalBoost / 100);
}

// --- Configuration ---
const SPORT_CONFIG = {
  football: { squadSize: 18 },      // 11 active + 7 bench
  basketball: { squadSize: 10 },    // 5 active + 5 bench
  volleyball: { squadSize: 8 }      // 6 active + 2 bench
};
const POINTS_SYSTEM = { win: 3, draw: 1, loss: 0 };


// --- Endpoints ---

// Get available influencers endpoint
router.get('/influencers', async (req, res) => {
  try {
    const db = getDatabase();
    // Get all active influencers
    const allInfluencers = await db.collection('influencers')
      .find({ active: true })
      .sort({ followers: -1 })
      .toArray();

    // Check purchased influencers
    // In Mongo, influencers is likely stored as an array in squads.
    // We want all influencer handles that are currently in any squad's 'influencers' array
    const usedInfluencers = await db.collection('squads').distinct('influencers.handle');
    // Note: if influencers is stored as array of objects {handle, ...} use 'influencers.handle'
    // If stored as array of strings, use 'influencers'
    // Based on previous code, it seems it handles both. Let's normalize to distinct handles.

    // Alternative robust query:
    const squads = await db.collection('squads').find(
      { influencers: { $exists: true, $not: { $size: 0 } } },
      { projection: { influencers: 1 } }
    ).toArray();

    const purchasedSet = new Set();
    squads.forEach(s => {
      if (Array.isArray(s.influencers)) {
        s.influencers.forEach(i => {
          const h = typeof i === 'string' ? i : i.handle;
          if (h) purchasedSet.add(h);
        });
      }
    });

    const influencersWithAvailability = await Promise.all(allInfluencers.map(async (inf) => {
      const boostTier = await getInfluencerBoost(inf.handle);
      return {
        handle: inf.handle,
        followers: inf.followers,
        avatar_url: inf.avatar_url,
        boostTier,
        available: !purchasedSet.has(inf.handle),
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

    const db = getDatabase();
    await db.collection('influencers').updateOne(
      { handle },
      {
        $set: {
          handle,
          followers,
          avatar_url,
          active: true,
          updated_at: new Date()
        },
        $setOnInsert: { created_at: new Date() }
      },
      { upsert: true }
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
    const db = getDatabase();
    await db.collection('influencers').updateOne(
      { handle },
      { $set: { active: false } }
    );
    res.json({ success: true });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: e.message });
  }
});


// 1. Get Current Season & User Status
router.get('/status', async (req, res) => {
  try {
    const season = await getActiveSeason();
    if (!season) return res.json({ active: false });

    // Check if user is registered
    const wallet = req.query.wallet;
    let registration = null;
    if (wallet) {
      const db = getDatabase();
      registration = await db.collection('squads').findOne({
        owner_wallet: wallet.toLowerCase(),
        season_id: season.season_id // Using 'season_id' (int) or '_id' depending on setup
      });
      // Fallback: check by _id if season_id not used or check 'season_id' field in squad
      if (!registration && season._id) {
        registration = await db.collection('squads').findOne({
          owner_wallet: wallet.toLowerCase(),
          season_id: season._id
        });
      }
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
    const db = getDatabase();

    let season;
    if (seasonId) {
      // Try numeric ID first, then ObjectId
      let queryId = parseInt(seasonId);
      if (isNaN(queryId)) queryId = new ObjectId(seasonId); // if using ObjectIds

      season = await db.collection('seasons').findOne({
        $or: [{ season_id: parseInt(seasonId) }, { _id: queryId }]
      });
    } else {
      season = await getActiveSeason();
    }

    if (!season) return res.status(404).json({ error: 'No active season' });

    // Identify season ID to verify against
    const targetSeasonId = season.season_id || season._id;

    const squad = await db.collection('squads').findOne({
      owner_wallet: wallet.toLowerCase(),
      season_id: targetSeasonId
    });

    if (!squad) {
      return res.status(404).json({ error: 'Squad not found' });
    }

    // Calculate strength using helper
    const strengthMetrics = await calculateTeamStrength(squad);

    // strengthMetrics returns raw number. We can decompose if needed or just recalculate fields
    // Re-calculating fields for response
    // Actually calculateTeamStrength returned totalStrength. 
    // Let's inline the logic or use the helper carefully.

    // To match response format:
    let baseStrength = 0;
    let players = Array.isArray(squad.players) ? squad.players : [];
    baseStrength = players.length * 10;

    let totalBoost = 0;
    let influencers = Array.isArray(squad.influencers) ? squad.influencers : [];
    for (const inf of influencers) {
      const h = typeof inf === 'string' ? inf : inf.handle;
      totalBoost += await getInfluencerBoost(h);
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
    const { wallet, sport, team_name, players, influencers, tx_hash, formation, lineup } = req.body;

    if (!wallet || !sport || !team_name || !tx_hash) {
      return res.status(400).json({ error: 'Missing fields' });
    }

    const db = getDatabase();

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
    if (infList.length > 0) {
      // Find all squads with these influencers
      const handles = infList.map(i => (typeof i === 'string' ? i : i.handle));

      // Find if any handle is already used in a squad's influencer list
      const existing = await db.collection('squads').findOne({
        'influencers.handle': { $in: handles }
        // Note: need to ensure we check specific structure. 
        // If storing objects {handle: 'x'}, verifying via 'influencers.handle'.
        // If some stored as strings, this query might miss.
        // Safest to standardize storage. Let's assume we store objects {handle: 'x'} from now on.
      });

      // Also check simple string array if legacy
      const existingLegacy = await db.collection('squads').findOne({
        influencers: { $in: handles }
      });

      if (existing || existingLegacy) {
        return res.status(400).json({ error: `One or more influencers unavailable` });
      }
    }

    const targetSeasonId = season.season_id || season._id;
    const team_id = `season_${targetSeasonId}_${wallet}_${Date.now()}`;

    const newSquad = {
      team_id,
      owner_wallet: wallet.toLowerCase(),
      team_name,
      sport,
      players: players || [], // Array
      influencers: infList || [], // Array
      season_id: targetSeasonId,
      league_points: 0,
      matches_played: 0,
      published: true,
      published_tx: tx_hash,
      formation,
      lineup: lineup || {},
      wins: 0,
      draws: 0,
      losses: 0,
      created_at: new Date(),
      updated_at: new Date()
    };

    await db.collection('squads').insertOne(newSquad);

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
    // Wallet is now optional. If provided, we highlight/prioritize user matches if needed,
    // but we return the full schedule for the feed.

    const db = getDatabase();

    // Find active season
    const season = await getActiveSeason();
    if (!season) return res.json({ fixtures: [] });

    const targetSeasonId = season.season_id || season._id;

    // Aggregation to get matches with team info
    const pipeline = [
      {
        $match: {
          season_id: targetSeasonId,
          // Optional: Filter by week if needed? Frontend filters by week. 
          // Let's filter by current week + next week to optimize payload?
          // For now, returning all for the season is okay for small scale, 
          // but strictly we should probably query params.
          // Let's keep it simple: Return all for season (MVP).
        }
      },
      { $sort: { week_num: 1, created_at: -1 } },
      { $limit: 300 }, // Safety limit
      // Join Home Team
      {
        $lookup: {
          from: 'squads',
          localField: 'home_team_id',
          foreignField: 'team_id',
          as: 'home_team_info'
        }
      },
      // Join Away Team
      {
        $lookup: {
          from: 'squads',
          localField: 'away_team_id',
          foreignField: 'team_id',
          as: 'away_team_info'
        }
      },
      { $unwind: { path: '$home_team_info', preserveNullAndEmptyArrays: true } },
      { $unwind: { path: '$away_team_info', preserveNullAndEmptyArrays: true } },
      {
        $project: {
          id: '$_id',
          season_id: 1, week_num: 1, game_type: 1,
          home_team_id: 1, away_team_id: 1,
          home_score: 1, away_score: 1,
          home_status: 1, away_status: 1,
          status: 1, winner_id: 1, deadline: 1,
          // Map team names and owners
          home_team_name: '$home_team_info.team_name',
          home_owner: '$home_team_info.owner_wallet',
          away_team_name: '$away_team_info.team_name',
          away_owner: '$away_team_info.owner_wallet'
        }
      }
    ];

    const matches = await db.collection('matches').aggregate(pipeline).toArray();

    res.json({ fixtures: matches });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Internal error' });
  }
});

// Update squad
router.put('/squad/:team_id', async (req, res) => {
  try {
    const { team_id } = req.params;
    const { players, influencers, formation, lineup } = req.body;
    const db = getDatabase();

    // Check squad and season status
    // Complex join to verify season status is tricky in one go update, so read first.
    const squad = await db.collection('squads').findOne({ team_id });

    if (!squad) return res.status(404).json({ error: 'Squad not found' });

    // Check season status
    const season = await db.collection('seasons').findOne({
      $or: [{ season_id: squad.season_id }, { _id: squad.season_id }]
    });

    if (!season || season.status !== 'active') {
      return res.status(400).json({ error: 'Season is not active' });
    }

    // Validations...
    if (players) {
      const sportConfig = SPORT_CONFIG[squad.sport];
      if (sportConfig && players.length !== sportConfig.squadSize) {
        return res.status(400).json({ error: `Invalid roster size. Required: ${sportConfig.squadSize}` });
      }
    }
    if (influencers && influencers.length > 2) {
      return res.status(400).json({ error: 'Max 2 influencers' });
    }

    // Update
    const updates = { updated_at: new Date() };
    if (players) updates.players = players;
    if (influencers) updates.influencers = influencers;
    if (formation) updates.formation = formation;
    if (lineup) updates.lineup = lineup;

    await db.collection('squads').updateOne(
      { team_id },
      { $set: updates }
    );

    res.json({ success: true, message: 'Squad updated successfully' });

  } catch (err) {
    console.error('Error updating squad:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// 4. Get Standings
router.get('/standings', async (req, res) => {
  try {
    const db = getDatabase();
    let season = await getActiveSeason();

    if (!season) {
      // Fallback to most recent season
      season = await db.collection('seasons').find({}).sort({ season_id: -1 }).limit(1).next();
    }

    if (!season) return res.json({ standings: [] });

    const targetSeasonId = season.season_id || season._id;

    const squads = await db.collection('squads')
      .find({ season_id: targetSeasonId })
      .sort({ league_points: -1, wins: -1, matches_played: -1 })
      .toArray();

    // Add rank and strength calculation
    const standings = await Promise.all(squads.map(async (row, i) => ({
      rank: i + 1,
      ...row,
      team_strength: await calculateTeamStrength(row)
    })));

    res.json({ standings });

  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Internal error' });
  }
});

// 6. Submit Score
router.post('/submit-score', async (req, res) => {
  try {
    const { matchId, score, wallet } = req.body;
    const db = getDatabase();

    // matchId is ObjectId? Or string? schema said serial id. 
    // In Mongo let's assume we use _id as ObjectId.
    // Frontend sends matchId.
    let mId;
    try { mId = new ObjectId(matchId); } catch (e) { mId = matchId; } // Flexible

    const match = await db.collection('matches').findOne({ _id: mId });
    if (!match) return res.status(404).json({ error: 'Match not found' });

    if (match.deadline && new Date() > new Date(match.deadline)) {
      return res.status(400).json({ error: 'Match expired' });
    }

    // Determine side
    // Fetch owner wallets
    const homeTeam = await db.collection('squads').findOne({ team_id: match.home_team_id });
    const awayTeam = await db.collection('squads').findOne({ team_id: match.away_team_id });

    let side = null;
    if (homeTeam?.owner_wallet === wallet.toLowerCase()) side = 'home';
    else if (awayTeam?.owner_wallet === wallet.toLowerCase()) side = 'away';
    else return res.status(403).json({ error: 'Not a participant' });

    if (match.status === 'completed') return res.status(400).json({ error: 'Already completed' });

    // Update Score & Status
    const fieldScore = side === 'home' ? 'home_score' : 'away_score';
    const fieldStatus = side === 'home' ? 'home_status' : 'away_status';

    // Apply Boost? Logic same as before.
    let totalBoost = 0;
    const myTeam = side === 'home' ? homeTeam : awayTeam;
    let influencers = Array.isArray(myTeam.influencers) ? myTeam.influencers : [];
    for (const inf of influencers) {
      const h = typeof inf === 'string' ? inf : inf.handle;
      totalBoost += await getInfluencerBoost(h);
    }
    const finalScore = Math.floor(score * (1 + totalBoost / 100));

    await db.collection('matches').updateOne(
      { _id: mId },
      {
        $set: {
          [fieldScore]: finalScore,
          [fieldStatus]: 'played'
        }
      }
    );

    // Check Resolution
    const freshMatch = await db.collection('matches').findOne({ _id: mId });
    if (freshMatch.home_status === 'played' && freshMatch.away_status === 'played') {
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

      // Transaction ideally, but sequential updates ok for MVP
      await db.collection('matches').updateOne(
        { _id: mId },
        { $set: { status: 'completed', winner_id: winnerId } }
      );

      // Update Stats Home
      await db.collection('squads').updateOne(
        { team_id: match.home_team_id },
        {
          $inc: {
            matches_played: 1,
            league_points: homePts,
            wins: homePts === POINTS_SYSTEM.win ? 1 : 0,
            draws: homePts === POINTS_SYSTEM.draw ? 1 : 0,
            losses: homePts === POINTS_SYSTEM.loss ? 1 : 0
          }
        }
      );
      // Update Stats Away
      await db.collection('squads').updateOne(
        { team_id: match.away_team_id },
        {
          $inc: {
            matches_played: 1,
            league_points: awayPts,
            wins: awayPts === POINTS_SYSTEM.win ? 1 : 0,
            draws: awayPts === POINTS_SYSTEM.draw ? 1 : 0,
            losses: awayPts === POINTS_SYSTEM.loss ? 1 : 0
          }
        }
      );
    }

    res.json({ success: true, message: 'Score submitted' });

  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Should have worked' });
  }
});

// Admin: Start Season
router.post('/admin/start-season', async (req, res) => {
  try {
    const db = getDatabase();
    // Use an auto-increment or just Date.now() for simple int ID if needed, or ObjectId.
    // Let's use simple int season_id to match front-end expectancies if any.
    const lastSeason = await db.collection('seasons').find({}).sort({ season_id: -1 }).limit(1).next();
    const nextId = (lastSeason?.season_id || 0) + 1;

    const newSeason = {
      season_id: nextId,
      status: 'active',
      current_week: 1,
      start_date: new Date(),
      created_at: new Date()
    };

    await db.collection('seasons').insertOne(newSeason);

    // Optionally close old seasons
    await db.collection('seasons').updateMany(
      { season_id: { $ne: nextId }, status: 'active' },
      { $set: { status: 'completed', end_date: new Date() } }
    );

    res.json({ message: 'Season started', seasonId: nextId });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to start season' });
  }
});

// Admin: Generate Fixtures
router.post('/admin/generate-fixtures', async (req, res) => {
  try {
    const db = getDatabase();
    const season = await getActiveSeason();
    if (!season) return res.status(400).json({ error: 'No active season' });

    const targetSeasonId = season.season_id || season._id;

    const squads = await db.collection('squads').find({ season_id: targetSeasonId }).toArray();
    if (squads.length < 2) return res.status(400).json({ error: 'Not enough squads' });

    const matchesPerWeek = Math.floor((squads.length - 1) / 3);
    const weeks = 3;
    const gameTypes = ['word-connect', 'fill-box', 'obstacle'];
    const pool = [...squads].sort(() => 0.5 - Math.random());

    const numOffsets = Math.ceil(matchesPerWeek / 2);
    const offsets = Array.from({ length: numOffsets }, (_, i) => i + 1);

    const allMatches = [];
    const seenPairs = new Set();

    for (let w = 1; w <= weeks; w++) {
      for (let i = 0; i < pool.length; i++) {
        const home = pool[i];
        for (const off of offsets) {
          const j = (i + off) % pool.length;
          const away = pool[j];
          if (home.team_id === away.team_id) continue;

          const ids = [home.team_id, away.team_id].sort();
          const key = `${w}-${ids.join('-')}`; // Key unique per week? Or per season?
          // Logic was: seenPairs across "this batch". 
          // In the original code, `seenPairs` was outside week loop? No, inside. 
          // Wait, original: `const seenPairs = new Set();` inside the week loop. Correct.
          // So we play same people multiple weeks?
          // "Game Type" differs.
          if (seenPairs.has(key)) continue;
          seenPairs.add(key);

          allMatches.push({
            season_id: targetSeasonId,
            week_num: w,
            game_type: gameTypes[w - 1] || 'default',
            home_team_id: home.team_id,
            away_team_id: away.team_id,
            home_score: 0,
            away_score: 0,
            home_status: 'pending',
            away_status: 'pending',
            status: 'pending',
            deadline: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
            created_at: new Date()
          });
        }
      }
    }

    if (allMatches.length > 0) {
      await db.collection('matches').insertMany(allMatches);
    }

    res.json({ message: 'Fixtures generated', stats: { squads: squads.length, matches: allMatches.length } });

  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed' });
  }
});


// --- League Settings Routes ---

// GET /api/league/settings
router.get('/settings', async (req, res) => {
  try {
    const db = getDatabase();
    const settings = await db.collection('league_settings').findOne({ id: 'global_settings' });

    // Default settings if not found
    const defaultSettings = {
      reward_pool: {
        amount: 50,
        currency: 'USDC',
        distribution: { '1st': 25, '2nd': 15, '3rd': 10 },
        allocation: { creator: 60, players: 30, treasury: 10 }
      }
    };

    res.json({ settings: settings || defaultSettings });
  } catch (error) {
    console.error('Error fetching league settings:', error);
    res.status(500).json({ error: 'Failed to fetch settings' });
  }
});

// POST /api/league/settings (Admin only - verified by frontend for now, usually needs middleware)
router.post('/settings', async (req, res) => {
  try {
    const { reward_pool } = req.body;
    if (!reward_pool) return res.status(400).json({ error: 'Missing reward_pool data' });

    const db = getDatabase();
    await db.collection('league_settings').updateOne(
      { id: 'global_settings' },
      { $set: { id: 'global_settings', reward_pool, updated_at: new Date() } },
      { upsert: true }
    );

    res.json({ success: true });
  } catch (error) {
    console.error('Error updating league settings:', error);
    res.status(500).json({ error: 'Failed to update settings' });
  }
});

module.exports = router;
