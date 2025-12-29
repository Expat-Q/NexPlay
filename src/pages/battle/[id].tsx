import { useRouter } from "next/router";
import Link from "next/link";
import { useState, useEffect } from "react";
import { useAccount } from "wagmi";
import { Battle } from "../../types/battle";
import { getBattle } from "@/lib/backendApi";
import { toast } from 'react-hot-toast';
import WinnerModal from "@/components/battle/WinnerModal";
import { getPfpUrl } from "@/utils/pfp";
import { getAvatarSvg } from "@/utils/avatarSvg";
import { toastConfirm } from "@/utils/toastConfirm";

export default function BattleDetailPage() {
    const router = useRouter();
    const { id } = router.query;
    const { address } = useAccount();
    const [battle, setBattle] = useState<Battle | null>(null);
    const [loading, setLoading] = useState(true);
    const [postUrl, setPostUrl] = useState("");
    const [submitting, setSubmitting] = useState(false);
    const [tournament, setTournament] = useState<{ name: string, rounds: any[] } | null>(null);
    const [hasVoted, setHasVoted] = useState(false);
    const [showWinnerModal, setShowWinnerModal] = useState(false);

    const fetchBattleData = async () => {
        try {
            const res = await fetch(`/api/battles/${id}`);
            if (!res.ok) {
                const errText = await res.text();
                console.error("Battle API Error:", res.status, errText);
                try {
                    const errJson = JSON.parse(errText);
                    if (errJson.debug) console.warn("DEBUG INFO:", errJson.debug);
                } catch (e) { }
                throw new Error("Battle API Error");
            }
            const data = await res.json();
            setBattle(data);
            setLoading(false);
        } catch (error) {
            console.error("Error fetching battle:", error);
            // Don't kill loading immediately if it's just a poll, but for initial load yes
            if (loading) setLoading(false);
        }
    };

    useEffect(() => {
        if (!id) return;
        fetchBattleData();
        const interval = setInterval(fetchBattleData, 3000);
        return () => clearInterval(interval);
    }, [id]);

    // Show winner modal when battle completes
    useEffect(() => {
        if (battle?.status === 'COMPLETED' || battle?.status === 'CANCELLED') {
            // Optional: only show if it wasn't shown before or just always show on visit
            setShowWinnerModal(true);
        }
    }, [battle?.status]);

    // Poll for status changes (Game Start)
    useEffect(() => {
        if (!battle || battle.status !== "PENDING") return;

        const interval = setInterval(async () => {
            try {
                const refreshed = await getBattle(battle.id);
                if (refreshed && refreshed.status === "ACTIVE") {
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

    // ----------------------------------------------------
    // Hydrate Profiles for Farcaster Display
    // ----------------------------------------------------
    const [p1Profile, setP1Profile] = useState<any>(null);
    const [p2Profile, setP2Profile] = useState<any>(null);

    useEffect(() => {
        if (!battle) return;

        const fetchProfiles = async () => {
            try {
                const { getUserProfile } = await import('@/lib/backendApi');

                // Fetch Player 1
                if (battle.player1.address) {
                    const p1 = await getUserProfile(battle.player1.address);
                    if (p1?.user) setP1Profile(p1.user);
                }

                // Fetch Player 2
                if (battle.player2?.address) {
                    const p2 = await getUserProfile(battle.player2.address);
                    if (p2?.user) setP2Profile(p2.user);
                }
            } catch (e) {
                console.error("Failed to hydrate profiles", e);
            }
        };
        fetchProfiles();
    }, [battle?.id]); // Re-run if battle ID changes (or could be battle.player2.address)



    const handleVote = async (playerKey: 'player1' | 'player2') => {
        if (!battle) return;
        if (hasVoted) {
            toast.error("You have already voted!");
            return;
        }

        // Optimistic update
        setBattle(prev => {
            if (!prev) return null;
            const updated = { ...prev };
            if (playerKey === 'player1') updated.player1.score++;
            else if (updated.player2) updated.player2.score++;
            return updated;
        });
        setHasVoted(true);

        try {
            await fetch("/api/battles/vote", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ battleId: battle.id, playerKey })
            });
            toast.success("Vote recorded!");
        } catch (e) {
            toast.error("Vote failed");
        }
    };

    const handleCopyLink = () => {
        // Use the new singular route for sharing
        const url = `${window.location.origin}/battle/${battle?.id}`;
        navigator.clipboard.writeText(url);
        toast.success("Battle link copied!");
    };

    const handlePlayGame = () => {
        if (!battle) return;
        // Redirect to game page with battle context
        router.push(`/game/${battle.sport}?battleId=${battle.id}&mode=pvp`);
    };

    const handleAcceptChallenge = async () => {
        if (!battle || !address) return;
        setSubmitting(true);
        try {
            // FETCH CURRENT USER PROFILE
            const { getUserProfile } = await import('@/lib/backendApi');
            const currentUserProfile = await getUserProfile(address);
            const user = currentUserProfile?.user;

            const handle = user?.farcaster_id || user?.x_handle || user?.username;
            const avatar = user?.photo || user?.avatar;

            // DEBUG: Show user what is happening
            const expected = battle.player2?.twitterHandle;
            if (handle?.toLowerCase() !== expected?.toLowerCase()) {
                const proceed = window.confirm(`Debug Warning:\nYou are accepting as: "${handle}"\nMatch expects: "${expected}"\n\nThis will likely fail. Do you want to proceed anyway?`);
                if (!proceed) {
                    setSubmitting(false);
                    return;
                }
            }

            const { acceptBattle } = await import('@/lib/backendApi');
            const data = await acceptBattle({
                battleId: battle.id,
                userAddress: address,
                userHandle: handle,
                userAvatar: avatar
            });

            toast.success("Challenge Accepted! 5 XP deducted.");
            setBattle(data.battle); // Update local state immediately

            // Redirect to game
            setTimeout(() => {
                router.push(`/game/${battle.sport}?battleId=${battle.id}&mode=pvp`);
            }, 1000);

        } catch (error: any) {
            console.error(error);
            toast.error(error.message || "Failed to accept battle");
            setSubmitting(false);
        }
    };

    const handleDeclineChallenge = async () => {
        if (!battle || !address) return;

        toastConfirm('Decline & cancel this battle?', async () => {
            try {
                const { cancelBattle } = await import('@/lib/backendApi');
                await cancelBattle({ battleId: battle.id, userAddress: address });

                toast.success("Battle Declined & Cancelled");
                router.push('/battle');
            } catch (e: any) {
                toast.error(e.message || "Failed to decline");
            }
        });
    };

    if (loading) return (
        <div className="min-h-screen bg-[#0a0b1e] flex items-center justify-center text-white">
            <div className="animate-spin w-8 h-8 border-4 border-t-transparent border-red-500 rounded-full"></div>
        </div>
    );

    if (!battle) return (
        <div className="min-h-screen bg-[#0a0b1e] flex flex-col items-center justify-center text-white px-4">
            <h1 className="text-3xl font-black mb-4">Battle Not Found</h1>
            <p className="text-gray-400 mb-8 text-center max-w-md">
                This battle might have been cancelled or doesn't exist.
            </p>
            {/* DEBUG INFO FOR USER */}
            <div className="mb-8 p-4 bg-red-900/20 border border-red-500/20 rounded-lg max-w-lg w-full text-xs font-mono overflow-auto">
                <p className="text-red-400 font-bold mb-2">Debug Info (Screenshot this):</p>
                <code className="block break-all text-gray-300">
                    ID from URL: {String(id)}
                </code>
            </div>

            <div className="flex gap-4">
                <Link href="/battle">
                    <button className="px-6 py-3 bg-white/5 border border-white/10 rounded-xl font-bold hover:bg-white/10 transition-colors">
                        Back to Arena
                    </button>
                </Link>
                <Link href="/battle/create">
                    <button className="px-6 py-3 bg-blue-600 rounded-xl font-bold hover:bg-blue-500 transition-colors">
                        Create New Battle
                    </button>
                </Link>
            </div>
        </div>
    );

    const isPlayer1 = address?.toLowerCase() === battle.player1.address.toLowerCase();
    const isPlayer2 = (battle.player2?.address?.toLowerCase() === address?.toLowerCase()) ||
        (battle.player2?.address === 'waiting...' && address?.toLowerCase() !== battle.player1.address.toLowerCase());
    // Note: isPlayer2 logic handles "claiming" the spot if it's open

    const isPending = battle.status === "PENDING";
    const isActive = battle.status === "ACTIVE";



    return (
        <main className="min-h-screen bg-gray-50 dark:bg-[#0a0b1e] text-gray-900 dark:text-white selection:bg-purple-500/30 p-6 animate-fadeIn pb-24 transition-colors duration-300">
            {battle && (
                <WinnerModal
                    isOpen={showWinnerModal}
                    onClose={() => setShowWinnerModal(false)}
                    battle={battle}
                    currentUserId={address}
                />
            )}

            <div className="max-w-4xl mx-auto">
                <div className="flex items-center gap-3 mb-8">
                    <Link href="/battle">
                        <div className="w-10 h-10 rounded-full bg-gray-100 dark:bg-white/5 border border-gray-200 dark:border-white/10 flex items-center justify-center hover:bg-gray-200 dark:hover:bg-white/10 transition-all cursor-pointer">
                            <span className="text-xl text-gray-900 dark:text-white">←</span>
                        </div>
                    </Link>
                    <div className="flex flex-col">
                        <h1 className="text-3xl font-black text-gray-900 dark:text-white tracking-tight">Battle Arena</h1>
                        <span className="text-sm font-bold text-gray-500 dark:text-gray-400 uppercase tracking-widest">{battle.sport.replace('_', ' ')} • {battle.status}</span>
                    </div>
                </div>

                <div className="flex flex-col md:flex-row items-center justify-center gap-8 relative">

                    {/* VS Badge or WINNER Badge (Hidden if Completed to show modal instead, or kept for static view) */}
                    <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-20 pointer-events-none hidden md:block w-full text-center">
                        {battle.status === 'COMPLETED' ? (
                            <div className="animate-bounce">
                                <div className="text-4xl font-black text-yellow-500 drop-shadow-[0_0_10px_rgba(234,179,8,0.8)] uppercase">
                                    {battle.player1.score > (battle.player2?.score || 0) ? 'CHALLENGER WINS!' :
                                        (battle.player2?.score || 0) > battle.player1.score ? 'OPPONENT WINS!' : 'DRAW GAME!'}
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
                    <div className={`bg-white dark:bg-[#13152A] w-full max-w-md rounded-3xl p-8 border ${battle.player1.score > (battle.player2?.score || 0) && battle.status === 'COMPLETED' ? 'border-yellow-500 shadow-yellow-500/20' : 'border-gray-200 dark:border-white/10'} flex flex-col items-center animate-slideInLeft relative group hover:border-blue-500/50 transition-colors shadow-2xl dark:shadow-none`}>
                        <div className="w-28 h-28 rounded-full border-4 border-blue-600/50 overflow-hidden mb-4 bg-[#0a0b1e] shadow-lg">
                            <img
                                key={`p1-${battle.player1.twitterHandle}-${battle.player1.avatar}`}
                                src={getPfpUrl(battle.player1.twitterHandle, battle.player1.avatar)}
                                className="w-full h-full object-cover"
                                alt={battle.player1.twitterHandle}
                                onError={(e) => {
                                    const target = e.target as HTMLImageElement;
                                    const handle = battle.player1.twitterHandle || "player";
                                    if (!target.src.startsWith('data:image/svg+xml')) {
                                        target.src = getAvatarSvg(handle);
                                    }
                                }}
                            />
                        </div>
                        <h2 className="text-2xl font-black">
                            @{p1Profile?.farcaster_id || p1Profile?.x_handle || battle.player1.twitterHandle}
                        </h2>
                        <div className="text-blue-400 font-bold uppercase tracking-widest text-sm mb-6">Challenger</div>

                        {/* P1 Score Area */}
                        <div className="w-full bg-gray-100 dark:bg-black/30 p-6 rounded-xl border border-gray-200 dark:border-white/5 text-center">
                            <div className="text-xs text-gray-500 uppercase mb-1">Score</div>
                            <div className="text-4xl font-black text-gray-900 dark:text-white">{battle.player1.score || 0}</div>
                        </div>

                        {isPlayer1 && (
                            <button
                                onClick={handlePlayGame}
                                disabled={battle.player1.score > 0} // DISABLE if score > 0 (One Shot Rule)
                                className={`w-full mt-4 py-3 rounded-xl font-bold transition-all shadow-lg ${battle.player1.score > 0 ? 'bg-green-600/20 text-green-500 border border-green-500/50 cursor-not-allowed' : 'bg-blue-600 hover:bg-blue-500 hover:shadow-blue-500/40 animate-pulse'}`}
                            >
                                {battle.player1.score > 0 ? "Score Submitted ✅" : "Set Score & Challenge 🚀"}
                            </button>
                        )}
                    </div>

                    {/* Player 2 Card (Opponent) */}
                    <div className={`bg-white dark:bg-[#13152A] w-full max-w-md rounded-3xl p-8 border ${(battle.player2?.score || 0) > battle.player1.score && battle.status === 'COMPLETED' ? 'border-yellow-500 shadow-yellow-500/20' : 'border-gray-200 dark:border-white/10'} flex flex-col items-center relative overflow-hidden animate-slideInRight group hover:border-red-500/50 transition-colors shadow-2xl dark:shadow-none`}>

                        {/* Pending Message Overlay */}
                        {isPending && isPlayer1 && (
                            <div className="absolute inset-0 bg-white/90 dark:bg-black/80 backdrop-blur-sm z-30 flex flex-col items-center justify-center p-6 text-center">
                                <h3 className="text-xl font-bold mb-2 text-gray-900 dark:text-white">Waiting for {battle.player2?.twitterHandle || "Opponent"}</h3>
                                <p className="text-gray-600 dark:text-gray-400 text-sm mb-6">Share the invite link to start the battle.</p>
                                <button
                                    onClick={handleCopyLink}
                                    className="px-6 py-3 bg-white text-black font-bold rounded-xl hover:scale-105 transition-transform flex items-center gap-2"
                                >
                                    <span>🔗</span> Copy Link
                                </button>
                                <button
                                    onClick={async () => {
                                        toastConfirm('Cancel this battle?', async () => {
                                            try {
                                                const res = await fetch('/api/battles/cancel', {
                                                    method: 'POST',
                                                    headers: { 'Content-Type': 'application/json' },
                                                    body: JSON.stringify({ battleId: battle.id, userAddress: address })
                                                });
                                                if (res.ok) {
                                                    router.push('/battle'); // Go back to list
                                                } else {
                                                    const d = await res.json();
                                                    toast.error(d.error || 'Failed to cancel');
                                                }
                                            } catch (err) {
                                                console.error(err);
                                            }
                                        });
                                    }}
                                    className="mt-3 px-6 py-2 bg-red-500/10 text-red-500 font-bold rounded-xl hover:bg-red-500/20 transition-all flex items-center gap-2 text-sm border border-red-500/20"
                                >
                                    <span>🚫</span> Cancel Battle
                                </button>
                            </div>
                        )}

                        <div className="w-28 h-28 rounded-full border-4 border-red-600/50 overflow-hidden mb-4 bg-[#0a0b1e] shadow-lg">
                            {battle.player2?.twitterHandle ? (
                                <img
                                    key={`p2-${battle.player2.twitterHandle}-${battle.player2.avatar}`}
                                    src={getPfpUrl(battle.player2.twitterHandle, battle.player2.avatar)}
                                    className="w-full h-full object-cover"
                                    alt={battle.player2.twitterHandle}
                                    onError={(e) => {
                                        const target = e.target as HTMLImageElement;
                                        const handle = battle.player2.twitterHandle || "opponent";
                                        if (!target.src.startsWith('data:image/svg+xml')) {
                                            target.src = getAvatarSvg(handle);
                                        }
                                    }}
                                />
                            ) : (
                                <div className="w-full h-full flex items-center justify-center text-4xl bg-white/5">?</div>
                            )}
                        </div>
                        <h2 className="text-2xl font-black">
                            @{p2Profile?.farcaster_id || p2Profile?.x_handle || battle.player2?.twitterHandle || "Waiting..."}
                        </h2>
                        <div className="text-red-400 font-bold uppercase tracking-widest text-sm mb-6">Opponent</div>

                        {/* P2 Score Area */}
                        {battle.player2 ? (
                            <div className="w-full bg-gray-100 dark:bg-black/30 p-6 rounded-xl border border-gray-200 dark:border-white/5 text-center">
                                <div className="text-xs text-gray-500 uppercase mb-1">Score</div>
                                <div className="text-4xl font-black text-gray-900 dark:text-white">{battle.player2.score || 0}</div>
                            </div>
                        ) : (
                            <div className="w-full py-8 text-center border border-dashed border-white/10 rounded-xl text-gray-600 font-bold italic">
                                Waiting for entry...
                            </div>
                        )}

                        {/* ACTION BUTTONS FOR PLAYER 2 */}
                        {!isPlayer1 && (
                            <div className="w-full mt-4">
                                {isPending ? (
                                    <div className="flex gap-2">
                                        <button
                                            onClick={handleDeclineChallenge}
                                            disabled={submitting}
                                            className="flex-1 py-4 bg-gray-100 dark:bg-white/5 hover:bg-gray-200 dark:hover:bg-white/10 text-red-500 rounded-xl font-bold text-lg transition-all"
                                        >
                                            DECLINE
                                        </button>
                                        <button
                                            onClick={handleAcceptChallenge}
                                            disabled={submitting}
                                            className="flex-[2] py-4 bg-green-600 hover:bg-green-500 rounded-xl font-black text-lg text-white transition-all shadow-lg hover:shadow-green-600/40 animate-pulse flex items-center justify-center gap-2"
                                        >
                                            {submitting ? "JOINING..." : "ACCEPT CHALLENGE (-5 XP)"}
                                        </button>
                                    </div>
                                ) : (isActive && isPlayer2) ? (
                                    <button
                                        onClick={handlePlayGame}
                                        disabled={battle.player2?.score && battle.player2.score > 0} // DISABLE if score > 0
                                        className={`w-full py-3 rounded-xl font-bold transition-all shadow-lg ${battle.player2?.score && battle.player2.score > 0 ? 'bg-green-600/20 text-green-500 border border-green-500/50 cursor-not-allowed' : 'bg-red-600 hover:bg-red-500 hover:shadow-red-600/40'}`}
                                    >
                                        {battle.player2?.score && battle.player2.score > 0 ? "Score Submitted ✅" : "Play Game"}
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
