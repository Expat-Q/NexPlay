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

        const user = await usersCol.findOne({ wallet_address: address.toLowerCase() });

        if (!user) {
            // AUTO-REGISTRATION Logic
            console.log(`[Check-in] User ${address} missing. Auto-registering...`);
            const defaultUser = {
                wallet_address: address.toLowerCase(),
                username: `User_${address.slice(0, 6)}`,
                created_at: new Date(),
                xp: 0,
                streak: 0,
                badges: [],
                squads: []
            };
            await usersCol.insertOne(defaultUser);
            // Continue with check-in logic using this new user
            // We need to re-fetch or just mock the user object for the rest of the flow
            // Actually, just let the flow continue with 'defaultUser' context?
            // Easier to just re-fetch or construct 'user' variable.

            // NOTE: The rest of the code uses 'user.last_checkin', 'user.streak' etc.
            // Since it's new, these are undefined/0, which works for the 'first time' logic below.
        }

        // Re-fetch to be safe or use what we know (if we just inserted, we know it's fresh)
        // If we just inserted, user variable is still null in this scope unless we update it.
        const userForCheckin = user || {
            wallet_address: address.toLowerCase(),
            streak: 0,
            badges: [],
            xp: 0,
            last_checkin: null,
            last_check_in: null
        };

        const now = Date.now();
        const lastLogin = userForCheckin.last_check_in
            ? new Date(userForCheckin.last_check_in)
            : (userForCheckin.last_checkin ? new Date(userForCheckin.last_checkin) : new Date(0));

        const today = new Date(now);

        // Check availability (Compare calendar dates)
        const isSameDay = lastLogin.toDateString() === today.toDateString();

        if (isSameDay) {
            return res.status(200).json({
                success: true,
                alreadyCheckedIn: true,
                streak: userForCheckin.streak || 0,
                badges: userForCheckin.badges || [],
                xp: userForCheckin.xp || 0,
                message: "Already checked in today!"
            });
        }

        // --- STREAK LOGIC ---
        let newStreak = 1;
        let message = "First check-in! Streak 1.";

        const yesterday = new Date(now - 86400000);
        // If last checked in was exactly "yesterday" (calendar wise), increment.
        if (lastLogin.toDateString() === yesterday.toDateString()) {
            newStreak = (userForCheckin.streak || 0) + 1;
            message = `Streak increased! ${newStreak} days 🔥`;
        } else {
            newStreak = 1;
            message = `Streak reset! Back to 1.`;
            // If first time ever
            if ((userForCheckin.streak || 0) === 0) message = "Streak started! Day 1.";
        }

        // --- BADGE LOGIC (MVP: 3, 5, 7 days) ---
        const currentBadges = new Set(userForCheckin.badges || []);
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
                    last_check_in: new Date(),
                    streak: newStreak,
                    badges: Array.from(currentBadges)
                },
                $inc: { xp: 5 },
                $unset: { last_checkin: "" } // Clean up legacy field
            }
        );

        return res.status(200).json({
            success: true,
            streak: newStreak,
            badges: Array.from(currentBadges),
            newBadges: awardedBadges,
            xp: (userForCheckin.xp || 0) + 5,
            message: message + " (+5 XP)"
        });

    } catch (error) {
        console.error("Check-in Error:", error);
        return res.status(500).json({ error: 'Internal Server Error' });
    }
}
