import type { NextApiRequest, NextApiResponse } from 'next';
import clientPromise from '@/lib/mongodb';

interface CacheEntry {
  data: any;
  timestamp: number;
}
let tournamentsListCache: CacheEntry | null = null;
const CACHE_TTL_MS = 20 * 1000; // 20-second high-speed memory cache

function sanitizeTournamentImage(banner: any, gameType: string): string {
    if (!banner || typeof banner !== 'string') {
        return gameType === 'CHECKERS' ? '/images/checkers_3d.jpg' : gameType === 'LUDO' ? '/images/ludo_3d.jpg' : '/images/chess_3d.jpg';
    }
    // If it's a huge raw data URL (> 80KB), fall back to fast static 3D graphics to keep list payload ultra-lean
    if (banner.startsWith('data:') && banner.length > 80000) {
        return gameType === 'CHECKERS' ? '/images/checkers_3d.jpg' : gameType === 'LUDO' ? '/images/ludo_3d.jpg' : '/images/chess_3d.jpg';
    }
    return banner;
}

export default async function handler(
    req: NextApiRequest,
    res: NextApiResponse
) {
    if (req.method === 'GET') {
        res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
        res.setHeader('Pragma', 'no-cache');
        res.setHeader('Expires', '0');

        if (tournamentsListCache && (Date.now() - tournamentsListCache.timestamp < 3000)) {
            return res.status(200).json(tournamentsListCache.data);
        }

        try {
            // Fast race against MongoDB: 8s maximum before instant fallback
            const timeoutPromise = new Promise((_, reject) => 
                setTimeout(() => reject(new Error('MONGODB_TIMEOUT')), 8000)
            );

            let tournaments: any[] = [];
            try {
                const client = await Promise.race([clientPromise, timeoutPromise]) as any;
                const db = client.db(process.env.MONGODB_DB_NAME || "baseminiappv2");
                const tournamentsCollection = db.collection('tournaments');

                tournaments = await tournamentsCollection
                    .find({ status: { $ne: 'DRAFT' } }, { projection: { logo: 0 } })
                    .sort({ createdAt: -1 })
                    .limit(50)
                    .toArray();
            } catch (dbErr: any) {
                // Direct Mongo DNS or connection stalled, load snapshot cache instantly
                try {
                    const fs = require('fs');
                    const path = require('path');
                    const cacheFile = path.resolve(process.cwd(), 'src/pages/api/tournaments/tournaments_cache.json');
                    if (fs.existsSync(cacheFile)) {
                        tournaments = JSON.parse(fs.readFileSync(cacheFile, 'utf8'));
                    }
                } catch (fsErr) {}
            }

            // Map fields and sanitize bloated images
            const mapped = tournaments.map((t: any) => {
                const gameKey = (t.gameType || t.gameKey || 'CHESS').toUpperCase();
                const cleanBanner = sanitizeTournamentImage(t.bannerImage || t.image, gameKey);
                return {
                    ...t,
                    id: t.id || t._id?.toString() || '',
                    _id: t._id?.toString() || t.id || '',
                    bannerImage: cleanBanner,
                    image: cleanBanner,
                    registeredCount: Array.isArray(t.participants) ? t.participants.length : (t.registeredCount || 0),
                };
            });

            tournamentsListCache = { data: mapped, timestamp: Date.now() };
            return res.status(200).json(mapped);
        } catch (error: any) {
            console.error('Error fetching tournaments:', error);
            // If cache exists even if expired, return it rather than a 500 error
            if (tournamentsListCache) {
                return res.status(200).json(tournamentsListCache.data);
            }
            return res.status(200).json([]);
        }
    } else if (req.method === 'POST') {
        tournamentsListCache = null; // bust cache on new tournament
        try {
            const { name, sport, size, entryFee, prizePool, gameType, gameKey, title } = req.body || {};

            const tournamentName = name || title;
            if (!tournamentName) {
                return res.status(400).json({ error: 'Missing required tournament name or title' });
            }

            const client = await clientPromise;
            const db = client.db(process.env.MONGODB_DB_NAME || "baseminiappv2");
            const tournamentsCollection = db.collection('tournaments');

            const tournamentId = `tourney_${Date.now()}`;
            const maxPlayers = Number(size) || 8;

            const newTournament = {
                id: tournamentId,
                name: tournamentName,
                title: tournamentName,
                sport: sport || 'Chess',
                gameType: gameType || 'CHESS',
                gameKey: gameKey || 'chess',
                size: maxPlayers,
                maxPlayers: maxPlayers,
                entryFee: entryFee || "0",
                prizePool: prizePool || "0 ETH",
                status: 'OPEN',
                createdAt: new Date().toISOString(),
                participants: [],
                rounds: [],
                matches: [],
                winner: undefined
            };

            const result = await tournamentsCollection.insertOne(newTournament);
            return res.status(201).json({ ...newTournament, _id: result.insertedId.toString() });
        } catch (error: any) {
            console.error('Error creating tournament:', error);
            return res.status(500).json({ error: error.message || 'Internal server error' });
        }
    } else {
        res.setHeader('Allow', ['GET', 'POST']);
        return res.status(405).end(`Method ${req.method} Not Allowed`);
    }
}
