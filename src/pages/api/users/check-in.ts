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
        const db = client.db(process.env.MONGODB_DB_NAME || "base_miniapp");
        const usersCol = db.collection("users");

        const user = await usersCol.findOne({ wallet_address: address.toLowerCase() });

        if (!user) {
            return res.status(404).json({ error: 'User not found. Connect wallet first.' });
        }

        const now = Date.now();
        const lastLogin = user.last_checkin ? new Date(user.last_checkin) : new Date(0);
        const today = new Date(now);

        // Check availability (Compare calendar dates)
        const isSameDay = lastLogin.toDateString() === today.toDateString();

        if (isSameDay) {
            return res.status(200).json({
                success: true,
                alreadyCheckedIn: true,
                streak: user.streak || 0,
                badges: user.badges || [],
                xp: user.xp || 0,
                message: "Already checked in today!"
            });
        }

        // --- STREAK LOGIC ---
        let newStreak = 1;
        let message = "First check-in! Streak 1.";

        const yesterday = new Date(now - 86400000);
        // If last checked in was exactly "yesterday" (calendar wise), increment.
        if (lastLogin.toDateString() === yesterday.toDateString()) {
            newStreak = (user.streak || 0) + 1;
            message = `Streak increased! ${newStreak} days 🔥`;
        } else {
            newStreak = 1;
            message = `Streak reset! Back to 1.`;
            // If first time ever
            if ((user.streak || 0) === 0) message = "Streak started! Day 1.";
        }

        // --- BADGE LOGIC (MVP: 3, 5, 7 days) ---
        const currentBadges = new Set(user.badges || []);
        const awardedBadges: string[] = [];

        if (newStreak >= 3 && !currentBadges.has('STREAK_3DAY')) {
            currentBadges.add('STREAK_3DAY');
            awardedBadges.push('STREAK_3DAY');
        }
        if (newStreak >= 5 && !currentBadges.has('STREAK_5DAY')) {
            currentBadges.add('STREAK_5DAY');
            awardedBadges.push('STREAK_5DAY');
        }
        if (newStreak >= 7 && !currentBadges.has('STREAK_7DAY')) {
            currentBadges.add('STREAK_7DAY');
            awardedBadges.push('STREAK_7DAY');
        }

        // --- UPDATE DB ---
        // Grant 5 XP
        await usersCol.updateOne(
            { wallet_address: address.toLowerCase() },
            {
                $set: {
                    last_checkin: new Date(),
                    streak: newStreak,
                    badges: Array.from(currentBadges)
                },
                $inc: { xp: 5 }
            }
        );

        return res.status(200).json({
            success: true,
            streak: newStreak,
            badges: Array.from(currentBadges),
            newBadges: awardedBadges,
            xp: (user.xp || 0) + 5,
            message: message + " (+5 XP)"
        });

    } catch (error) {
        console.error("Check-in Error:", error);
        return res.status(500).json({ error: 'Internal Server Error' });
    }
}
