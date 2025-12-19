import { useEffect } from "react";
import { useAccount } from "wagmi";
import { toast } from "react-hot-toast";

export default function CheckInManager() {
    const { address } = useAccount();

    useEffect(() => {
        if (address) {
            // Automatic Daily Check-in
            fetch('/api/users/check-in', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ action: 'check-in', address })
            })
                .then(res => res.json())
                .then(data => {
                    if (data.success && !data.alreadyCheckedIn) {
                        toast.success(`Daily Check-in! ${data.message}`, {
                            icon: '🔥',
                            duration: 4000
                        });
                    }
                })
                .catch(err => console.error("Check-in failed", err));
        }
    }, [address]);

    return null; // This component renders nothing visual
}
