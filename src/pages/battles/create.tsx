import Link from "next/link";
import { useState } from "react";
import { useAccount } from "wagmi";
import { useRouter } from "next/router";

export default function CreateBattlePage() {
    const router = useRouter();
    const { isConnected, address } = useAccount();
    const [myHandle, setMyHandle] = useState("");
    const [opponentHandle, setOpponentHandle] = useState("");
    const [category, setCategory] = useState("thread");
    const [showRules, setShowRules] = useState(false);
    const [isSubmitting, setIsSubmitting] = useState(false);

    const handleInitialSubmit = () => {
        if (!myHandle || !opponentHandle) return;
        setShowRules(true);
    };

    const handleConfirmRules = async () => {
        if (!address) return;
        setIsSubmitting(true);
        try {
            const res = await fetch('/api/battles/create', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    playerAddress: address,
                    myHandle,
                    opponentHandle,
                    sport: category // Reuse 'sport' field for category to keep DB simple for now
                })
            });

            if (!res.ok) throw new Error("Failed to create battle");
            const data = await res.json();

            // Redirect to a join/share page or back to battles list
            router.push(`/battles/${data.id}`);
        } catch (error) {
            console.error(error);
            alert("Failed to create battle");
        } finally {
            setIsSubmitting(false);
        }
    };

    return (
        <main className="min-h-screen bg-[#0a0b1e] text-white selection:bg-purple-500/30 p-6 animate-fadeIn pb-24 relative">
            <div className="max-w-xl mx-auto">
                <div className="flex items-center gap-3 mb-8 animate-slideInLeft">
                    <Link href="/battles">
                        <div className="w-10 h-10 rounded-full bg-white/5 border border-white/10 flex items-center justify-center hover:bg-white/10 transition-all cursor-pointer">
                            <span className="text-xl text-white">←</span>
                        </div>
                    </Link>
                    <div className="flex flex-col">
                        <h1 className="text-3xl font-black text-white tracking-tight">Create PvP Battle</h1>
                        <span className="text-sm font-bold text-gray-400 uppercase tracking-widest">Challenge a Friend</span>
                    </div>
                </div>

                <div className="bg-[#13152A] rounded-3xl p-8 border border-white/10 shadow-2xl relative overflow-hidden">

                    {/* Inputs */}
                    <div className="space-y-6">
                        <div>
                            <label className="block text-sm font-bold text-gray-400 mb-2 uppercase tracking-wide">Category</label>
                            <select
                                value={category}
                                onChange={(e) => setCategory(e.target.value)}
                                className="w-full bg-black/20 border border-white/10 rounded-xl p-4 text-white focus:outline-none focus:border-blue-500 transition-colors"
                            >
                                <option value="thread">📝 Thread (Long Form)</option>
                                <option value="video">🎥 Video Content</option>
                                <option value="art">🎨 Digital Art / Meme</option>
                            </select>
                        </div>

                        <div>
                            <label className="block text-sm font-bold text-gray-400 mb-2 uppercase tracking-wide">Your X Handle</label>
                            <div className="flex items-center gap-4">
                                <div className="relative flex-1">
                                    <span className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-500 font-bold">@</span>
                                    <input
                                        type="text"
                                        value={myHandle}
                                        onChange={(e) => setMyHandle(e.target.value)}
                                        className="w-full bg-black/20 border border-white/10 rounded-xl p-4 pl-10 text-white placeholder-gray-600 focus:outline-none focus:border-blue-500 transition-colors font-bold"
                                        placeholder="your_handle"
                                    />
                                </div>
                                {myHandle && (
                                    <div className="w-12 h-12 rounded-full border border-white/10 bg-white/5 overflow-hidden">
                                        <img
                                            src={`https://api.dicebear.com/9.x/avataaars/svg?seed=${myHandle}`}
                                            alt="Preview"
                                            className="w-full h-full object-cover"
                                        />
                                    </div>
                                )}
                            </div>
                        </div>

                        <div>
                            <label className="block text-sm font-bold text-gray-400 mb-2 uppercase tracking-wide">Opponent's X Handle</label>
                            <div className="flex items-center gap-4">
                                <div className="relative flex-1">
                                    <span className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-500 font-bold">@</span>
                                    <input
                                        type="text"
                                        value={opponentHandle}
                                        onChange={(e) => setOpponentHandle(e.target.value)}
                                        className="w-full bg-black/20 border border-white/10 rounded-xl p-4 pl-10 text-white placeholder-gray-600 focus:outline-none focus:border-red-500 transition-colors font-bold"
                                        placeholder="opponent_handle"
                                    />
                                </div>
                                {opponentHandle && (
                                    <div className="w-12 h-12 rounded-full border border-white/10 bg-white/5 overflow-hidden">
                                        <img
                                            src={`https://api.dicebear.com/9.x/avataaars/svg?seed=${opponentHandle}`}
                                            alt="Preview"
                                            className="w-full h-full object-cover"
                                        />
                                    </div>
                                )}
                            </div>
                        </div>

                        <button
                            onClick={handleInitialSubmit}
                            disabled={!myHandle || !opponentHandle}
                            className={`w-full py-4 rounded-xl font-black text-lg transition-all shadow-lg mt-4 ${(!myHandle || !opponentHandle)
                                ? "bg-gray-800 text-gray-500 cursor-not-allowed"
                                : "bg-gradient-to-r from-blue-600 to-purple-600 text-white hover:shadow-blue-500/25"
                                }`}
                        >
                            Next: Review Rules
                        </button>
                    </div>
                </div>
            </div>

            {/* Rules Modal */}
            {showRules && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-fadeIn">
                    <div className="bg-[#1a1c35] max-w-md w-full rounded-3xl border border-white/10 overflow-hidden shadow-2xl animate-scaleIn">
                        <div className="p-6 border-b border-white/5 bg-red-500/10">
                            <h2 className="text-2xl font-black text-white text-center">⚠️ Battle Rules</h2>
                        </div>
                        <div className="p-6 space-y-4 text-gray-300 text-sm leading-relaxed overflow-y-auto max-h-[60vh] custom-scrollbar">
                            <ul className="space-y-3">
                                <li className="flex gap-3">
                                    <span className="text-red-400 font-bold">1.</span>
                                    <span>Only <strong>ONE</strong> post allowed per player.</span>
                                </li>
                                <li className="flex gap-3">
                                    <span className="text-red-400 font-bold">2.</span>
                                    <span>Editing or Deleting your post results in <strong>Instant Disqualification</strong>.</span>
                                </li>
                                <li className="flex gap-3">
                                    <span className="text-red-400 font-bold">3.</span>
                                    <span>Buying engagement (likes/RTs) leads to a <strong>Permanent Ban</strong>.</span>
                                </li>
                                <li className="flex gap-3">
                                    <span className="text-red-400 font-bold">4.</span>
                                    <span>Discussion carries 2x weight. Retweets carry 3x weight.</span>
                                </li>
                            </ul>
                        </div>
                        <div className="p-6 border-t border-white/5 bg-black/20 flex gap-4">
                            <button
                                onClick={() => setShowRules(false)}
                                className="flex-1 py-3 rounded-xl border border-white/10 text-gray-400 font-bold hover:bg-white/5"
                            >
                                Cancel
                            </button>
                            <button
                                onClick={handleConfirmRules}
                                disabled={isSubmitting}
                                className="flex-1 py-3 rounded-xl bg-red-600 hover:bg-red-500 text-white font-bold transition-colors flex items-center justify-center gap-2"
                            >
                                {isSubmitting ? (
                                    <div className="w-5 h-5 border-2 border-white/50 border-t-white rounded-full animate-spin"></div>
                                ) : (
                                    "I Accept & Challenge"
                                )}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </main>
    );
}
