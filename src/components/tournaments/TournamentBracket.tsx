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
    const maxRound = Math.max(...matches.map(m => Number(m.round) || 1), 1);

    // Group matches by round dynamically
    const rounds: Record<number, Match[]> = {};
    for (let r = 1; r <= maxRound; r++) {
        rounds[r] = matches
            .filter(m => Number(m.round) === r)
            .sort((a, b) => a.id.localeCompare(b.id));
    }

    // Helper to split Left/Right wings
    const getLeftRight = (roundMatches: Match[]) => {
        if (!roundMatches || roundMatches.length === 0) return [[], []];
        const half = Math.ceil(roundMatches.length / 2);
        return [roundMatches.slice(0, half), roundMatches.slice(half)];
    };

    const finalMatch = matches.find(m => Number(m.round) === maxRound);

    const getRoundTitle = (roundNum: number) => {
        const distanceFromFinal = maxRound - roundNum;
        if (distanceFromFinal === 0) return 'Grand Finals';
        if (distanceFromFinal === 1) return 'Semifinals';
        if (distanceFromFinal === 2) return 'Quarterfinals';
        if (distanceFromFinal === 3) return 'Round of 16';
        if (distanceFromFinal === 4) return 'Round of 32';
        if (distanceFromFinal === 5) return 'Round of 64';
        return `Round ${roundNum}`;
    };

    const MatchCard = ({ match, side = 'left' }: { match?: Match, side?: 'left' | 'right' | 'center' }) => {
        if (!match) return <div className="w-32 h-14 border border-white/5 rounded-lg bg-white/5 animate-pulse mb-4"></div>;

        return (
            <div className={`w-36 bg-[#1e2030] border ${match.status === 'COMPLETED' ? 'border-green-500/30' : 'border-blue-500/20'} rounded-lg overflow-hidden shadow-lg relative z-10 text-[10px]`}>
                {/* P1 */}
                <div className={`p-1.5 flex justify-between items-center border-b border-white/5 ${match.winner_wallet && match.player1?.wallet && match.winner_wallet.toLowerCase() === match.player1.wallet.toLowerCase() ? 'bg-gradient-to-r from-green-500/20 to-transparent' : ''}`}>
                    <div className="flex items-center gap-1.5 overflow-hidden">
                        <div className="w-4 h-4 rounded-full bg-gray-700 shrink-0">
                            {match.player1?.avatar && <img src={match.player1.avatar} className="w-full h-full rounded-full" />}
                        </div>
                        <span className="font-bold text-gray-300 truncate w-20">{match.player1?.username || 'TBD'}</span>
                    </div>
                    <span className="font-mono text-blue-400 font-bold">{match.player1?.score ?? 0}</span>
                </div>
                {/* P2 */}
                <div className={`p-1.5 flex justify-between items-center ${match.winner_wallet && match.player2?.wallet && match.winner_wallet.toLowerCase() === match.player2.wallet.toLowerCase() ? 'bg-gradient-to-r from-green-500/20 to-transparent' : ''}`}>
                    <div className="flex items-center gap-1.5 overflow-hidden">
                        <div className="w-4 h-4 rounded-full bg-gray-700 shrink-0">
                            {match.player2?.avatar && <img src={match.player2.avatar} className="w-full h-full rounded-full" />}
                        </div>
                        <span className="font-bold text-gray-300 truncate w-20">{match.player2?.username || 'TBD'}</span>
                    </div>
                    <span className="font-mono text-blue-400 font-bold">{match.player2?.score ?? 0}</span>
                </div>
            </div>
        );
    };

    // Champion Card Component
    const ChampionCard = ({ match }: { match: Match }) => {
        const winner = match.winner_wallet && match.player1?.wallet && match.winner_wallet.toLowerCase() === match.player1.wallet.toLowerCase()
            ? match.player1
            : match.player2;
        if (!winner) return <MatchCard match={match} side="center" />;

        return (
            <div className="flex flex-col items-center justify-center animate-in zoom-in duration-500">
                <div className="w-20 h-20 rounded-full border-4 border-yellow-500 shadow-[0_0_30px_rgba(234,179,8,0.5)] mb-3 relative group overflow-hidden">
                    <img src={winner.avatar || 'https://assets.coingecko.com/coins/images/279/small/ethereum.png'} className="w-full h-full object-cover" />
                    <div className="absolute inset-0 bg-black/20 group-hover:bg-transparent transition-all"></div>
                </div>
                <div className="text-lg font-black text-white uppercase tracking-wider mb-1 text-shadow-sm">{winner.username || 'Champion'}</div>
                <div className="text-xs font-bold text-yellow-500 bg-yellow-500/10 px-3 py-1 rounded-full border border-yellow-500/30">
                    🏆 TOURNAMENT CHAMPION
                </div>
            </div>
        );
    };

    // Connector Helper
    const Connector = ({ isLeft, heightStyle }: { isLeft: boolean, heightStyle?: React.CSSProperties }) => (
        isLeft ? (
            <>
                <div className="absolute top-8 right-[-12px] w-3 border-r border-blue-500/30 rounded-r-lg pointer-events-none" style={heightStyle}></div>
                <div className="absolute top-[50%] right-[-24px] w-6 h-px bg-blue-500/30 pointer-events-none"></div>
            </>
        ) : (
            <>
                <div className="absolute top-8 left-[-12px] w-3 border-l border-blue-500/30 rounded-l-lg pointer-events-none" style={heightStyle}></div>
                <div className="absolute top-[50%] left-[-24px] w-6 h-px bg-blue-500/30 pointer-events-none"></div>
            </>
        )
    );

    // Build ordered wing rounds from Outer (Round 1) to Inner (Semi-Finals)
    const activeWingRounds: number[] = [];
    for (let r = 1; r < maxRound; r++) {
        if (rounds[r] && rounds[r].length > 0) {
            activeWingRounds.push(r);
        }
    }

    return (
        <div className="w-full relative group">
            {/* Mobile Scroll Hint */}
            <div className="absolute top-0 right-0 p-2 md:hidden z-30 opacity-60 pointer-events-none text-[9px] uppercase tracking-widest text-blue-400 font-bold bg-slate-900/80 px-2 py-1 rounded-lg border border-blue-500/20">
                &larr; Scroll Bracket &rarr;
            </div>

            <div className="w-full overflow-x-auto pb-6 custom-scrollbar">
                <div className="min-w-fit flex justify-center py-8 relative px-6 mx-auto items-center">
                    {/* BACKGROUND LOGO OPACITY */}
                    <div className="absolute inset-0 flex items-center justify-center pointer-events-none opacity-5">
                        <Trophy size={300} />
                    </div>

                    {/* LEFT WING (From Outer Round 1 to Inner Semis) */}
                    <div className="flex items-center">
                        {activeWingRounds.map((r) => {
                            const [leftMatches] = getLeftRight(rounds[r]);
                            if (!leftMatches || leftMatches.length === 0) return null;
                            const isSemi = r === maxRound - 1;
                            const title = getRoundTitle(r);

                            return (
                                <div key={`left-r-${r}`} className="flex flex-col items-center mr-6 relative">
                                    <div className="text-[10px] font-bold uppercase tracking-wider text-blue-400/70 mb-3 font-mono">
                                        {title}
                                    </div>
                                    <div className="flex flex-col justify-around relative h-full gap-4">
                                        {leftMatches.map((m, i) => (
                                            <div key={m.id} className="relative">
                                                <MatchCard match={m} side="left" />
                                                {!isSemi && i % 2 === 0 && (
                                                    <Connector isLeft={true} heightStyle={{ height: 'calc(100% + 24px)', top: '50%' }} />
                                                )}
                                                {isSemi && (
                                                    <div className="absolute top-1/2 right-[-24px] w-6 h-px bg-blue-500/30 pointer-events-none"></div>
                                                )}
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            );
                        })}
                    </div>

                    {/* CENTER GRAND FINAL */}
                    <div className="flex flex-col items-center justify-center relative mx-4 z-20">
                        {finalMatch && finalMatch.status === 'COMPLETED' ? (
                            <ChampionCard match={finalMatch} />
                        ) : (
                            <>
                                <Trophy className="text-yellow-500 mb-2 drop-shadow-[0_0_10px_rgba(234,179,8,0.5)]" size={26} />
                                <div className="text-[10px] uppercase font-black tracking-widest text-white mb-2 text-shadow font-mono">
                                    Grand Finals
                                </div>
                                <div className="transform scale-105 shadow-[0_0_30px_rgba(59,130,246,0.3)] bg-[#1e2030] rounded-xl border border-yellow-500/30">
                                    <MatchCard match={finalMatch} side="center" />
                                </div>
                            </>
                        )}
                    </div>

                    {/* RIGHT WING (From Inner Semis to Outer Round 1) */}
                    <div className="flex items-center">
                        {[...activeWingRounds].reverse().map((r) => {
                            const [, rightMatches] = getLeftRight(rounds[r]);
                            if (!rightMatches || rightMatches.length === 0) return null;
                            const isSemi = r === maxRound - 1;
                            const title = getRoundTitle(r);

                            return (
                                <div key={`right-r-${r}`} className="flex flex-col items-center ml-6 relative">
                                    <div className="text-[10px] font-bold uppercase tracking-wider text-blue-400/70 mb-3 font-mono">
                                        {title}
                                    </div>
                                    <div className="flex flex-col justify-around relative h-full gap-4">
                                        {rightMatches.map((m, i) => (
                                            <div key={m.id} className="relative">
                                                <MatchCard match={m} side="right" />
                                                {!isSemi && i % 2 === 0 && (
                                                    <Connector isLeft={false} heightStyle={{ height: 'calc(100% + 24px)', top: '50%' }} />
                                                )}
                                                {isSemi && (
                                                    <div className="absolute top-1/2 left-[-24px] w-6 h-px bg-blue-500/30 pointer-events-none"></div>
                                                )}
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                </div>
            </div>
        </div>
    );
}
