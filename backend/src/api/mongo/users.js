const express = require('express');
const { getDatabase } = require('../../db/mongoConnection');
const UserService = require('../../services/UserService');
const ProgressionService = require('../../services/ProgressionService');

const router = express.Router();

// Register a new user (Unified with UserService)
router.post('/register', async (req, res) => {
  try {
    const { wallet, username, avatarUrl } = req.body;

    if (!wallet) {
      return res.status(400).json({ error: 'Wallet address is required' });
    }

    const normalizedAddress = wallet.toLowerCase();
    const user = await UserService.getOrCreateByWallet(normalizedAddress, 8453, username, avatarUrl);

    return res.status(201).json({ user, success: true });
  } catch (error) {
    console.error('Error registering user:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

// Daily Check-in (Unified with ProgressionService)
router.post('/check-in', async (req, res) => {
  try {
    const { address, wallet } = req.body;
    const walletAddr = (address || wallet || '').toLowerCase();

    if (!walletAddr) {
      return res.status(400).json({ error: 'Wallet address is required' });
    }

    const user = await UserService.findByWallet(walletAddr);
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    const checkInResult = await ProgressionService.handleDailyCheckIn(user.id);

    // Sync legacy snake_case fields on user document for backward compatibility
    const db = getDatabase();
    await db.collection('users').updateOne(
      { id: user.id },
      {
        $set: {
          last_check_in: new Date(),
          lastCheckIn: new Date(),
          streak: checkInResult.currentStreak || user.streak || 1,
          currentStreak: checkInResult.currentStreak || user.streak || 1,
        },
        $inc: {
          total_check_ins: checkInResult.success ? 1 : 0,
        }
      }
    );

    return res.status(200).json({
      success: checkInResult.success,
      alreadyCheckedIn: !checkInResult.success,
      streak: checkInResult.currentStreak || user.streak || 1,
      currentStreak: checkInResult.currentStreak || user.streak || 1,
      longestStreak: checkInResult.longestStreak || user.longestStreak || 1,
      xpEarned: checkInResult.xpAwarded || 0,
      message: checkInResult.message || `Streak active! ${checkInResult.currentStreak} days 🔥`
    });
  } catch (error) {
    console.error('Error processing check-in:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

// Game Win XP Reward
router.post('/game-win', async (req, res) => {
  try {
    const { wallet } = req.body;
    if (!wallet) return res.status(400).json({ error: 'Wallet is required' });

    const db = getDatabase();
    const usersCollection = db.collection('users');

    const result = await usersCollection.findOneAndUpdate(
      { wallet: wallet.toLowerCase() },
      {
        $inc: {
          xp_balance: 20, // +20 XP for win
          "stats.games_won": 1
        }
      },
      { returnDocument: 'after' }
    );

    if (!result) return res.status(404).json({ error: 'User not found' });

    res.json({
      success: true,
      message: 'Game win recorded',
      newBalance: result.xp_balance,
      xpEarned: 20
    });
  } catch (error) {
    console.error('Error recording game win:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Social Task XP Reward
router.post('/social-task', async (req, res) => {
  try {
    const { wallet, taskId, rewardAmount } = req.body;
    if (!wallet || !taskId) return res.status(400).json({ error: 'Wallet and taskId required' });

    // Default reward if not specified
    const xpReward = rewardAmount || 15;

    const db = getDatabase();
    const usersCollection = db.collection('users');

    // Ideally check if task already done, but for now just award
    const result = await usersCollection.findOneAndUpdate(
      { wallet: wallet.toLowerCase() },
      {
        $inc: { xp_balance: xpReward },
        $push: { completed_tasks: taskId } // Track completed tasks
      },
      { returnDocument: 'after' }
    );

    res.json({
      success: true,
      message: 'Task completed',
      newBalance: result?.xp_balance,
      xpEarned: xpReward
    });
  } catch (error) {
    console.error('Error completing social task:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get user profile
router.get('/:wallet', async (req, res) => {
  try {
    const { wallet } = req.params;

    const db = getDatabase();
    const usersCollection = db.collection('users');
    const squadsCollection = db.collection('squads');
    const votesCollection = db.collection('votes');

    // Get user details
    const user = await usersCollection.findOne({ wallet: wallet.toLowerCase() });

    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    // START XP BACKWARD COMPATIBILITY & REPAIR
    if (user.xp_balance !== undefined && user.xp !== undefined) {
      // Scenario: User has both fields (e.g. old balance + new increment)
      // Sum them to get the true total
      user.xp = user.xp_balance + user.xp;
    } else if (user.xp === undefined) {
      // Scenario: User only has old balance
      user.xp = user.xp_balance || 0;
    }

    // Ensure backward compatibility for frontend components using xp_balance
    user.xp_balance = user.xp;

    // Update last seen
    await usersCollection.updateOne(
      { wallet: wallet.toLowerCase() },
      { $set: { last_seen: new Date() } }
    );

    // Get user's squads
    const squads = await squadsCollection.find({ owner_wallet: wallet.toLowerCase() })
      .sort({ created_at: -1 })
      .toArray();

    // Enrich squads with vote counts
    for (const squad of squads) {
      const voteCount = await votesCollection.countDocuments({ team_id: squad.team_id });
      squad.vote_count = voteCount;
      // Ensure team_strength is number
      squad.team_strength = squad.team_strength || 0;
    }

    // Get user's votes
    const votesDocs = await votesCollection.find({ voter_wallet: wallet.toLowerCase() }).toArray();
    const totalVotes = votesDocs.length;
    const votedSquadIds = votesDocs.map(v => v.team_id);

    // Get votes received by user's squads
    const userSquadIds = squads.map(squad => squad.team_id);
    const votesReceived = userSquadIds.length > 0
      ? await votesCollection.countDocuments({ team_id: { $in: userSquadIds } })
      : 0;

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