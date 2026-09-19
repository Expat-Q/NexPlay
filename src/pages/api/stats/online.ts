import { NextApiRequest, NextApiResponse } from 'next';
import clientPromise from '@/lib/mongodb';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', ['GET']);
    return res.status(405).end(`Method ${req.method} Not Allowed`);
  }

  // Set short cache control with stale-while-revalidate
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');

  try {
    const client = await clientPromise;
    const db = client.db(process.env.MONGODB_DB_NAME || 'baseminiappv2');

    // Recent active timeframe (past 15 minutes)
    const fifteenMinsAgo = new Date(Date.now() - 15 * 60 * 1000);
    const fifteenMinsAgoIso = fifteenMinsAgo.toISOString();
    const fifteenMinsAgoTs = fifteenMinsAgo.getTime();

    // 1. Query active or recent game sessions
    const activeSessions = await db.collection('game_sessions').find({
      $or: [
        { status: { $in: ['ACTIVE', 'WAITING', 'IN_PROGRESS'] } },
        { updatedAt: { $gte: fifteenMinsAgo } },
        { updatedAt: { $gte: fifteenMinsAgoIso } },
        { updatedAt: { $gte: fifteenMinsAgoTs } },
        { createdAt: { $gte: fifteenMinsAgo } },
        { createdAt: { $gte: fifteenMinsAgoIso } },
        { createdAt: { $gte: fifteenMinsAgoTs } },
      ]
    }).toArray().catch(() => []);

    // 2. Count active players per game type from sessions
    let chessActive = 0;
    let checkersActive = 0;
    let ludoActive = 0;

    activeSessions.forEach((s: any) => {
      const gType = (s.gameType || '').toUpperCase();
      const count = (s.player1Id ? 1 : 0) + (s.player2Id ? 1 : 0) || 1;
      if (gType === 'CHECKERS') checkersActive += count;
      else if (gType === 'LUDO') ludoActive += count;
      else chessActive += count;
    });

    // 3. Count recent active users in database
    const recentUsersCount = await db.collection('users').countDocuments({
      $or: [
        { updatedAt: { $gte: fifteenMinsAgo } },
        { updatedAt: { $gte: fifteenMinsAgoIso } },
        { updatedAt: { $gte: fifteenMinsAgoTs } },
        { lastActive: { $gte: fifteenMinsAgo } },
        { lastLogin: { $gte: fifteenMinsAgo } },
      ]
    }).catch(() => 0);

    const totalActive = Math.max(
      recentUsersCount,
      chessActive + checkersActive + ludoActive,
      1 // Current active user browsing
    );

    // Distribute total dynamically if no active sessions are isolated to a single game
    const finalChess = Math.max(chessActive, Math.ceil(totalActive * 0.45));
    const finalCheckers = Math.max(checkersActive, Math.ceil(totalActive * 0.30));
    const finalLudo = Math.max(ludoActive, Math.max(1, totalActive - finalChess - finalCheckers));

    return res.status(200).json({
      success: true,
      data: {
        total: totalActive,
        chess: finalChess,
        checkers: finalCheckers,
        ludo: finalLudo,
        timestamp: Date.now(),
      }
    });
  } catch (error) {
    console.warn('[API stats/online warning]:', error);
    // Graceful fallback for offline DB
    return res.status(200).json({
      success: true,
      data: {
        total: 1,
        chess: 1,
        checkers: 1,
        ludo: 1,
        timestamp: Date.now(),
      }
    });
  }
}
