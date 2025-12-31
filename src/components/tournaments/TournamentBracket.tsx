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
    // Helper to find match by ID or Position would be better, but we rely on order or ID for now.
    // Assuming generated IDs: R1-M1, R1-M2, R1-M3, R1-M4

    // Left Bracket
    const qf1 = matches.find(m => m.id === 'R1-M1');
    const qf2 = matches.find(m => m.id === 'R1-M2');
    const sf1 = matches.find(m => m.id === 'R2-M1'); // Winner of QF1 vs QF2

    // Right Bracket
    const qf3 = matches.find(m => m.id === 'R1-M3');
    const qf4 = matches.find(m => m.id === 'R1-M4');
    const sf2 = matches.find(m => m.id === 'R2-M2'); // Winner of QF3 vs QF4

    // Final
    const final = matches.find(m => m.id === 'R3-M1');

    const MatchCard = ({ match, side = 'left' }: { match?: Match, side?: 'left' | 'right' | 'center' }) => {
        if (!match) return <div className="w-32 h-14 border border-white/5 rounded-lg bg-white/5 animate-pulse"></div>;

        const isLeft = side === 'left';

        return (
            <div className="w-32 bg-[#1e2030] border border-blue-500/20 rounded-lg overflow-hidden shadow-lg relative z-10 text-[10px]">
                {/* P1 */}
                <div className={`p-1 flex justify-between items-center border-b border-white/5 ${match.winner_wallet === match.player1.wallet ? 'bg-gradient-to-r from-blue-600/20 to-transparent' : ''}`}>
                    <div className="flex items-center gap-1 overflow-hidden">
                        <span className="font-bold text-gray-300 truncate w-16">{match.player1.username}</span>
                    </div>
                    <span className="font-mono text-blue-400">{match.player1.score}</span>
                </div>
                {/* P2 */}
                <div className={`p-1 flex justify-between items-center ${match.winner_wallet === match.player2.wallet ? 'bg-gradient-to-r from-blue-600/20 to-transparent' : ''}`}>
                    <div className="flex items-center gap-1 overflow-hidden">
                        <span className="font-bold text-gray-300 truncate w-16">{match.player2.username}</span>
                    </div>
                    <span className="font-mono text-blue-400">{match.player2.score}</span>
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
                        {/* QF Column */}
                        <div className="flex flex-col gap-8 mr-4 relative">
                            <MatchCard match={qf1} />
                            <MatchCard match={qf2} />

                            {/* Connectors */}
                            <div className="absolute top-7 right-[-10px] w-2.5 h-full border-r border-blue-500/30 rounded-r-lg" style={{ height: 'calc(100% - 56px)' }}></div>
                            <div className="absolute top-[50%] right-[-20px] w-2.5 h-px bg-blue-500/30"></div>
                        </div>

                        {/* SF Column */}
                        <div className="flex flex-col gap-4 mr-4 relative mt-0.5">
                            <MatchCard match={sf1} />
                            {/* Connector to Final */}
                            <div className="absolute top-1/2 right-[-20px] w-5 h-px bg-blue-500/30"></div>
                        </div>
                    </div>

                    {/* CENTER FINAL */}
                    <div className="flex flex-col items-center justify-center relative px-2">
                        <div className="mb-2 text-center">
                            <Trophy className="w-8 h-8 text-yellow-400 drop-shadow-[0_0_15px_rgba(250,204,21,0.5)] mx-auto mb-1" />
                            <div className="text-[8px] font-black tracking-[0.2em] text-blue-200">CHAMPIONS</div>
                        </div>

                        <div className="scale-110 origin-center z-20">
                            <MatchCard match={final} side="center" />
                        </div>
                    </div>

                    {/* RIGHT WING */}
                    <div className="flex items-center flex-row-reverse">
                        {/* QF Column */}
                        <div className="flex flex-col gap-8 ml-4 relative">
                            <MatchCard match={qf3} side="right" />
                            <MatchCard match={qf4} side="right" />

                            {/* Connectors - Mirrored */}
                            <div className="absolute top-7 left-[-10px] w-2.5 h-full border-l border-blue-500/30 rounded-l-lg" style={{ height: 'calc(100% - 56px)' }}></div>
                            <div className="absolute top-[50%] left-[-20px] w-2.5 h-px bg-blue-500/30"></div>
                        </div>

                        {/* SF Column */}
                        <div className="flex flex-col gap-4 ml-4 relative mt-0.5">
                            <MatchCard match={sf2} side="right" />
                            {/* Connector to Final */}
                            <div className="absolute top-1/2 left-[-20px] w-5 h-px bg-blue-500/30"></div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}
