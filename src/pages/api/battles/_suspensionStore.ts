import { SuspensionStatus, ViolationSeverity } from "../../../types/battle";
import clientPromise from "@/lib/mongodb";
import { CANONICAL_DB_NAME } from "@/lib/dbName";

// Cached memory map backed by MongoDB persistence
const suspensions: Record<string, SuspensionStatus> = {};
const violationCounts: Record<string, { warning: number, minor: number, major: number }> = {};

// Asynchronously load on startup
(async () => {
    try {
        const client = await clientPromise;
        const db = client.db(CANONICAL_DB_NAME);
        const loaded = await db.collection("user_suspensions").find({}).toArray();
        for (const item of loaded) {
            if (item.address) {
                suspensions[item.address.toLowerCase()] = {
                    level: item.level,
                    active: item.active && (!item.endTime || item.endTime > Date.now()),
                    endTime: item.endTime,
                    reason: item.reason
                };
            }
        }
    } catch (e) {
        console.warn("[SuspensionStore] MongoDB initialization fallback to memory store:", e);
    }
})();

export const getSuspensionStatus = (address: string): SuspensionStatus => {
    const key = (address || '').toLowerCase();
    const current = suspensions[key] || { level: 0, active: false };
    if (current.active && current.endTime && current.endTime <= Date.now()) {
        current.active = false;
    }
    return current;
};

export const reportViolation = (address: string, severity: ViolationSeverity, reason: string) => {
    const key = (address || '').toLowerCase();
    if (!violationCounts[key]) {
        violationCounts[key] = { warning: 0, minor: 0, major: 0 };
    }

    // Update counts
    if (severity === "WARNING") violationCounts[key].warning++;
    if (severity === "MINOR") violationCounts[key].minor++;
    if (severity === "MAJOR" || severity === "CRITICAL") violationCounts[key].major++; // Critical counts as major for simple logic

    const counts = violationCounts[key];
    let newLevel: 0 | 1 | 2 | 3 | 4 = 0;
    let duration = 0;

    // Determine Level based on counts (Rule 4.1)
    if (severity === "CRITICAL") {
        newLevel = 4; // Permanent Ban
    } else if (counts.major >= 1 || counts.minor >= 3) {
        newLevel = 3; // Extended Suspension (7 days)
        duration = 7 * 24 * 60 * 60 * 1000;
    } else if (counts.minor >= 2 || counts.warning >= 3) {
        newLevel = 2; // Temporary Suspension (24 hours)
        duration = 24 * 60 * 60 * 1000;
    } else if (counts.minor === 1 || counts.warning >= 1) {
        newLevel = 1; // Warning
        duration = 0;
    }

    // Apply Suspension
    if (newLevel > 0) {
        const entry: SuspensionStatus = {
            level: newLevel,
            active: newLevel > 1, // Warnings don't block access
            endTime: duration > 0 ? Date.now() + duration : undefined,
            reason: reason
        };
        suspensions[key] = entry;

        // Persist to MongoDB asynchronously
        clientPromise.then(async (client) => {
            const db = client.db(CANONICAL_DB_NAME);
            await db.collection("user_suspensions").updateOne(
                { address: key },
                { $set: { address: key, ...entry, violationCounts: counts, updatedAt: new Date() } },
                { upsert: true }
            );
        }).catch((err) => console.error("[SuspensionStore] MongoDB save error:", err));
    }

    return suspensions[key];
};
