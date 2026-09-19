import { useEffect } from "react";
import { useAccount } from "wagmi";
import { useUser } from "@privy-io/react-auth";
import { toast } from "react-hot-toast";
import { resolveEffectiveWalletAddress } from "@/utils/user";
import { api } from "@/lib/api";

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

        // Automatic Daily Check-in via live backend API
        api.users.checkIn(effectiveAddress)
            .then((res: any) => {
                const data = res?.data || res;
                if (data && (data.success || data.xpAwarded)) {
                    sessionStorage.setItem(lastCheckKey, today);
                    toast.success(`Daily Login: +${data.xpAwarded || 50} $NEX! Streak: ${data.currentStreak || 1} 🔥`, {
                        duration: 4000,
                        icon: '📅'
                    });
                }
            })
            .catch(() => {
                // Silently ignore if already claimed or unauthorized
            });
    }, [address, privyUser]);

    return null;
}
