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
    // Determine Bracket Depth/Size
    // Max Round determines the depth.
    const maxRound = Math.max(...matches.map(m => m.round), 1); // e.g. 4 for 16-player, 3 for 8-player, 2 for 4-player.

    // Group matches by round
    const rounds = {
        1: matches.filter(m => m.round === 1).sort((a, b) => a.id.localeCompare(b.id)),
        2: matches.filter(m => m.round === 2).sort((a, b) => a.id.localeCompare(b.id)),
        3: matches.filter(m => m.round === 3).sort((a, b) => a.id.localeCompare(b.id)),
        4: matches.filter(m => m.round === 4).sort((a, b) => a.id.localeCompare(b.id)),
    };

    // Helper to split Left/Right wings
    const getLeftRight = (roundMatches: Match[]) => {
        const half = Math.ceil(roundMatches.length / 2);
        return [roundMatches.slice(0, half), roundMatches.slice(half)];
    };

    // Define Columns based on "Distance from Final"
    // Final is always MaxRound.
    // Semis is MaxRound - 1.
    // Quarters is MaxRound - 2.
    // R16 is MaxRound - 3.

    const finalMatch = matches.find(m => m.round === maxRound);
    const semis = rounds[maxRound - 1] || [];
    const quarters = rounds[maxRound - 2] || [];
    const r16 = rounds[maxRound - 3] || [];

    const [semisL, semisR] = getLeftRight(semis);
    const [quartersL, quartersR] = getLeftRight(quarters);
    const [r16L, r16R] = getLeftRight(r16);

    const MatchCard = ({ match, side = 'left' }: { match?: Match, side?: 'left' | 'right' | 'center' }) => {
        if (!match) return <div className="w-32 h-14 border border-white/5 rounded-lg bg-white/5 animate-pulse mb-4"></div>;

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

    // Connector Helper
    const Connector = ({ isLeft, heightStyle }: { isLeft: boolean, heightStyle?: any }) => (
        isLeft ? (
            <>
                <div className="absolute top-8 right-[-12px] w-3 border-r border-blue-500/30 rounded-r-lg" style={heightStyle}></div>
                <div className="absolute top-[50%] right-[-24px] w-6 h-px bg-blue-500/30"></div>
            </>
        ) : (
            <>
                <div className="absolute top-8 left-[-12px] w-3 border-l border-blue-500/30 rounded-l-lg" style={heightStyle}></div>
                <div className="absolute top-[50%] left-[-24px] w-6 h-px bg-blue-500/30"></div>
            </>
        )
    );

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
                        {/* R16 Left (Only if size 16) */}
                        {r16L.length > 0 && (
                            <div className="flex flex-col justify-around mr-6 relative h-full gap-4">
                                {r16L.map((m, i) => (
                                    <div key={m.id} className="relative">
                                        <MatchCard match={m} />
                                        {/* Pair Connector every 2 matches */}
                                        {i % 2 === 0 && <Connector isLeft={true} heightStyle={{ height: 'calc(100% + 16px)', top: '50%' }} />}
                                    </div>
                                ))}
                            </div>
                        )}

                        {/* QF Left */}
                        {quartersL.length > 0 && (
                            <div className="flex flex-col justify-around mr-6 relative gap-8">
                                {quartersL.map((m, i) => (
                                    <div key={m.id} className="relative">
                                        <MatchCard match={m} />
                                        {/* Connect R16 to this? No, R16 is purely previous column. 
                                            We need Connectors FROM this to SF.
                                            But wait, the connector logic is visual.
                                            If R16 exists, it needs to connect TO QF.
                                            The previous connector logic was "Vertical Bar + Horizontal Line".
                                          */}
                                        {/* Connector to SF */}
                                        {i % 2 === 0 && <Connector isLeft={true} heightStyle={{ height: 'calc(100% + 32px)', top: '50%' }} />}
                                    </div>
                                ))}
                            </div>
                        )}

                        {/* SF Left (Always exists if MaxRound >= 2) */}
                        <div className="flex flex-col justify-around mr-6 relative">
                            {semisL.map(m => (
                                <div key={m.id} className="relative">
                                    <MatchCard match={m} />
                                    {/* Connector to Final */}
                                    <div className="absolute top-1/2 right-[-24px] w-6 h-px bg-blue-500/30"></div>
                                </div>
                            ))}
                        </div>
                    </div>

                    {/* CENTER FINAL */}
                    <div className="flex flex-col items-center justify-center relative mx-2 z-20">
                        {finalMatch && finalMatch.status === 'COMPLETED' ? (
                            <ChampionCard match={finalMatch} />
                        ) : (
                            <>
                                < Trophy className="text-yellow-500 mb-2 drop-shadow-[0_0_10px_rgba(234,179,8,0.5)]" size={24} />
                                <div className="text-[10px] uppercase font-black tracking-widest text-white mb-2 text-shadow">Champions</div>
                                <div className="transform scale-110 shadow-[0_0_30px_rgba(59,130,246,0.3)] bg-[#1e2030] rounded-xl border border-yellow-500/30">
                                    <MatchCard match={finalMatch} side="center" />
                                </div>
                            </>
                        )}
                    </div>

                    {/* RIGHT WING */}
                    <div className="flex items-center">
                        {/* SF Right */}
                        <div className="flex flex-col justify-around ml-6 relative">
                            {semisR.map(m => (
                                <div key={m.id} className="relative">
                                    <MatchCard match={m} />
                                    {/* Connector from Final */}
                                    <div className="absolute top-1/2 left-[-24px] w-6 h-px bg-blue-500/30"></div>
                                </div>
                            ))}
                        </div>

                        {/* QF Right */}
                        {quartersR.length > 0 && (
                            <div className="flex flex-col justify-around ml-6 relative gap-8">
                                {quartersR.map((m, i) => (
                                    <div key={m.id} className="relative">
                                        <MatchCard match={m} />
                                        {i % 2 === 0 && <Connector isLeft={false} heightStyle={{ height: 'calc(100% + 32px)', top: '50%' }} />}
                                    </div>
                                ))}
                            </div>
                        )}

                        {/* R16 Right */}
                        {r16R.length > 0 && (
                            <div className="flex flex-col justify-around ml-6 relative gap-4">
                                {r16R.map((m, i) => (
                                    <div key={m.id} className="relative">
                                        <MatchCard match={m} />
                                        {i % 2 === 0 && <Connector isLeft={false} heightStyle={{ height: 'calc(100% + 16px)', top: '50%' }} />}
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
}
