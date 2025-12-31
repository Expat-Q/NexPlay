import React, { useEffect, useState } from 'react';
import TournamentCard from '@/components/tournaments/TournamentCard';
import TournamentModal from '@/components/tournaments/TournamentModal';

export default function TournamentList() {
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
        <div className="w-full">
            {/* Modal */}
            {selectedTournament && (
                <TournamentModal
                    tournament={selectedTournament}
                    isOpen={!!selectedTournament}
                    onClose={() => setSelectedTournament(null)}
                    onJoinSuccess={() => {
                        fetchTournaments();
                    }}
                />
            )}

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
    );
}
