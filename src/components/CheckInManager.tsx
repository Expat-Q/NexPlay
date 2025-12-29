import { useEffect } from "react";
import { useAccount } from "wagmi";
import { toast } from "react-hot-toast";

export default function CheckInManager() {
    const { address } = useAccount();

    useEffect(() => {
        if (!address) return;

        const today = new Date().toDateString();
        const lastCheckKey = `checkin_${address}`;
        const storedDate = sessionStorage.getItem(lastCheckKey);

        // Client-side prevention of double-check (per session)
        if (storedDate === today) return;

        // Automatic Daily Check-in
        fetch('/api/users/check-in', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ action: 'check-in', address })
        })
            .then(res => res.json())
            .then(data => {
                if (data.success) {
                    // Mark as checked in for this session
                    sessionStorage.setItem(lastCheckKey, today);

                    // Only notify if it was a FRESH check-in (not already checked in DB)
                    if (!data.alreadyCheckedIn) {
                        toast.success(`Daily Login: +5 XP! Streak: ${data.streak} 🔥`, {
                            duration: 4000,
                            icon: '📅' // Calendar icon to distinguish from Game XP
                        });
                    }
                }
            })
            .catch(err => console.error("Check-in failed", err));
    }, [address]);

    return null; // This component renders nothing visual
}
