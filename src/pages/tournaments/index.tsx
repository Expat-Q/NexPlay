import React, { useEffect, useState } from 'react';
import { useAccount } from 'wagmi';
import Link from 'next/link';
import TournamentCard from '@/components/tournaments/TournamentCard';
import TournamentModal from '@/components/tournaments/TournamentModal';

export default function TournamentsPage() {
    const { isConnected } = useAccount();
    const [tournaments, setTournaments] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [selectedTournament, setSelectedTournament] = useState<any | null>(null);

    const fetchTournaments = async () => {
        setLoading(true);
        try {
            const res = await fetch('/api/tournaments/list');
            const data = await res.json();
            if (data.success) {
                setTournaments(data.tournaments);
            }
        } catch (e) {
            console.error(e);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchTournaments();
    }, []);

    return (
        <main className="min-h-screen bg-[#0a0b1e] text-white selection:bg-purple-500/30 p-6 pb-24">
            <div className="max-w-7xl mx-auto">
                {/* Header */}
                <div className="flex items-center justify-between mb-12">
                    <div className="flex items-center gap-4">
                        <Link href="/">
                            <div className="w-10 h-10 rounded-full bg-white/5 border border-white/10 flex items-center justify-center hover:bg-white/10 transition-all cursor-pointer">
                                <span>←</span>
                            </div>
                        </Link>
                        <div>
                            <h1 className="text-4xl font-black tracking-tight mb-2">Tournaments</h1>
                            <p className="text-gray-400">Compete in high-stakes elimination brackets.</p>
                        </div>
                    </div>
                </div>

                {/* Content */}
                {loading ? (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
                        {[1, 2, 3].map(i => (
                            <div key={i} className="h-64 bg-white/5 rounded-3xl animate-pulse"></div>
                        ))}
                    </div>
                ) : tournaments.length === 0 ? (
                    <div className="text-center py-20 bg-white/5 rounded-3xl border border-white/10">
                        <div className="text-6xl mb-4 grayscale opacity-30">🏆</div>
                        <h2 className="text-2xl font-bold mb-2">No Active Tournaments</h2>
                        <p className="text-gray-400">Check back later for upcoming events.</p>
                    </div>
                ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
                        {tournaments.map(t => (
                            <TournamentCard
                                key={t._id}
                                tournament={t}
                                onClick={() => setSelectedTournament(t)}
                            />
                        ))}
                    </div>
                )}
            </div>

            {/* Modal */}
            {selectedTournament && (
                <TournamentModal
                    tournament={selectedTournament}
                    isOpen={!!selectedTournament}
                    onClose={() => setSelectedTournament(null)}
                    onJoinSuccess={() => {
                        fetchTournaments(); // Refresh list to show updated player count
                    }}
                />
            )}
        </main>
    );
}
