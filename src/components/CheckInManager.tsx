import { useEffect } from "react";
import { useAccount } from "wagmi";
import { useUser } from "@privy-io/react-auth";
import { toast } from "react-hot-toast";
import { resolveEffectiveWalletAddress } from "@/utils/user";

export default function CheckInManager() {
    const { address } = useAccount();
    const { user: privyUser } = useUser();

    useEffect(() => {
        const effectiveAddress = resolveEffectiveWalletAddress({ address, privyUser });
        if (!effectiveAddress) return;

        const today = new Date().toDateString();
        const lastCheckKey = `checkin_${effectiveAddress}`;
        const storedDate = sessionStorage.getItem(lastCheckKey);

        // Client-side prevention of double-check (per session)
        if (storedDate === today) return;

        // Automatic Daily Check-in
        fetch('/api/users/check-in', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ action: 'check-in', address: effectiveAddress })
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
                            icon: '📅'
                        });
                    }
                }
            })
            .catch(err => console.error("Check-in failed", err));
    }, [address, privyUser]);

    return null;
}
