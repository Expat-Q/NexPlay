import type { NextApiRequest, NextApiResponse } from 'next';
import { getUserEngagement, updateUserEngagement } from './_store';

const ONE_DAY_MS = 24 * 60 * 60 * 1000;

export default function handler(req: NextApiRequest, res: NextApiResponse) {
    if (req.method !== 'POST') {
        res.setHeader('Allow', ['POST']);
        return res.status(405).end(`Method ${req.method} Not Allowed`);
    }

    const { action, address } = req.body;

    if (!address) {
        return res.status(400).json({ error: 'Missing address' });
    }

    // Only handle check-in for now
    if (action !== 'check-in') {
        return res.status(400).json({ error: 'Invalid action' });
    }

    const now = Date.now();
    const user = getUserEngagement(address);

    const lastLogin = new Date(user.lastLoginDate);
    const today = new Date(now);

    // Check if already checked in today (Compare dates)
    const isSameDay = lastLogin.toDateString() === today.toDateString();

    let message = "Welcome back!";
    let awardedBadges: string[] = [];

    if (isSameDay) {
        return res.status(200).json({
            success: true,
            alreadyCheckedIn: true,
            streak: user.streak,
            badges: user.badges,
            message: "Already checked in today!"
        });
    }

    // Calculate Streak
    // If last login was yesterday, increment. user.lastLoginDate
    // Warning: Logic needs to assume 'yesterday' is within 24-48 hours window roughly, 
    // but strictly using calendar days is better. 
    // Simpler logic: if (now - lastLogin < 48h) -> increment. else reset.
    // Assuming simple demo logic:

    let newStreak = 1;
    const diffTime = Math.abs(now - user.lastLoginDate);
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

    // If never logged in (lastLoginDate == 0), diff is huge.
    // If logged in yesterday (e.g. 24h ago), diffDays ~ 1.
    // If logged in 2 days ago, diffDays ~ 2.

    if (user.lastLoginDate > 0) {
        if (diffDays <= 2) {
            // Allow a bit of grace period or strictly within 24h-48h window.
            // Let's rely on calendar date checking for robustness if we had momentjs, 
            // but strictly: if it was yesterday (1 calendar day diff), increment.
            const yesterday = new Date(now - 86400000);
            if (lastLogin.toDateString() === yesterday.toDateString()) {
                newStreak = user.streak + 1;
                message = `Streak increased! ${newStreak} days 🔥`;
            } else {
                newStreak = 1;
                message = "Streak reset! Come back tomorrow.";
            }
        } else {
            newStreak = 1;
            message = "Streak reset! Come back tomorrow.";
        }
    } else {
        message = "First check-in! Streak started.";
    }

    // Award Badges
    const currentBadges = new Set(user.badges);

    if (newStreak >= 3 && !currentBadges.has('STREAK_3')) {
        currentBadges.add('STREAK_3');
        awardedBadges.push('STREAK_3');
    }
    if (newStreak >= 7 && !currentBadges.has('STREAK_7')) {
        currentBadges.add('STREAK_7');
        awardedBadges.push('STREAK_7');
    }
    if (user.totalCheckIns + 1 >= 10 && !currentBadges.has('LOYAL_FAN')) {
        currentBadges.add('LOYAL_FAN');
        awardedBadges.push('LOYAL_FAN');
    }

    updateUserEngagement(address, {
        lastLoginDate: now,
        streak: newStreak,
        badges: Array.from(currentBadges),
        totalCheckIns: user.totalCheckIns + 1
    });

    res.status(200).json({
        success: true,
        streak: newStreak,
        badges: Array.from(currentBadges),
        newBadges: awardedBadges,
        message
    });
}
