import type { NextApiRequest, NextApiResponse } from 'next';
import clientPromise from '@/lib/mongodb';

interface CacheEntry {
  data: any;
  timestamp: number;
}
let tournamentsListCache: CacheEntry | null = null;
const CACHE_TTL_MS = 6 * 1000; // 6-second memory cache

export default async function handler(
    req: NextApiRequest,
    res: NextApiResponse
) {
    if (req.method === 'GET') {
        res.setHeader('Cache-Control', 'public, s-maxage=5, stale-while-revalidate=15');

        if (tournamentsListCache && (Date.now() - tournamentsListCache.timestamp < CACHE_TTL_MS)) {
            return res.status(200).json(tournamentsListCache.data);
        }

        try {
            const client = await clientPromise;
            const db = client.db(process.env.MONGODB_DB_NAME || "baseminiappv2");
            const tournamentsCollection = db.collection('tournaments');

            const tournaments = await tournamentsCollection
                .find({ status: { $ne: 'DRAFT' } }, { projection: { logo: 0, bannerImage: 0, image: 0 } })
                .sort({ createdAt: -1 })
                .toArray();

            // Map fields for client consumption
            const mapped = tournaments.map((t: any) => ({
                ...t,
                id: t.id || t._id.toString(),
                _id: t._id.toString(),
                registeredCount: Array.isArray(t.participants) ? t.participants.length : (t.registeredCount || 0),
            }));

            tournamentsListCache = { data: mapped, timestamp: Date.now() };
            return res.status(200).json(mapped);
        } catch (error: any) {
            console.error('Error fetching tournaments:', error);
            return res.status(500).json({ error: error.message || 'Internal server error' });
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
