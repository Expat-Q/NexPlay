import { NextApiRequest, NextApiResponse } from 'next';
import clientPromise from '@/lib/mongodb';
import { ObjectId } from 'mongodb';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');

  try {
    const { tournamentId, taskId, taskType, type, userWallet, userId, privyUser, contractAddress } = req.body;

    const targetTournamentId = String(tournamentId || '').trim();
    const targetTaskId = String(taskId || '').trim();
    const targetWallet = String(userWallet || userId || '').trim().toLowerCase();

    if (!targetTournamentId || !targetTaskId) {
      return res.status(400).json({ error: 'Missing required parameters: tournamentId and taskId' });
    }

    if (!targetWallet) {
      return res.status(401).json({ error: 'Authentication required: userWallet or userId must be provided' });
    }

    const client = await clientPromise;
    const db = client.db(process.env.MONGODB_DB_NAME || 'baseminiappv2');

    // 1. Fetch Tournament to resolve task details
    let query: any = {
      $or: [{ id: targetTournamentId }, { slug: targetTournamentId }],
    };
    if (ObjectId.isValid(targetTournamentId)) {
      query.$or.push({ _id: new ObjectId(targetTournamentId) });
    }

    const tournament = await db.collection('tournaments').findOne(query);
    const tournamentTasks = Array.isArray(tournament?.socialTasks) ? tournament.socialTasks : [];
    const matchedTask = tournamentTasks.find((t: any) => String(t.id) === targetTaskId);

    // 2. Determine Task Type
    const rawType = String(
      taskType ||
      type ||
      matchedTask?.type ||
      (matchedTask?.targetUrl?.includes('discord') ? 'discord' : '') ||
      (matchedTask?.targetUrl?.includes('twitter') || matchedTask?.targetUrl?.includes('x.com') ? 'twitter' : '') ||
      (matchedTask?.description?.toLowerCase().includes('discord') ? 'discord' : '') ||
      (matchedTask?.description?.toLowerCase().includes('twitter') || matchedTask?.description?.toLowerCase().includes('follow') ? 'twitter' : '') ||
      'generic'
    ).toLowerCase();

    // 3. Fetch user records from DB for verification
    const userDoc = await db.collection('users').findOne({
      $or: [
        { id: targetWallet },
        { id: userId },
        { wallet: targetWallet },
        { wallet: { $regex: new RegExp(`^${targetWallet}$`, 'i') } },
      ],
    });

    const userIdsToCheck = [targetWallet, userId, userDoc?.id].filter(Boolean);

    // 4. Validate based on Task Type
    if (rawType.includes('discord')) {
      // Discord verification
      const hasPrivyDiscord = Boolean(
        privyUser?.discord?.username ||
        privyUser?.discord ||
        (Array.isArray(privyUser?.linkedAccounts) &&
          privyUser.linkedAccounts.some((a: any) => a.type === 'discord_oauth' || a.type === 'discord'))
      );

      const hasDbDiscord = Boolean(
        userDoc?.discord ||
        (Array.isArray(userDoc?.socialAccounts) && userDoc.socialAccounts.some((s: any) => s.provider === 'discord'))
      );

      let hasSocialRecord = false;
      if (!hasPrivyDiscord && !hasDbDiscord) {
        const socialDoc = await db.collection('social_accounts').findOne({
          provider: 'discord',
          userId: { $in: userIdsToCheck },
        });
        hasSocialRecord = Boolean(socialDoc);
      }

      if (!hasPrivyDiscord && !hasDbDiscord && !hasSocialRecord) {
        return res.status(403).json({
          success: false,
          verified: false,
          error: 'Please connect your Discord account in your profile to complete this task',
        });
      }
    } else if (rawType.includes('twitter') || rawType.includes('follow_x') || rawType.includes('follow_fc') || rawType === 'x') {
      // Twitter / X verification
      const hasPrivyTwitter = Boolean(
        privyUser?.twitter?.username ||
        privyUser?.twitter ||
        (Array.isArray(privyUser?.linkedAccounts) &&
          privyUser.linkedAccounts.some((a: any) => a.type === 'twitter_oauth' || a.type === 'twitter'))
      );

      const hasDbTwitter = Boolean(
        userDoc?.twitter ||
        (Array.isArray(userDoc?.socialAccounts) &&
          userDoc.socialAccounts.some((s: any) => s.provider === 'twitter' || s.provider === 'x'))
      );

      let hasSocialRecord = false;
      if (!hasPrivyTwitter && !hasDbTwitter) {
        const socialDoc = await db.collection('social_accounts').findOne({
          provider: { $in: ['twitter', 'x'] },
          userId: { $in: userIdsToCheck },
        });
        hasSocialRecord = Boolean(socialDoc);
      }

      if (!hasPrivyTwitter && !hasDbTwitter && !hasSocialRecord) {
        return res.status(403).json({
          success: false,
          verified: false,
          error: 'Please connect your X (Twitter) account in your profile to complete this task',
        });
      }
    } else if (rawType.includes('wallet')) {
      // Wallet validation
      if (!targetWallet.startsWith('0x') || targetWallet.length !== 42) {
        return res.status(400).json({
          success: false,
          verified: false,
          error: 'Invalid wallet address provided for wallet task verification',
        });
      }
    } else if (rawType.includes('nft') || rawType.includes('holding')) {
      // NFT Gating verification
      const targetNftContract = contractAddress || matchedTask?.contractAddress || tournament?.contractAddress;
      if (targetNftContract) {
        const { verifyNftHolding } = await import('@/lib/nftGating');
        const ownsNft = await verifyNftHolding(targetWallet, targetNftContract);
        if (!ownsNft) {
          return res.status(403).json({
            success: false,
            verified: false,
            error: `NFT holding verification failed: You must hold an NFT from ${targetNftContract}`,
          });
        }
      }
    }

    // 5. Record verified task completion
    await db.collection('task_completions').updateOne(
      {
        tournamentId: targetTournamentId,
        taskId: targetTaskId,
        userWallet: targetWallet,
      },
      {
        $set: {
          tournamentId: targetTournamentId,
          taskId: targetTaskId,
          userWallet: targetWallet,
          taskType: rawType,
          verified: true,
          verifiedAt: new Date(),
        },
      },
      { upsert: true }
    );

    console.log(`[Social Verify] Verified task ${targetTaskId} (${rawType}) for user ${targetWallet}`);

    return res.status(200).json({
      success: true,
      verified: true,
      taskId: targetTaskId,
      taskType: rawType,
      message: 'Task verified successfully',
    });
  } catch (error: any) {
    console.error('Error verifying task:', error);
    return res.status(500).json({ error: error?.message || 'Internal server error' });
  }
}
