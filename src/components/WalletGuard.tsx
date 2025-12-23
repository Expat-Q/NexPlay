import WelcomeOverlay from "./WelcomeOverlay";
import { useAccount } from "wagmi";
import { useState, useEffect } from "react";
import { useRouter } from "next/router";

export default function WalletGuard({ children }: { children: React.ReactNode }) {
    const { isConnected } = useAccount();
    const [mounted, setMounted] = useState(false);
    const router = useRouter();

    useEffect(() => {
        setMounted(true);
    }, []);

    if (!mounted) {
        return <div className="min-h-screen bg-[#0a0b1e] text-white flex items-center justify-center">Loading...</div>;
    }

    if (!isConnected) {
        return <WelcomeOverlay />;
    }

    return <>{children}</>;
}


