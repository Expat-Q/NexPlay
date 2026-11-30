import type { NextApiRequest, NextApiResponse } from 'next';
import clientPromise from '@/lib/mongodb';
import crypto from 'crypto';

const JWT_SECRET = process.env.JWT_SECRET || 'bsf_super_secret_jwt_key_2026_dev';

function signJwt(payload: any, secret: string): string {
  const header = { alg: 'HS256', typ: 'JWT' };
  const encode = (obj: any) => Buffer.from(JSON.stringify(obj)).toString('base64url');
  const now = Math.floor(Date.now() / 1000);
  const fullPayload = { ...payload, iat: now, exp: now + (30 * 24 * 60 * 60) };
  const unsignedToken = `${encode(header)}.${encode(fullPayload)}`;
  const signature = crypto.createHmac('sha256', secret).update(unsignedToken).digest('base64url');
  return `${unsignedToken}.${signature}`;
}

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const { address, privyId, username, avatarUrl, email, provider } = req.body || {};

    if (!address) {
      return res.status(400).json({ error: 'Wallet address or ID is required' });
    }

    const normalizedAddress = address.toLowerCase();
    const client = await clientPromise;
    const db = client.db(process.env.MONGODB_DB_NAME || 'baseminiappv2');
    const usersCol = db.collection('users');
    const profilesCol = db.collection('profiles');

    // Query across wallet, wallet_address, or id
    const userQuery = {
      $or: [
        { wallet: normalizedAddress },
        { wallet_address: normalizedAddress },
        { id: address }
      ]
    };

    let user: any = await usersCol.findOne(userQuery);

    if (!user) {
      const finalUsername = username?.trim() || `player_${address.slice(2, 8)}`;
      const defaultUser = {
        id: address,
        wallet: normalizedAddress,
        wallet_address: normalizedAddress,
        username: finalUsername,
        avatar: avatarUrl || '/images/chess_3d.jpg',
        avatarUrl: avatarUrl || '/images/chess_3d.jpg',
        created_at: new Date(),
        xp: 0,
        xp_balance: 0,
        streak: 0,
        currentStreak: 0,
        badges: [],
        squads: [],
        provider: provider || 'social',
        email: email || null,
        privyId: privyId || null,
        profile: {
          level: 1,
          xp: 0,
          lifetimeXp: 0,
          elo: 1200,
          rank: 1,
          wins: 0,
          losses: 0,
          currentStreak: 0,
          avatar: avatarUrl || '/images/chess_3d.jpg'
        }
      };

      await usersCol.insertOne(defaultUser);
      user = defaultUser;

      await profilesCol.updateOne(
        { $or: [{ userId: address }, { walletAddress: normalizedAddress }] },
        {
          $setOnInsert: {
            userId: address,
            walletAddress: normalizedAddress,
            username: finalUsername,
            avatar: avatarUrl || '/images/chess_3d.jpg',
            level: 1,
            xp: 0,
            lifetimeXp: 0,
            elo: 1200,
            rank: 1,
            wins: 0,
            losses: 0,
            currentStreak: 0
          }
        },
        { upsert: true }
      );
    } else {
      // If user already exists and provided an updated username or avatar, sync it
      const updates: any = {};
      if (username && username !== user.username && !username.startsWith('player_') && !username.startsWith('user_')) {
        updates.username = username;
      }
      if (avatarUrl && avatarUrl !== user.avatar && !avatarUrl.includes('chess_3d')) {
        updates.avatar = avatarUrl;
        updates.avatarUrl = avatarUrl;
        updates['profile.avatar'] = avatarUrl;
      }
      if (Object.keys(updates).length > 0) {
        await usersCol.updateOne({ _id: user._id }, { $set: updates });
        user = { ...user, ...updates };
      }
    }

    const token = signJwt(
      {
        userId: user.id || address,
        address: normalizedAddress,
        role: user.role || 'user',
        isAdmin: Boolean(user.isAdmin),
        verified: true,
        provider: provider || 'social'
      },
      JWT_SECRET
    );

    return res.status(200).json({
      success: true,
      user,
      token,
      verified: true
    });
  } catch (err: any) {
    console.error('[Social Session Error]', err);
    return res.status(500).json({ error: err.message || 'Internal server error' });
  }
}
