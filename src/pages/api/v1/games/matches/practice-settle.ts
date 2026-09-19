import type { NextApiRequest, NextApiResponse } from 'next';
import clientPromise from '@/lib/mongodb';
import { calculateLevelFromXP } from '@/utils/user';
import { v4 as uuidv4 } from 'uuid';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', ['POST']);
    return res.status(405).end(`Method ${req.method} Not Allowed`);
  }

  try {
    const { gameType = 'CHESS', outcome = 1, address } = req.body || {};
    const numericOutcome = Number(outcome);
    if (![0, 0.5, 1].includes(numericOutcome)) {
      return res.status(400).json({ error: 'outcome must be 0, 0.5 or 1' });
    }

    const normalizedGame = String(gameType).toUpperCase();
    if (!['CHESS', 'CHECKERS', 'LUDO'].includes(normalizedGame)) {
      return res.status(400).json({ error: 'Unsupported gameType' });
    }

    // Resolve user ID / address from auth header or body
    let userId = address;
    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith('Bearer ')) {
      try {
        const token = authHeader.substring(7);
        const payload = JSON.parse(Buffer.from(token.split('.')[1], 'base64').toString());
        userId = payload.userId || payload.address || userId;
      } catch (e) {}
    }

    if (!userId) {
      userId = 'guest_player';
    }

    const client = await clientPromise;
    const db = client.db(process.env.MONGODB_DB_NAME || 'baseminiappv2');
    const usersCol = db.collection('users');
    const profilesCol = db.collection('profiles');
    const ratingsCol = db.collection('game_ratings');
    const xpCol = db.collection('xp_transactions');

    const strUserId = String(userId);
    const normalizedAddress = strUserId.toLowerCase();

    const userDoc: any = await usersCol.findOne({
      $or: [
        { id: strUserId },
        { wallet: normalizedAddress },
        { wallet_address: normalizedAddress }
      ]
    });

    const profileDoc: any = (await profilesCol.findOne({
      $or: [
        { userId: strUserId },
        { userId: userDoc?.id },
        { walletAddress: normalizedAddress }
      ]
    })) || {};

    const ratingDoc: any = await ratingsCol.findOne({
      $or: [
        { userId: strUserId, gameType: normalizedGame },
        { userId: userDoc?.id, gameType: normalizedGame }
      ]
    });

    const currentElo = ratingDoc?.rating || profileDoc?.elo || userDoc?.elo || 1200;
    const currentStreak = profileDoc?.currentStreak || userDoc?.currentStreak || 0;
    const longestStreak = profileDoc?.longestStreak || userDoc?.longestStreak || currentStreak;

    // Elo Delta for Practice Mode
    let eloDelta = 0;
    if (numericOutcome === 1) {
      eloDelta = currentElo < 1300 ? 8 : 2;
    } else if (numericOutcome === 0) {
      eloDelta = -4;
    }
    const newElo = Math.max(100, currentElo + eloDelta);

    // XP Award (Winner: 30 XP, Draw: 15 XP, Defeat: 10 XP)
    const xpAward = numericOutcome === 1 ? 30 : (numericOutcome === 0.5 ? 15 : 10);
    const oldXp = profileDoc?.lifetimeXp || profileDoc?.xp || userDoc?.xp || 0;
    const currentLifetimeXp = oldXp + xpAward;

    const oldLevelDetails = calculateLevelFromXP(oldXp);
    const newLevelDetails = calculateLevelFromXP(currentLifetimeXp);
    const isLevelUp = newLevelDetails.level > oldLevelDetails.level;

    const newStreak = numericOutcome === 1 ? currentStreak + 1 : (numericOutcome === 0 ? 0 : currentStreak);
    const newHighest = Math.max(longestStreak, newStreak);

    // Update MongoDB
    if (userDoc) {
      await usersCol.updateOne(
        { _id: userDoc._id },
        {
          $set: {
            elo: newElo,
            level: newLevelDetails.level,
            currentStreak: newStreak,
            longestStreak: newHighest,
            updatedAt: new Date()
          },
          $inc: {
            xp: xpAward,
            xp_balance: xpAward,
            'stats.games_played': 1,
            'stats.games_won': numericOutcome === 1 ? 1 : 0,
            'stats.games_lost': numericOutcome === 0 ? 1 : 0
          }
        }
      );
    }

    await profilesCol.updateOne(
      { $or: [{ userId: strUserId }, { userId: userDoc?.id || strUserId }] },
      {
        $set: {
          elo: newElo,
          level: newLevelDetails.level,
          currentStreak: newStreak,
          longestStreak: newHighest,
          updatedAt: new Date()
        },
        $inc: {
          lifetimeXp: xpAward,
          xp: xpAward,
          wins: numericOutcome === 1 ? 1 : 0,
          losses: numericOutcome === 0 ? 1 : 0,
          draws: numericOutcome === 0.5 ? 1 : 0,
          totalGames: 1
        }
      },
      { upsert: true }
    );

    await ratingsCol.updateOne(
      { $or: [{ userId: strUserId }, { userId: userDoc?.id || strUserId }], gameType: normalizedGame },
      {
        $set: {
          rating: newElo,
          updatedAt: new Date()
        },
        $inc: {
          wins: numericOutcome === 1 ? 1 : 0,
          losses: numericOutcome === 0 ? 1 : 0,
          draws: numericOutcome === 0.5 ? 1 : 0
        }
      },
      { upsert: true }
    );

    await xpCol.insertOne({
      id: uuidv4(),
      userId: strUserId,
      amount: xpAward,
      source: 'PRACTICE_MATCH',
      description: `${normalizedGame} Practice Match (${numericOutcome === 1 ? 'Victory' : numericOutcome === 0.5 ? 'Draw' : 'Defeat'})`,
      createdAt: new Date()
    });

    return res.status(200).json({
      success: true,
      data: {
        oldElo: currentElo,
        newElo,
        eloDelta,
        xpGained: xpAward,
        currentXp: currentLifetimeXp,
        currentLevel: newLevelDetails.level,
        currentStreak: newStreak,
        highestStreak: newHighest,
        isLevelUp
      }
    });
  } catch (error: any) {
    console.error('Practice Settlement Error:', error);
    return res.status(500).json({ error: 'Internal Server Error' });
  }
}
