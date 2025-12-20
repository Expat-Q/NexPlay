import { useRouter } from "next/router";
import Link from "next/link";
import { useState, useEffect } from "react";
import { useAccount } from "wagmi";
import { Battle } from "../../types/battle";
import { getBattle } from "@/lib/backendApi";
import { toast } from 'react-hot-toast';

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

    // Poll for status changes (Game Start)
    useEffect(() => {
        if (!battle || battle.status !== "PENDING") return;

        const interval = setInterval(async () => {
            try {
                const refreshed = await getBattle(battle.id);
                if (refreshed.status === "ACTIVE") {
                    setBattle(refreshed);
                    toast.success("Battle Started! Redirecting...", { icon: '⚔️' });
                    // Give a moment for the toast then redirect
                    setTimeout(() => {
                        router.push(`/game/${refreshed.sport}?battleId=${refreshed.id}&mode=pvp`);
                    }, 1500);
                }
            } catch (e) { console.error("Polling error", e); }
        }, 3000);

        return () => clearInterval(interval);
    }, [battle?.id, battle?.status]);

    const handleCopyLink = () => {
        const url = `${window.location.origin}/battle/${id}`;
        navigator.clipboard.writeText(url);
        alert("Invite link copied!");
    };

    const handlePlayGame = () => {
        if (!battle) return;
        // Redirect to game page with battle context
        router.push(`/game/${battle.sport}?battleId=${battle.id}&mode=pvp`);
    };

    const handleJoinAndFight = async () => {
        if (!battle || !address) return;
        setSubmitting(true);
        try {
            await import("@/lib/backendApi").then(mod =>
                mod.joinBattle({ battle_id: battle.id, player_wallet: address })
            );
            toast.success("Battle Joined!");

            // Immediate redirect manually or let polling catch it? 
            // Better to redirect manually to be instant for the joiner
            router.push(`/game/${battle.sport}?battleId=${battle.id}&mode=pvp`);
        } catch (error: any) {
            console.error(error);
            toast.error(error.message || "Failed to join battle");
            setSubmitting(false);
        }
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
    const isPlayer2 = battle.player2?.address === address || (battle.player2?.address === 'waiting...' && address !== battle.player1.address);
    // Note: isPlayer2 logic handles "claiming" the spot if it's open

    const isPending = battle.status === "PENDING";
    const isActive = battle.status === "ACTIVE";

    const getPfp = (username: string) => `https://unavatar.io/twitter/${username || 'placeholder'}`;

    return (
        <main className="min-h-screen bg-[#0a0b1e] text-white selection:bg-purple-500/30 p-6 animate-fadeIn pb-24">
            <div className="max-w-4xl mx-auto">
                <div className="flex items-center gap-3 mb-8">
                    <Link href="/battle">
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

                    {/* VS Badge or WINNER Badge */}
                    <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-20 pointer-events-none hidden md:block w-full text-center">
                        {battle.status === 'COMPLETED' ? (
                            <div className="animate-bounce">
                                <div className="text-4xl font-black text-yellow-500 drop-shadow-[0_0_10px_rgba(234,179,8,0.8)] uppercase">
                                    {battle.player1.score > battle.player2.score ? 'CHALLENGER WINS!' :
                                        battle.player2.score > battle.player1.score ? 'OPPONENT WINS!' : 'DRAW GAME!'}
                                </div>
                                <div className="text-xl font-bold text-white mt-1 text-shadow">GAME OVER</div>
                            </div>
                        ) : (
                            <div className="w-20 h-20 rounded-full bg-red-600 border-4 border-[#0a0b1e] text-white flex items-center justify-center font-black text-3xl shadow-[0_0_30px_rgba(220,38,38,0.5)] animate-pulse mx-auto">
                                VS
                            </div>
                        )}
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
                                disabled={isPending}
                                className={`w-full mt-4 py-3 rounded-xl font-bold transition-all shadow-lg ${isPending ? 'bg-gray-600 cursor-not-allowed opacity-50' : 'bg-blue-600 hover:bg-blue-500 hover:shadow-blue-500/40'}`}
                            >
                                {isPending ? "Waiting for Opponent..." : (battle.player1.score > 0 ? "Play Again (Improve Score)" : "Play Game")}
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

                        {/* ACTION BUTTONS FOR PLAYER 2 */}
                        {/* Case 1: Is P2 and game is PENDING -> Show ACCEPT */}
                        {/* Case 2: Is P2 and game is ACTIVE -> Show PLAY */}

                        {!isPlayer1 && (
                            <div className="w-full mt-4">
                                {isPending ? (
                                    <button
                                        onClick={handleJoinAndFight}
                                        disabled={submitting}
                                        className="w-full py-4 bg-red-600 hover:bg-red-500 rounded-xl font-black text-lg transition-all shadow-lg hover:shadow-red-600/40 animate-pulse flex items-center justify-center gap-2"
                                    >
                                        {submitting ? "JOINING..." : "ACCEPT & FIGHT"}
                                    </button>
                                ) : (isActive && isPlayer2) ? (
                                    <button
                                        onClick={handlePlayGame}
                                        className="w-full py-3 bg-red-600 hover:bg-red-500 rounded-xl font-bold transition-all shadow-lg hover:shadow-red-600/40"
                                    >
                                        {battle.player2?.score && battle.player2.score > 0 ? "Play Again" : "Play Game"}
                                    </button>
                                ) : (
                                    // Viewer or not involved
                                    <div className="text-center text-gray-500 text-sm py-2">
                                        Spectating
                                    </div>
                                )}
                            </div>
                        )}
                    </div>

                </div>
            </div>
        </main>
    );
}
