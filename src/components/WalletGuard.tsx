import WelcomeOverlay from "./WelcomeOverlay";
import { useAccount } from "wagmi";
import { useState, useEffect } from "react";
import { useRouter } from "next/router";

export default function WalletGuard({ children }: { children: React.ReactNode }) {
    const { isConnected } = useAccount();
    const [mounted, setMounted] = useState(false);
    const [hasEntered, setHasEntered] = useState(false);
    const router = useRouter();

    useEffect(() => {
        setMounted(true);
        // Check session storage on mount
        if (typeof window !== 'undefined') {
            const stored = sessionStorage.getItem('bsf_has_entered');
            if (stored === 'true') setHasEntered(true);
        }
    }, []);

    const handleEnter = () => {
        setHasEntered(true);
        sessionStorage.setItem('bsf_has_entered', 'true');
    };

    if (!mounted) {
        return <div className="min-h-screen bg-[#0a0b1e] text-white flex items-center justify-center">Loading...</div>;
    }

    // Force user to see Welcome Overlay until they explicitly "Enter" or "Connect"
    // Even if wallet is cached (isConnected=true), we show overlay if !hasEntered.
    if (!hasEntered) {
        return (
            <WelcomeOverlay
                onEnter={handleEnter}
                isConnected={isConnected} // OPTIONAL: Could pass this if Overlay needs to know
            />
        );
    }

    // Safety fallback: If they entered but disconnected? 
    // Usually standard app behavior is to show content or redirect. 
    // If we want strict gatekeeping:
    if (!isConnected && hasEntered) {
        // Did they disconnect? reset Entered?
        // setHasEntered(false); // Can't update state during render.
        // Let's just return Overlay
        return <WelcomeOverlay onEnter={() => setHasEntered(true)} />;
    }

    return <>{children}</>;
}


