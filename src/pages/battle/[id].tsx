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

    const handleSubmitPost = async () => {
        if (!battle || !address || !postUrl) return;
        setSubmitting(true);
        try {
            const res = await fetch('/api/battles/submit', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    battleId: battle.id,
                    playerAddress: address,
                    postUrl
                })
            });
            if (!res.ok) throw new Error("Failed to submit");

            // Refresh battle data
            const updatedBattle = await res.json();
            setBattle(updatedBattle);
            setPostUrl("");
        } catch (error) {
            console.error(error);
            alert("Failed to submit post");
        } finally {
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
    // Simple check for Player 2 (mock logic since we don't have a formal join step yet, 
    // assuming address check vs handle matches or open slot)
    // For this MVP refactor, we assume if you are not P1, you are viewing as P2 or Spectator.
    // If we wanted strict auth we'd check handles.
    const isPlayer2 = !isPlayer1; // Simplified for demo

    // Check if waiting for opponent
    const isPending = battle.status === "PENDING";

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
                        <span className="text-sm font-bold text-gray-400 uppercase tracking-widest">{battle.sport} • {battle.status}</span>
                    </div>
                </div>

                <div className="flex flex-col md:flex-row items-center justify-center gap-8 relative">

                    {/* VS Badge with Animation */}
                    <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-20 pointer-events-none hidden md:block">
                        <div className="w-20 h-20 rounded-full bg-red-600 border-4 border-[#0a0b1e] text-white flex items-center justify-center font-black text-3xl shadow-[0_0_30px_rgba(220,38,38,0.5)] animate-pulse">
                            VS
                        </div>
                    </div>

                    {/* Player 1 Card */}
                    <div className="bg-[#13152A] w-full max-w-md rounded-3xl p-8 border border-white/10 flex flex-col items-center animate-slideInLeft relative group hover:border-blue-500/50 transition-colors">
                        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-40 h-40 bg-blue-500/20 rounded-full blur-[50px] pointer-events-none"></div>

                        <div className="w-28 h-28 rounded-full border-4 border-blue-600/50 overflow-hidden mb-4 bg-[#0a0b1e] transform group-hover:scale-105 transition-transform">
                            <img
                                src={`https://api.dicebear.com/9.x/avataaars/svg?seed=${battle.player1.twitterHandle}`}
                                className="w-full h-full object-cover"
                                alt={battle.player1.twitterHandle}
                            />
                        </div>
                        <h2 className="text-2xl font-black">@{battle.player1.twitterHandle}</h2>
                        <div className="text-blue-400 font-bold uppercase tracking-widest text-sm mb-6">Challenger</div>

                        {battle.player1.postId ? (
                            <div className="w-full bg-black/30 p-4 rounded-xl border border-white/5 mb-4">
                                <p className="text-xs text-gray-500 uppercase mb-2">Battle Entry</p>
                                <a href={battle.player1.postId} target="_blank" rel="noreferrer" className="text-blue-400 hover:underline truncate block text-sm font-bold">
                                    {battle.player1.postId}
                                </a>
                                <div className="flex gap-4 mt-3 justify-center text-xs font-mono text-gray-400">
                                    <span>❤️ {battle.player1.currentSnapshot?.likes || 0}</span>
                                    <span>🔁 {battle.player1.currentSnapshot?.retweets || 0}</span>
                                    <span>💬 {battle.player1.currentSnapshot?.replies || 0}</span>
                                </div>
                            </div>
                        ) : (
                            <div className="w-full py-8 text-center border border-dashed border-white/10 rounded-xl text-gray-600 font-bold italic">
                                No post submitted yet
                            </div>
                        )}

                        {isPlayer1 && !battle.player1.postId && (
                            <div className="w-full mt-4">
                                <input
                                    type="text"
                                    placeholder="Paste your X post URL"
                                    className="w-full bg-black/20 border border-white/10 rounded-xl p-3 text-sm mb-2"
                                    value={postUrl}
                                    onChange={e => setPostUrl(e.target.value)}
                                />
                                <button
                                    onClick={handleSubmitPost}
                                    disabled={submitting || !postUrl}
                                    className="w-full py-3 bg-blue-600 hover:bg-blue-500 rounded-xl font-bold transition-colors disabled:opacity-50"
                                >
                                    {submitting ? "Verifying..." : "Submit Entry"}
                                </button>
                            </div>
                        )}
                    </div>

                    {/* Player 2 Card */}
                    <div className="bg-[#13152A] w-full max-w-md rounded-3xl p-8 border border-white/10 flex flex-col items-center relative overflow-hidden animate-slideInRight group hover:border-red-500/50 transition-colors">
                        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-40 h-40 bg-red-500/20 rounded-full blur-[50px] pointer-events-none"></div>

                        {isPending && isPlayer1 && (
                            <div className="absolute inset-0 bg-black/60 backdrop-blur-sm z-10 flex flex-col items-center justify-center p-6 text-center">
                                <h3 className="text-xl font-bold mb-2">Waiting for Opponent</h3>
                                <p className="text-gray-400 text-sm mb-6 max-w-xs">Share the link with @{battle.player2?.twitterHandle || "opponent"} to start.</p>
                                <button
                                    onClick={handleCopyLink}
                                    className="px-6 py-3 bg-white text-black font-bold rounded-xl hover:scale-105 transition-transform flex items-center gap-2"
                                >
                                    <span>🔗</span> Copy Invite Link
                                </button>
                            </div>
                        )}

                        <div className="w-28 h-28 rounded-full border-4 border-red-600/50 overflow-hidden mb-4 bg-[#0a0b1e] transform group-hover:scale-105 transition-transform">
                            {battle.player2?.twitterHandle ? (
                                <img
                                    src={`https://api.dicebear.com/9.x/avataaars/svg?seed=${battle.player2.twitterHandle}`}
                                    className="w-full h-full object-cover"
                                    alt={battle.player2.twitterHandle}
                                />
                            ) : (
                                <div className="w-full h-full flex items-center justify-center text-4xl bg-white/5">?</div>
                            )}
                        </div>
                        <h2 className="text-2xl font-black">@{battle.player2?.twitterHandle || "Waiting..."}</h2>
                        <div className="text-red-400 font-bold uppercase tracking-widest text-sm mb-6">Opponent</div>

                        {battle.player2?.postId ? (
                            <div className="w-full bg-black/30 p-4 rounded-xl border border-white/5 mb-4">
                                <p className="text-xs text-gray-500 uppercase mb-2">Battle Entry</p>
                                <a href={battle.player2.postId} target="_blank" rel="noreferrer" className="text-blue-400 hover:underline truncate block text-sm font-bold">
                                    {battle.player2.postId}
                                </a>
                                <div className="flex gap-4 mt-3 justify-center text-xs font-mono text-gray-400">
                                    <span>❤️ {battle.player2.currentSnapshot?.likes || 0}</span>
                                    <span>🔁 {battle.player2.currentSnapshot?.retweets || 0}</span>
                                    <span>💬 {battle.player2.currentSnapshot?.replies || 0}</span>
                                </div>
                            </div>
                        ) : (
                            <div className="w-full py-8 text-center border border-dashed border-white/10 rounded-xl text-gray-600 font-bold italic">
                                {isPlayer2 ? "Join the Battle" : "Waiting for Entry"}
                            </div>
                        )}

                        {isPlayer2 && (!battle.player2?.postId) && (
                            <div className="w-full mt-4">
                                <h4 className="text-center font-bold mb-2 text-green-400 animate-pulse">📢 Accept Challenge!</h4>
                                <input
                                    type="text"
                                    placeholder="Paste your X post URL to Join"
                                    className="w-full bg-black/20 border border-white/10 rounded-xl p-3 text-sm mb-2 focus:border-red-500 transition-colors"
                                    value={postUrl}
                                    onChange={e => setPostUrl(e.target.value)}
                                />
                                <button
                                    onClick={handleSubmitPost}
                                    disabled={submitting || !postUrl}
                                    className="w-full py-3 bg-red-600 hover:bg-red-500 rounded-xl font-bold transition-colors disabled:opacity-50 shadow-lg hover:shadow-red-600/40"
                                >
                                    {submitting ? "Verifying..." : "Accept & Fight"}
                                </button>
                            </div>
                        )}
                    </div>

                </div>
            </div>
        </main>
    );
}
