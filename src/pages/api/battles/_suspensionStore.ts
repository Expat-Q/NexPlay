import { SuspensionStatus, ViolationSeverity } from "../../../types/battle";

// In-memory store for user suspensions (Mock DB)
const suspensions: Record<string, SuspensionStatus> = {};
const violationCounts: Record<string, { warning: number, minor: number, major: number }> = {};

export const getSuspensionStatus = (address: string): SuspensionStatus => {
    return suspensions[address] || { level: 0, active: false };
};

export const reportViolation = (address: string, severity: ViolationSeverity, reason: string) => {
    if (!violationCounts[address]) {
        violationCounts[address] = { warning: 0, minor: 0, major: 0 };
    }

    // Update counts
    if (severity === "WARNING") violationCounts[address].warning++;
    if (severity === "MINOR") violationCounts[address].minor++;
    if (severity === "MAJOR" || severity === "CRITICAL") violationCounts[address].major++; // Critical counts as major for simple logic

    const counts = violationCounts[address];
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
        suspensions[address] = {
            level: newLevel,
            active: newLevel > 1, // Warnings don't block access
            endTime: duration > 0 ? Date.now() + duration : undefined,
            reason: reason
        };
    }

    return suspensions[address];
};
