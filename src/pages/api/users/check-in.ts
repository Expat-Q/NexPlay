import type { NextApiRequest, NextApiResponse } from 'next';
import clientPromise from '@/lib/mongodb';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
    if (req.method !== 'POST') {
        res.setHeader('Allow', ['POST']);
        return res.status(405).end(`Method ${req.method} Not Allowed`);
    }

    const { action, address } = req.body;

    if (!address) {
        return res.status(400).json({ error: 'Missing address' });
    }

    if (action !== 'check-in') {
        return res.status(400).json({ error: 'Invalid action' });
    }

    try {
        const client = await clientPromise;
        const db = client.db(process.env.MONGODB_DB_NAME || "baseminiappv2");
        const usersCol = db.collection("users");
        const profilesCol = db.collection("profiles");

        const normalizedAddress = address.toLowerCase();
        const userQuery = {
            $or: [
                { wallet: normalizedAddress },
                { wallet_address: normalizedAddress },
                { id: address }
            ]
        };

        let user: any = await usersCol.findOne(userQuery);

        if (!user) {
            console.log(`[Check-in] User ${address} missing. Auto-registering...`);
            const defaultUser = {
                id: address,
                wallet: normalizedAddress,
                wallet_address: normalizedAddress,
                username: `User_${address.slice(0, 6)}`,
                created_at: new Date(),
                xp: 0,
                xp_balance: 0,
                streak: 0,
                currentStreak: 0,
                badges: [],
                squads: []
            };
            await usersCol.insertOne(defaultUser);
            user = defaultUser;
        }

        const userForCheckin: any = user || {
            wallet: normalizedAddress,
            wallet_address: normalizedAddress,
            streak: 0,
            currentStreak: 0,
            badges: [],
            xp: 0,
            last_check_in: null
        };

        const now = Date.now();
        const lastLogin = userForCheckin.last_check_in
            ? new Date(userForCheckin.last_check_in)
            : (userForCheckin.last_checkin ? new Date(userForCheckin.last_checkin) : new Date(0));

        const today = new Date(now);
        const isSameDay = lastLogin.toDateString() === today.toDateString();

        if (isSameDay) {
            return res.status(200).json({
                success: true,
                alreadyCheckedIn: true,
                streak: userForCheckin.currentStreak || userForCheckin.streak || 1,
                currentStreak: userForCheckin.currentStreak || userForCheckin.streak || 1,
                badges: userForCheckin.badges || [],
                xp: userForCheckin.xp || 0,
                xpAwarded: 0,
                message: "Already checked in today!"
            });
        }

        // --- STREAK LOGIC ---
        let newStreak = 1;
        let message = "First check-in! Streak 1.";

        const yesterday = new Date(now - 86400000);
        const currentStreakVal = userForCheckin.currentStreak || userForCheckin.streak || 0;

        if (lastLogin.toDateString() === yesterday.toDateString()) {
            newStreak = currentStreakVal + 1;
            message = `Streak increased! ${newStreak} days 🔥`;
        } else {
            newStreak = 1;
            message = currentStreakVal === 0 ? "Streak started! Day 1." : "Streak reset! Back to 1.";
        }

        const currentBadges = new Set(userForCheckin.badges || []);
        const awardedBadges: string[] = [];

        const milestones = [
            { days: 3, badge: 'STREAK_3' },
            { days: 7, badge: 'STREAK_7' },
            { days: 14, badge: 'STREAK_14' },
            { days: 30, badge: 'STREAK_30' }
        ];

        milestones.forEach(m => {
            if (newStreak >= m.days && !currentBadges.has(m.badge)) {
                currentBadges.add(m.badge);
                awardedBadges.push(m.badge);
            }
        });

        // Grant 50 XP
        const xpGained = 50;
        await usersCol.updateOne(
            userQuery,
            {
                $set: {
                    wallet: normalizedAddress,
                    wallet_address: normalizedAddress,
                    last_check_in: new Date(),
                    lastCheckIn: new Date().toISOString(),
                    streak: newStreak,
                    currentStreak: newStreak,
                    badges: Array.from(currentBadges),
                    updatedAt: new Date()
                },
                $inc: { xp: xpGained, xp_balance: xpGained }
            }
        );

        await profilesCol.updateOne(
            { $or: [{ userId: address }, { userId: normalizedAddress }] },
            {
                $set: {
                    currentStreak: newStreak,
                    lastCheckIn: new Date().toISOString(),
                    updatedAt: new Date()
                },
                $inc: { xp: xpGained, lifetimeXp: xpGained }
            },
            { upsert: true }
        );

        return res.status(200).json({
            success: true,
            streak: newStreak,
            currentStreak: newStreak,
            badges: Array.from(currentBadges),
            newBadges: awardedBadges,
            xp: (userForCheckin.xp || 0) + xpGained,
            xpAwarded: xpGained,
            message: `${message} (+${xpGained} XP)`
        });

    } catch (error) {
        console.error("Check-in Error:", error);
        return res.status(500).json({ error: 'Internal Server Error' });
    }
}
