const express = require('express');
const { getDatabase } = require('../../db/mongoConnection');

const router = express.Router();

// Get leaderboard
router.get('/', async (req, res) => {
  try {
    const { limit = 50, offset = 0, period = 'weekly', sortBy } = req.query;

    const db = getDatabase();

    // 1v1 Leaderboard (Aggregated Battle Wins)
    if (sortBy === 'wins') {
      const battlesCollection = db.collection('battles');

      const leaderboard = await battlesCollection.aggregate([
        // 1. Filter for valid completed battles
        {
          $match: {
            status: { $in: ['completed', 'COMPLETED'] }, // Support both cases
            winner_wallet: { $exists: true, $ne: 'draw' }
          }
        },
        // 2. Group by winner to count wins
        {
          $group: {
            _id: "$winner_wallet",
            wins: { $sum: 1 },
            lastBattle: { $first: "$$ROOT" }
          }
        },
        // 3. Sort by most wins
        { $sort: { wins: -1 } },
        // 4. Limit results
        { $limit: parseInt(limit) },
        // 5. Lookup User Details (for Handle/Avatar)
        {
          $lookup: {
            from: "users",
            localField: "_id", // winner_wallet
            foreignField: "wallet",
            as: "userDetails"
          }
        },
        {
          $unwind: {
            path: "$userDetails",
            preserveNullAndEmptyArrays: true
          }
        },
        // 6. Format Output
        {
          $project: {
            _id: 0,
            rank: { $literal: 0 }, // Placeholder
            owner_wallet: "$_id",
            owner_username: {
              $ifNull: [
                "$userDetails.username",
                {
                  $cond: {
                    if: { $eq: ["$lastBattle.player1.address", "$_id"] },
                    then: "$lastBattle.player1.username",
                    else: {
                      $cond: {
                        if: { $eq: ["$lastBattle.player2.address", "$_id"] },
                        then: "$lastBattle.player2.username",
                        else: "Unknown Battler"
                      }
                    }
                  }
                },
                "Unknown Battler"
              ]
            },
            owner_avatar: {
              $ifNull: [
                "$userDetails.avatar",
                {
                  $cond: {
                    if: { $eq: ["$lastBattle.player1.address", "$_id"] },
                    then: "$lastBattle.player1.avatar",
                    else: {
                      $cond: {
                        if: { $eq: ["$lastBattle.player2.address", "$_id"] },
                        then: "$lastBattle.player2.avatar",
                        else: null
                      }
                    }
                  }
                },
                null
              ]
            },
            score: "$wins",
            xp: { $ifNull: ["$userDetails.xp_balance", 0] },
            isUser: true
          }
        }
      ]).toArray();

      // Add ranks
      const rankedLeaderboard = leaderboard.map((entry, index) => ({
        ...entry,
        rank: parseInt(offset) + index + 1
      }));

      return res.json({ leaderboard: rankedLeaderboard });
    }

    const squadsCollection = db.collection('squads');
    const usersCollection = db.collection('users');
    const votesCollection = db.collection('votes');
    const gamesCollection = db.collection('arcade_games');

    // Determine date filter for weekly reset
    let dateFilter = {};
    if (period === 'weekly') {
      const d = new Date();
      const day = d.getDay();
      const diff = d.getDate() - day + (day === 0 ? -6 : 1); // adjust when day is sunday
      const startOfWeek = new Date(d.setDate(diff));
      startOfWeek.setHours(0, 0, 0, 0);

      dateFilter = { timestamp: { $gte: startOfWeek } };
    }

    // Find published squads
    const squads = await squadsCollection
      .find({ published: true })
      .toArray();

    // Calculate vote counts and enrich data
    const leaderboard = [];
    for (const squad of squads) {
      // Get vote count for this squad (filtered by period)
      const voteQuery = { team_id: squad.team_id, ...dateFilter };
      const voteCount = await votesCollection.countDocuments(voteQuery);

      // Get total arcade score (Sum of all games played)
      // We use aggregation to sum score for this team
      const gameStats = await gamesCollection.aggregate([
        { $match: { team_id: squad.team_id } },
        { $group: { _id: null, totalScore: { $sum: "$score" } } }
      ]).toArray();

      const arcadeTotal = gameStats.length > 0 ? (gameStats[0].totalScore || 0) : 0;

      // Get owner username
      const owner = await usersCollection.findOne({ wallet: squad.owner_wallet });

      // Score Formula:
      // ((Votes * 100) + (Squad Strength)) * (1 + (Arcade Total Score / 100,000))
      // Arcade score acts as a Multiplier. Defined by user to be reduced to avoid hefty numbers.
      const multiplier = 1 + (arcadeTotal / 100000);
      const baseScore = (voteCount * 100) + (squad.team_strength || 0);
      const score = Math.round(baseScore * multiplier);

      // Add to leaderboard array
      leaderboard.push({
        team_id: squad.team_id,
        owner_wallet: squad.owner_wallet,
        team_name: squad.team_name,
        sport: squad.sport,
        formation: squad.formation,
        players: squad.players,
        created_at: squad.created_at,
        votes_count: voteCount,
        team_strength: squad.team_strength || 0,
        arcade_score: arcadeTotal,
        score: score,
        owner_username: owner ? owner.username : null
      });
    }

    // Sort by score descending and add ranks
    leaderboard.sort((a, b) => b.score - a.score);

    // Apply pagination after sorting
    const paginatedLeaderboard = leaderboard
      .slice(parseInt(offset), parseInt(offset) + parseInt(limit))
      .map((entry, index) => ({
        ...entry,
        rank: parseInt(offset) + index + 1
      }));

    res.json({ leaderboard: paginatedLeaderboard });
  } catch (error) {
    console.error('Error fetching leaderboard:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get leaderboard stats
router.get('/stats', async (req, res) => {
  try {
    const db = getDatabase();
    const squadsCollection = db.collection('squads');
    const usersCollection = db.collection('users');
    const votesCollection = db.collection('votes');

    // Get total squads count
    const totalSquads = await squadsCollection.countDocuments({ published: true });

    // Get total votes count
    const totalVotes = await votesCollection.countDocuments({});

    // Get total users count
    const totalUsers = await usersCollection.countDocuments({});

    res.json({
      totalSquads,
      totalVotes,
      totalUsers
    });
  } catch (error) {
    console.error('Error fetching leaderboard stats:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get archived leaderboard (Previous Seasons)
router.get('/archive', async (req, res) => {
  try {
    const { limit = 50, offset = 0, seasonId } = req.query;

    const db = getDatabase();
    const squadsArchive = db.collection('squads_archive');

    // Build query
    let query = {};
    if (seasonId) {
      query.seasonId = seasonId;
    } else {
      // If no season specified, get the latest one
      const lastSeason = await db.collection('seasons').find().sort({ endedAt: -1 }).limit(1).toArray();
      if (lastSeason.length > 0) {
        query.seasonId = lastSeason[0].seasonId;
      } else {
        return res.json({ leaderboard: [], message: "No archived seasons found" });
      }
    }

    // Fetch archived squads
    const squads = await squadsArchive
      .find(query)
      .sort({ score: -1 }) // Assuming score is preserved
      .skip(parseInt(offset))
      .limit(parseInt(limit))
      .toArray();

    // Map to frontend format (similar to main leaderboard but assuming static data)
    const leaderboard = squads.map((squad, index) => ({
      team_id: squad.team_id,
      team_name: squad.team_name,
      sport: squad.sport,
      formation: squad.formation,
      players: squad.players,
      votes_count: squad.votes_count || squad.votes || 0, // Handle potentially different field names
      team_strength: squad.team_strength || 0,
      arcade_score: squad.arcade_score || 0,
      score: squad.score || 0,
      owner_username: squad.owner_username,
      rank: parseInt(offset) + index + 1
    }));

    res.json({ leaderboard });
  } catch (error) {
    console.error('Error fetching archived leaderboard:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

module.exports = router;