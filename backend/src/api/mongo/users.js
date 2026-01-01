const express = require('express');
const { getDatabase } = require('../../db/mongoConnection');

const router = express.Router();

// Register a new user


router.post('/register', async (req, res) => {
  try {
    const { wallet, username } = req.body;

    if (!wallet) {
      return res.status(400).json({ error: 'Wallet address is required' });
    }

    const db = getDatabase();
    const usersCollection = db.collection('users');

    // Insert or update user
    const result = await usersCollection.updateOne(
      { wallet: wallet.toLowerCase() },
      {
        $set: {
          wallet: wallet.toLowerCase(),
          username: username || null,
          updated_at: new Date()
        },
        $setOnInsert: {
          created_at: new Date(),
          last_seen: new Date(),
          xp_balance: 20, // Welcome Bonus
          stats: { games_won: 0 }
        }
      },
      { upsert: true, returnDocument: 'after' }
    );

    // Get the updated/inserted document
    const user = await usersCollection.findOne({ wallet: wallet.toLowerCase() });

    res.status(201).json({ user });
  } catch (error) {
    console.error('Error registering user:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Daily Check-in
router.post('/check-in', async (req, res) => {
  try {
    const { address, action } = req.body;
    // Support both 'wallet' and 'address' payload keys for compatibility
    const walletAddr = (address || req.body.wallet).toLowerCase();

    if (!walletAddr) {
      return res.status(400).json({ error: 'Wallet address is required' });
    }

    const db = getDatabase();
    const usersCollection = db.collection('users');

    const user = await usersCollection.findOne({ wallet: walletAddr });
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    const now = new Date();
    // Default to epoch if first time
    const lastCheckIn = user.last_check_in ? new Date(user.last_check_in) : new Date(0);

    // Check if same day (UTC)
    const isSameDay = lastCheckIn.toDateString() === now.toDateString();

    if (isSameDay) {
      return res.status(200).json({
        success: true,
        alreadyCheckedIn: true,
        streak: user.streak || 0,
        badges: user.badges || [],
        message: "Already checked in today!"
      });
    }

    // Logic: If yesterday, increment. Else reset.
    // 86400000 ms = 1 day. Allow roughly 48h window to cover "yesterday" flexible logic
    const diffTime = Math.abs(now - lastCheckIn);
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

    // Use strictly calendar date for "yesterday"
    const yesterday = new Date(now);
    yesterday.setDate(yesterday.getDate() - 1);

    let newStreak = 1;
    let message = "Streak started!";

    if (lastCheckIn.toDateString() === yesterday.toDateString()) {
      newStreak = (user.streak || 0) + 1;
      message = `Streak increased! ${newStreak} days 🔥`;
    } else if (user.last_check_in) {
      message = "Streak reset! Come back tomorrow.";
    }

    // Badges
    const currentBadges = new Set(user.badges || []);
    const awardedBadges = [];

    if (newStreak >= 3 && !currentBadges.has('STREAK_3')) {
      currentBadges.add('STREAK_3');
      awardedBadges.push('STREAK_3');
    }
    if (newStreak >= 7 && !currentBadges.has('STREAK_7')) {
      currentBadges.add('STREAK_7');
      awardedBadges.push('STREAK_7');
    }

    // Update DB
    await usersCollection.updateOne(
      { wallet: walletAddr },
      {
        $set: {
          last_check_in: now,
          streak: newStreak,
          badges: Array.from(currentBadges),
        },
        $inc: {
          total_check_ins: 1,
          xp: 10 // +10 XP for daily streak
        }
      }
    );

    res.status(200).json({
      success: true,
      streak: newStreak,
      badges: Array.from(currentBadges),
      newBadges: awardedBadges,
      xpEarned: 10,
      message
    });

  } catch (error) {
    console.error('Error processing check-in:', error);
    res.status(500).json({ error: 'Internal server error' });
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

    if (!result || !result.value) return res.status(404).json({ error: 'User not found' });

    res.json({
      success: true,
      message: 'Game win recorded',
      newBalance: result.value.xp_balance,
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
      newBalance: result.value?.xp_balance,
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