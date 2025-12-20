import { useRouter } from "next/router";
import Link from "next/link";
import { useState, useEffect } from "react";
import { useAccount } from "wagmi";
import { Battle } from "../../types/battle";
import { getBattle } from "@/lib/backendApi";

export default function BattleDetailPage() {
    const router = useRouter();
    const { id } = router.query;
    const { address } = useAccount();
    const [battle, setBattle] = useState<Battle | null>(null);
    const [loading, setLoading] = useState(true);
    const [postUrl, setPostUrl] = useState("");
    const [submitting, setSubmitting] = useState(false);

    useEffect(() => {
        if (!id) return;

        getBattle(id as string)
            .then(data => {
                setBattle(data);
                setLoading(false);
            })
            .catch(err => {
                console.error("Error fetching battle:", err);
                // Fallback to local API if backend fails (legacy support)
                fetch('/api/battles')
                    .then(res => res.json())
                    .then((battles: Battle[]) => {
                        const found = battles.find(b => b.id === id);
                        if (found) setBattle(found);
                        setLoading(false);
                    })
                    .catch(() => setLoading(false));
            });
    }, [id]);

    const handleCopyLink = () => {
        const url = `${window.location.origin}/battles/${id}`;
        navigator.clipboard.writeText(url);
        alert("Invite link copied!");
    };

    const handlePlayGame = () => {
        if (!battle) return;
        // Redirect to game page with battle context
        router.push(`/game/${battle.sport}?battleId=${battle.id}&mode=pvp`);
    };

    if (loading) return (
        <div className="min-h-screen bg-[#0a0b1e] flex items-center justify-center text-white">
            <div className="animate-spin w-8 h-8 border-4 border-t-transparent border-red-500 rounded-full"></div>
        </div>
    );

    if (!battle) return (
        <div className="min-h-screen bg-[#0a0b1e] flex items-center justify-center text-white font-bold">
            Battle not found
        </div>
    );

    const isPlayer1 = address === battle.player1.address;
    const isPlayer2 = !isPlayer1;
    const isPending = battle.status === "PENDING";
    const isActive = battle.status === "ACTIVE";

    const getPfp = (seed: string) => `https://api.dicebear.com/7.x/adventurer/svg?seed=${seed || 'placeholder'}`;

    return (
        <main className="min-h-screen bg-[#0a0b1e] text-white selection:bg-purple-500/30 p-6 animate-fadeIn pb-24">
            <div className="max-w-4xl mx-auto">
                <div className="flex items-center gap-3 mb-8">
                    <Link href="/battles">
                        <div className="w-10 h-10 rounded-full bg-white/5 border border-white/10 flex items-center justify-center hover:bg-white/10 transition-all cursor-pointer">
                            <span className="text-xl text-white">←</span>
                        </div>
                    </Link>
                    <div className="flex flex-col">
                        <h1 className="text-3xl font-black text-white tracking-tight">Battle Arena</h1>
                        <span className="text-sm font-bold text-gray-400 uppercase tracking-widest">{battle.sport.replace('_', ' ')} • {battle.status}</span>
                    </div>
                </div>

                <div className="flex flex-col md:flex-row items-center justify-center gap-8 relative">

                    {/* VS Badge */}
                    <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-20 pointer-events-none hidden md:block">
                        <div className="w-20 h-20 rounded-full bg-red-600 border-4 border-[#0a0b1e] text-white flex items-center justify-center font-black text-3xl shadow-[0_0_30px_rgba(220,38,38,0.5)] animate-pulse">
                            VS
                        </div>
                    </div>

                    {/* Player 1 Card (Challenger) */}
                    <div className="bg-[#13152A] w-full max-w-md rounded-3xl p-8 border border-white/10 flex flex-col items-center animate-slideInLeft relative group hover:border-blue-500/50 transition-colors">
                        <div className="w-28 h-28 rounded-full border-4 border-blue-600/50 overflow-hidden mb-4 bg-[#0a0b1e] shadow-lg">
                            <img
                                src={getPfp(battle.player1.twitterHandle)}
                                className="w-full h-full object-cover"
                                alt={battle.player1.twitterHandle}
                            />
                        </div>
                        <h2 className="text-2xl font-black">@{battle.player1.twitterHandle}</h2>
                        <div className="text-blue-400 font-bold uppercase tracking-widest text-sm mb-6">Challenger</div>

                        {/* P1 Score Area */}
                        <div className="w-full bg-black/30 p-6 rounded-xl border border-white/5 text-center">
                            <div className="text-xs text-gray-500 uppercase mb-1">Score</div>
                            <div className="text-4xl font-black text-white">{battle.player1.score || 0}</div>
                        </div>

                        {isPlayer1 && (
                            <button
                                onClick={handlePlayGame}
                                className="w-full mt-4 py-3 bg-blue-600 hover:bg-blue-500 rounded-xl font-bold transition-all shadow-lg hover:shadow-blue-500/40"
                            >
                                {battle.player1.score > 0 ? "Play Again (Improve Score)" : "Play Game"}
                            </button>
                        )}
                    </div>

                    {/* Player 2 Card (Opponent) */}
                    <div className="bg-[#13152A] w-full max-w-md rounded-3xl p-8 border border-white/10 flex flex-col items-center relative overflow-hidden animate-slideInRight group hover:border-red-500/50 transition-colors">

                        {/* Pending Message Overlay */}
                        {isPending && isPlayer1 && (
                            <div className="absolute inset-0 bg-black/80 backdrop-blur-sm z-30 flex flex-col items-center justify-center p-6 text-center">
                                <h3 className="text-xl font-bold mb-2 text-white">Waiting for {battle.player2?.twitterHandle || "Opponent"}</h3>
                                <p className="text-gray-400 text-sm mb-6">Share the invite link to start the battle.</p>
                                <button
                                    onClick={handleCopyLink}
                                    className="px-6 py-3 bg-white text-black font-bold rounded-xl hover:scale-105 transition-transform flex items-center gap-2"
                                >
                                    <span>🔗</span> Copy Link
                                </button>
                            </div>
                        )}

                        <div className="w-28 h-28 rounded-full border-4 border-red-600/50 overflow-hidden mb-4 bg-[#0a0b1e] shadow-lg">
                            {battle.player2?.twitterHandle ? (
                                <img
                                    src={getPfp(battle.player2.twitterHandle)}
                                    className="w-full h-full object-cover"
                                    alt={battle.player2.twitterHandle}
                                />
                            ) : (
                                <div className="w-full h-full flex items-center justify-center text-4xl bg-white/5">?</div>
                            )}
                        </div>
                        <h2 className="text-2xl font-black">@{battle.player2?.twitterHandle || "Waiting..."}</h2>
                        <div className="text-red-400 font-bold uppercase tracking-widest text-sm mb-6">Opponent</div>

                        {/* P2 Score Area */}
                        {battle.player2 ? (
                            <div className="w-full bg-black/30 p-6 rounded-xl border border-white/5 text-center">
                                <div className="text-xs text-gray-500 uppercase mb-1">Score</div>
                                <div className="text-4xl font-black text-white">{battle.player2.score || 0}</div>
                            </div>
                        ) : (
                            <div className="w-full py-8 text-center border border-dashed border-white/10 rounded-xl text-gray-600 font-bold italic">
                                Waiting for entry...
                            </div>
                        )}

                        {isPlayer2 && (
                            <div className="w-full mt-4">
                                {isPending ? (
                                    <button
                                        onClick={handlePlayGame} // Logic to 'join' is implicit by playing for now in MVP
                                        className="w-full py-4 bg-red-600 hover:bg-red-500 rounded-xl font-black text-lg transition-all shadow-lg hover:shadow-red-600/40 animate-pulse"
                                    >
                                        ACCEPT & FIGHT
                                    </button>
                                ) : (
                                    <button
                                        onClick={handlePlayGame}
                                        className="w-full py-3 bg-red-600 hover:bg-red-500 rounded-xl font-bold transition-all shadow-lg hover:shadow-red-600/40"
                                    >
                                        {battle.player2?.score && battle.player2.score > 0 ? "Play Again" : "Play Game"}
                                    </button>
                                )}
                            </div>
                        )}
                    </div>

                </div>
            </div>
        </main>
    );
}
