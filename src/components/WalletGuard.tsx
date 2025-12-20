import { ConnectButton } from "@rainbow-me/rainbowkit";
import { useAccount } from "wagmi";
import { useEffect, useState } from "react";
import { useRouter } from "next/router";
import Head from "next/head";

export default function WalletGuard({ children }: { children: React.ReactNode }) {
    const { isConnected } = useAccount();
    const [mounted, setMounted] = useState(false);
    const router = useRouter();

    useEffect(() => {
        setMounted(true);
    }, []);

    // Whitelist public pages if any (e.g. landing page if separate)
    // For this app, requirement is "mandatory... before ANY activity".
    // We might allow viewing the landing page but block interaction, but the request says "mandatory... before ANY activity".
    // I'll block everything except maybe simple viewing, but usually "activity" implies main app usage.
    // Let's assume strict blocking for now as requested.

    if (!mounted) {
        return <div className="min-h-screen bg-[#0a0b1e] text-white flex items-center justify-center">Loading...</div>;
    }

    if (!isConnected) {
        return (
            <div className="min-h-screen bg-[#0a0b1e] text-white flex flex-col items-center justify-center p-6 text-center">
                <Head>
                    <title>Connect Wallet | Arcade</title>
                </Head>

                <div className="bg-white/5 p-8 rounded-3xl border border-white/10 max-w-md w-full backdrop-blur-sm animate-fade-in">
                    <div className="w-20 h-20 bg-blue-600/20 rounded-full flex items-center justify-center mx-auto mb-6 border-4 border-blue-500/30">
                        <div className="text-4xl">🔐</div>
                    </div>

                    <h1 className="text-3xl font-black mb-4">Access Restricted</h1>
                    <p className="text-gray-400 mb-8 leading-relaxed">
                        You must connect your wallet to participate in the Arcade Arena, battle friends, and earn rewards.
                    </p>

                    <div className="flex justify-center">
                        <ConnectButton
                            label="Connect Wallet to Enter"
                            accountStatus="address"
                            chainStatus="icon"
                            showBalance={false}
                        />
                    </div>
                </div>

                <p className="mt-8 text-xs text-gray-600 font-mono">
                    SECURED BY COINBASE BASE
                </p>
            </div>
        );
    }

    return <>{children}</>;
}
