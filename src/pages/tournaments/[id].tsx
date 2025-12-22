import { useRouter } from "next/router";
import { useState, useEffect } from "react";
import Navbar from "@/components/Navbar";
import { Tournament } from "@/types/tournament";
import { useAccount } from "wagmi";
import { toast } from "react-hot-toast";
import Bracket from "@/components/tournament/Bracket";
import Head from "next/head";
import Link from "next/link";

export default function TournamentDetail() {
    const router = useRouter();
    const { id } = router.query;
    const [tournament, setTournament] = useState<Tournament | null>(null);
    const { address } = useAccount();
    const [loading, setLoading] = useState(false);

    const fetchTournament = async () => {
        if (!id) return;
        const res = await fetch(`/api/tournaments/${id}`);
        if (res.ok) {
            const data = await res.json();
            setTournament(data);
        }
    };

    useEffect(() => {
        fetchTournament();
        // Poll for updates
        const interval = setInterval(fetchTournament, 5000);
        return () => clearInterval(interval);
    }, [id]);

    const handleJoin = async () => {
        if (!address) {
            toast.error("Please connect wallet");
            return;
        }
        setLoading(true);
        try {
            const res = await fetch("/api/tournaments/join", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    tournamentId: id,
                    address: address,
                    twitterHandle: `User ${address.slice(0, 4)}`, // Mock handle
                    avatar: `https://avatars.jakerunzer.com/${address}` // Mock avatar
                })
            });
            if (res.ok) {
                toast.success("Joined Tournament!");
                fetchTournament();
            } else {
                const err = await res.json();
                toast.error(err.error || "Failed to join");
            }
        } catch (e) {
            toast.error("Error joining");
        } finally {
            setLoading(false);
        }
    };

    const handleStart = async () => {
        setLoading(true);
        try {
            const res = await fetch("/api/tournaments/start", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ tournamentId: id })
            });
            if (res.ok) {
                toast.success("Tournament Started!");
                fetchTournament();
            } else {
                const err = await res.json();
                toast.error(err.error || "Failed to start");
            }
        } catch (e) {
            toast.error("Error starting");
        } finally {
            setLoading(false);
        }
    };

    const handleStartMatch = async (matchId: string) => {
        try {
            const res = await fetch("/api/tournaments/start-match", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ tournamentId: id, matchId })
            });
            if (res.ok) {
                toast.success("Match Started! Redirecting...");
                const data = await res.json();
                // We reload to update UI state (button becomes View Battle)
                fetchTournament();
            } else {
                toast.error("Failed to start match");
            }
        } catch (e) {
            toast.error("Error starting match");
        }
    };

    const handleCheckWinner = async (matchId: string) => {
        try {
            const res = await fetch("/api/tournaments/advance", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ tournamentId: id, matchId })
            });
            if (res.ok) {
                const data = await res.json();
                if (data.message === 'Match already completed') {
                    toast.success("Match already updated!");
                } else {
                    toast.success("Bracket Updated!");
                    fetchTournament();
                }
            } else {
                const err = await res.json();
                if (err.error?.includes('not completed')) {
                    toast('Battle still in progress', { icon: '⏳' });
                } else {
                    toast.error(err.error || "Failed to update match");
                }
            }
        } catch (e) {
            toast.error("Error checking winner");
        }
    };

    // DEBUG ONLY: Add Bot
    const handleAddBot = async () => {
        try {
            const botId = Math.floor(Math.random() * 10000);
            const res = await fetch("/api/tournaments/join", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    tournamentId: id,
                    address: `0xBot${botId}`,
                    twitterHandle: `Bot_${botId}`,
                    avatar: `https://avatars.jakerunzer.com/Bot${botId}`
                })
            });
            if (res.ok) {
                toast.success("Bot Added!");
                fetchTournament();
            } else {
                toast.error("Failed to add bot");
            }
        } catch (e) {
            toast.error("Error adding bot");
        }
    };

    if (!tournament) return <div className="min-h-screen bg-gray-50 dark:bg-[#0a0b1e] flex items-center justify-center">Loading...</div>;

    return (
        <div className="min-h-screen bg-gray-50 dark:bg-[#0a0b1e] text-gray-900 dark:text-white">
            <Head>
                <title>{tournament.name} | Base Sport Fantasy</title>
            </Head>
            <Navbar />

            <div className="container mx-auto px-4 py-8">
                {/* Back Link */}
                <div className="mb-4">
                    <Link href="/battle">
                        <span className="text-gray-500 hover:text-gray-900 dark:hover:text-white cursor-pointer flex items-center gap-2">
                            ← Back to Arena
                        </span>
                    </Link>
                </div>

                {/* Header */}
                <div className="mb-8 p-8 rounded-3xl bg-white dark:bg-[#13152A] border border-gray-200 dark:border-white/5 relative overflow-hidden">
                    {/* ... (Same header content as before) ... */}
                    <div className="relative z-10 flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
                        <div>
                            <div className="flex items-center gap-3 mb-2">
                                <span className="px-3 py-1 rounded-full text-xs font-bold bg-blue-100 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400">
                                    {tournament.sport}
                                </span>
                                <span className={`text-xs font-bold ${tournament.status === 'OPEN' ? 'text-green-500' :
                                        tournament.status === 'ACTIVE' ? 'text-yellow-500' :
                                            'text-gray-500'
                                    }`}>
                                    {tournament.status}
                                </span>
                            </div>
                            <h1 className="text-4xl font-black mb-2">{tournament.name}</h1>
                            <p className="text-gray-500 dark:text-gray-400">
                                {tournament.participants.length} / {tournament.size} Players • {tournament.prizePool} Prize Pool
                            </p>
                        </div>

                        <div className="flex gap-4">
                            {tournament.status === 'OPEN' && (
                                <>
                                    <button
                                        onClick={handleJoin}
                                        disabled={loading || tournament.participants.some(p => p.address === address)}
                                        className="px-8 py-3 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-bold transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                                    >
                                        {tournament.participants.some(p => p.address === address) ? 'Joined' : 'Join Tournament'}
                                    </button>
                                    <button
                                        onClick={handleAddBot}
                                        disabled={loading}
                                        className="px-4 py-3 bg-gray-600 hover:bg-gray-700 text-white rounded-xl font-bold transition-all text-sm"
                                    >
                                        + Bot
                                    </button>
                                </>
                            )}

                            {tournament.status === 'OPEN' && tournament.participants.length >= 2 && ( // Allowing start with 2 for testing
                                <button
                                    onClick={handleStart}
                                    disabled={loading}
                                    className="px-8 py-3 bg-purple-600 hover:bg-purple-700 text-white rounded-xl font-bold transition-all disabled:opacity-50"
                                >
                                    Start Tournament (Admin)
                                </button>
                            )}
                        </div>
                    </div>
                </div>

                {/* Participants */}
                <div className="mb-12">
                    <h2 className="text-2xl font-bold mb-6">Participants</h2>
                    <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-8 gap-4">
                        {tournament.participants.map((p, i) => (
                            <div key={i} className="flex items-center gap-3 p-3 rounded-xl bg-white dark:bg-[#13152A] border border-gray-200 dark:border-white/5">
                                <div className="w-8 h-8 rounded-full bg-gradient-to-tr from-blue-500 to-purple-500 flex items-center justify-center text-xs font-bold text-white">
                                    {p.twitterHandle?.[0] || 'P'}
                                </div>
                                <span className="text-sm font-medium truncate">{p.twitterHandle}</span>
                            </div>
                        ))}
                    </div>
                </div>

                {/* Bracket Section */}
                {tournament.status !== 'OPEN' && (
                    <div className="mb-12">
                        <h2 className="text-2xl font-bold mb-6">Bracket</h2>
                        <div className="overflow-x-auto pb-4">
                            <Bracket
                                rounds={tournament.rounds}
                                onStartMatch={handleStartMatch}
                                onCheckWinner={handleCheckWinner}
                                currentUserId={address}
                            />
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
}
