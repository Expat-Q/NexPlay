import React from 'react';
import { Trophy } from 'lucide-react';

type MatchPlayer = {
    wallet: string;
    username: string;
    avatar: string;
    score: number;
};

type Match = {
    id: string;
    round: number;
    player1: MatchPlayer;
    player2: MatchPlayer;
    winner_wallet: string | null;
    status: string;
};

interface TournamentBracketProps {
    matches: Match[];
}

export default function TournamentBracket({ matches }: TournamentBracketProps) {
    // Determine Bracket Size logic
    // We check total matches or active round 1 matches. 
    // 4 Players = 3 matches. 8 Players = 7 matches.
    // If backend generated a ghost R3 for a 4-player tourney, we want to ignore it.
    // Heuristic: If we have < 5 matches OR if R1-M3/M4 are effectively empty/BYEs
    const isBottomHalfEmpty = matches.every(m => {
        if (m.id === 'R1-M3' || m.id === 'R1-M4') {
            // Check if players are missing or BYE
            const p1 = m.player1?.username || 'BYE';
            const p2 = m.player2?.username || 'BYE';
            return p1 === 'BYE' && p2 === 'BYE';
        }
        return true;
    });

    const isSmallBracket = matches.length <= 4 || isBottomHalfEmpty;

    // MAPPINGS
    let qf1, qf2, qf3, qf4, sf1, sf2, final;

    if (isSmallBracket) {
        // 4 Players: R1 matches are effectively Semis
        // We MAP R1 matches to SF slots, and R2 match to Final slot.
        const r1m1 = matches.find(m => m.id === 'R1-M1');
        const r1m2 = matches.find(m => m.id === 'R1-M2');

        sf1 = r1m1;
        sf2 = r1m2;
        final = matches.find(m => m.id === 'R2-M1');
    } else {
        // 8 Players: Standard Layout
        qf1 = matches.find(m => m.id === 'R1-M1');
        qf2 = matches.find(m => m.id === 'R1-M2');
        sf1 = matches.find(m => m.id === 'R2-M1'); // Winner of QF1 vs QF2

        qf3 = matches.find(m => m.id === 'R1-M3');
        qf4 = matches.find(m => m.id === 'R1-M4');
        sf2 = matches.find(m => m.id === 'R2-M2'); // Winner of QF3 vs QF4

        final = matches.find(m => m.id === 'R3-M1');
    }

    const MatchCard = ({ match, side = 'left' }: { match?: Match, side?: 'left' | 'right' | 'center' }) => {
        if (!match) return <div className="w-32 h-14 border border-white/5 rounded-lg bg-white/5 animate-pulse"></div>;

        return (
            <div className={`w-36 bg-[#1e2030] border ${match.status === 'COMPLETED' ? 'border-green-500/30' : 'border-blue-500/20'} rounded-lg overflow-hidden shadow-lg relative z-10 text-[10px]`}>
                {/* P1 */}
                <div className={`p-1.5 flex justify-between items-center border-b border-white/5 ${match.winner_wallet && match.winner_wallet === match.player1.wallet ? 'bg-gradient-to-r from-green-500/20 to-transparent' : ''}`}>
                    <div className="flex items-center gap-1.5 overflow-hidden">
                        <div className="w-4 h-4 rounded-full bg-gray-700 shrink-0">
                            {match.player1.avatar && <img src={match.player1.avatar} className="w-full h-full rounded-full" />}
                        </div>
                        <span className="font-bold text-gray-300 truncate w-20">{match.player1.username || 'TBD'}</span>
                    </div>
                    <span className="font-mono text-blue-400 font-bold">{match.player1.score}</span>
                </div>
                {/* P2 */}
                <div className={`p-1.5 flex justify-between items-center ${match.winner_wallet && match.winner_wallet === match.player2.wallet ? 'bg-gradient-to-r from-green-500/20 to-transparent' : ''}`}>
                    <div className="flex items-center gap-1.5 overflow-hidden">
                        <div className="w-4 h-4 rounded-full bg-gray-700 shrink-0">
                            {match.player2.avatar && <img src={match.player2.avatar} className="w-full h-full rounded-full" />}
                        </div>
                        <span className="font-bold text-gray-300 truncate w-20">{match.player2.username || 'TBD'}</span>
                    </div>
                    <span className="font-mono text-blue-400 font-bold">{match.player2.score}</span>
                </div>
            </div>
        );
    };

    // Champion Card Component
    const ChampionCard = ({ match }: { match: Match }) => {
        const winner = match.winner_wallet === match.player1.wallet ? match.player1 : match.player2;
        if (!winner) return <MatchCard match={match} side="center" />;

        return (
            <div className="flex flex-col items-center justify-center animate-in zoom-in duration-500">
                <div className="w-20 h-20 rounded-full border-4 border-yellow-500 shadow-[0_0_30px_rgba(234,179,8,0.5)] mb-3 relative group overflow-hidden">
                    <img src={winner.avatar} className="w-full h-full object-cover" />
                    <div className="absolute inset-0 bg-black/20 group-hover:bg-transparent transition-all"></div>
                </div>
                <div className="text-lg font-black text-white uppercase tracking-wider mb-1 text-shadow-sm">{winner.username}</div>
                <div className="text-xs font-bold text-yellow-500 bg-yellow-500/10 px-3 py-1 rounded-full border border-yellow-500/30">
                    🏆 TOURNAMENT CHAMPION
                </div>
            </div>
        );
    };

    return (
        <div className="w-full relative group">
            {/* Mobile Scroll Hint */}
            <div className="absolute top-0 right-0 p-2 md:hidden z-30 opacity-50 pointer-events-none text-[8px] uppercase tracking-widest text-blue-400">
                &larr; Scroll &rarr;
            </div>

            <div className="w-full overflow-x-auto pb-4 hide-scrollbar">
                <div className="min-w-[700px] flex justify-center py-8 relative px-4">
                    {/* BACKGROUND LOGO OPACITY */}
                    <div className="absolute inset-0 flex items-center justify-center pointer-events-none opacity-5">
                        <Trophy size={300} />
                    </div>

                    {/* LEFT WING */}
                    <div className="flex items-center">
                        {/* QF Column - HIDE if small bracket */}
                        {!isSmallBracket && (
                            <div className="flex flex-col gap-8 mr-6 relative">
                                <MatchCard match={qf1} />
                                <MatchCard match={qf2} />
                                {/* Connectors */}
                                <div className="absolute top-8 right-[-12px] w-3 h-full border-r border-blue-500/30 rounded-r-lg" style={{ height: 'calc(100% - 72px)' }}></div>
                                <div className="absolute top-[50%] right-[-24px] w-6 h-px bg-blue-500/30"></div>
                            </div>
                        )}

                        {/* SF Column (Becomes Round 1 display for Small Bracket) */}
                        <div className="flex flex-col gap-4 mr-6 relative mt-0.5">
                            <MatchCard match={sf1} />
                            {/* Connector to Final */}
                            <div className="absolute top-1/2 right-[-24px] w-6 h-px bg-blue-500/30"></div>
                        </div>
                    </div>

                    {/* CENTER FINAL */}
                    <div className="flex flex-col items-center justify-center relative mx-2 z-20">
                        {final && final.status === 'COMPLETED' ? (
                            <ChampionCard match={final} />
                        ) : (
                            <>
                                < Trophy className="text-yellow-500 mb-2 drop-shadow-[0_0_10px_rgba(234,179,8,0.5)]" size={24} />
                                <div className="text-[10px] uppercase font-black tracking-widest text-white mb-2 text-shadow">Champions</div>
                                <div className="transform scale-110 shadow-[0_0_30px_rgba(59,130,246,0.3)] bg-[#1e2030] rounded-xl border border-yellow-500/30">
                                    <MatchCard match={final} side="center" />
                                </div>
                            </>
                        )}
                    </div>

                    {/* RIGHT WING */}
                    <div className="flex items-center">
                        {/* SF Column */}
                        <div className="flex flex-col gap-4 ml-6 relative mt-0.5">
                            <MatchCard match={sf2} />
                            {/* Connector from Final */}
                            <div className="absolute top-1/2 left-[-24px] w-6 h-px bg-blue-500/30"></div>
                        </div>

                        {/* QF Column - HIDE if small bracket */}
                        {!isSmallBracket && (
                            <div className="flex flex-col gap-8 ml-6 relative">
                                <MatchCard match={qf3} side="right" />
                                <MatchCard match={qf4} side="right" />
                                {/* Connectors - Mirrored */}
                                <div className="absolute top-8 left-[-12px] w-3 h-full border-l border-blue-500/30 rounded-l-lg" style={{ height: 'calc(100% - 72px)' }}></div>
                                <div className="absolute top-[50%] left-[-24px] w-6 h-px bg-blue-500/30"></div>
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
}
