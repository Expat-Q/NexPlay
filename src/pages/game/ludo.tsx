import React, { useState, useEffect } from 'react';
import Head from 'next/head';
import { useRouter } from 'next/router';
import { useAccount } from 'wagmi';
import { ArrowLeft, Dice5, Trophy, User, Cpu } from 'lucide-react';
import { Toaster, toast } from 'react-hot-toast';
import { submitGameScore } from '@/lib/backendApi';

// Ludo Board Logic
// 15x15 Grid.
// Red: Bottom Left (Start), Path goes up, then right... ?
// Actually classic Ludo:
// Red (Top Left), Green (Top Right), Yellow (Bottom Right), Blue (Bottom Left).
// Let's stick to reference image:
// Top Left: Red
// Top Right: Green
// Bottom Right: Yellow
// Bottom Left: Blue
// Path: Clockwise.

const LudoGame = () => {
    const router = useRouter();
    const { address } = useAccount();

    const [dice, setDice] = useState(1);
    const [rolling, setRolling] = useState(false);

    // Game State
    // 0 = Base
    // 1-52 = Main Track
    // 53-57 = Home Run
    // 58 = Goal
    const [bluePos, setBluePos] = useState(0);
    const [yellowPos, setYellowPos] = useState(0);
    const [turn, setTurn] = useState<'blue' | 'yellow'>('blue'); // Player is Blue, CPU is Yellow
    const [winner, setWinner] = useState<'blue' | 'yellow' | null>(null);

    // Track Coordinates Mapping (simplified for visual representation)
    // We will render the grid and place tokens absolutely based on cell index.

    const rollDice = () => {
        if (rolling || winner || turn === 'yellow') return;
        performRoll('blue');
    };

    const performRoll = (roller: 'blue' | 'yellow') => {
        setRolling(true);
        let val = 1;
        const interval = setInterval(() => {
            val = Math.floor(Math.random() * 6) + 1;
            setDice(val);
        }, 100);

        setTimeout(() => {
            clearInterval(interval);
            setRolling(false);
            const final = Math.floor(Math.random() * 6) + 1;
            setDice(final);
            handleMove(roller, final);
        }, 1000);
    };

    const handleMove = (player: 'blue' | 'yellow', steps: number) => {
        if (player === 'blue') {
            // Simplified logic: Just advance on a shared track for now, 
            // but visually verify we can render the board first.
            // Let's assume a simplified linear path mapped to the visual loop.
            // 0 (Base) -> 1 (Start) ... -> 57 (Goal)

            setBluePos(prev => {
                // Must roll 6 to start
                if (prev === 0) {
                    return steps === 6 ? 1 : 0;
                }
                const next = prev + steps;
                if (next >= 57) {
                    setWinner('blue');
                    submitScore(1000);
                    return 57;
                }
                return next;
            });

            if (!winner) {
                setTurn('yellow');
                setTimeout(() => performRoll('yellow'), 1500);
            }
        } else {
            setYellowPos(prev => {
                if (prev === 0) {
                    return steps === 6 ? 1 : 0;
                }
                const next = prev + steps;
                if (next >= 57) {
                    setWinner('yellow');
                    submitScore(100);
                    return 57;
                }
                return next;
            });
            setTurn('blue');
        }
    };

    const submitScore = async (finalScore: number) => {
        if (address && router.query.battleId) {
            await submitGameScore({
                player_wallet: address,
                score: finalScore,
                sport: "ludo",
                game_type: "ludo",
                battleId: router.query.battleId as string
            });
            toast.success("Game Finished!");
        }
    };

    // --- RENDER HELPERS ---
    // We create a 15x15 grid.
    // 0-5: Red Base Area
    // 9-14: Green Base Area
    // ...

    const renderCell = (r: number, c: number) => {
        // Red Base (Top Left 6x6)
        if (r < 6 && c < 6) return <div key={`${r}-${c}`} className="bg-red-500 border border-black/20 relative">{r === 2 && c === 2 && <div className="absolute inset-2 bg-white rounded-full flex items-center justify-center font-bold text-red-500">R</div>}</div>;
        // Green Base (Top Right 6x6)
        if (r < 6 && c > 8) return <div key={`${r}-${c}`} className="bg-green-500 border border-black/20 relative">{r === 2 && c === 12 && <div className="absolute inset-2 bg-white rounded-full flex items-center justify-center font-bold text-green-500">G</div>}</div>;
        // Blue Base (Bottom Left 6x6)
        if (r > 8 && c < 6) return <div key={`${r}-${c}`} className="bg-blue-500 border border-black/20 relative">{r === 12 && c === 2 && <div className="absolute inset-2 bg-white rounded-full flex items-center justify-center font-bold text-blue-500">B</div>}</div>;
        // Yellow Base (Bottom Right 6x6)
        if (r > 8 && c > 8) return <div key={`${r}-${c}`} className="bg-yellow-400 border border-black/20 relative">{r === 12 && c === 12 && <div className="absolute inset-2 bg-white rounded-full flex items-center justify-center font-bold text-yellow-600">Y</div>}</div>;

        // Center Home (Triangle)
        if (r >= 6 && r <= 8 && c >= 6 && c <= 8) {
            return <div key={`${r}-${c}`} className="bg-gray-200 border border-black/10"></div>; // Simplify center for now
        }

        // Paths
        let bgColor = "bg-white";
        // Specific colored runs
        if (r === 7 && c > 0 && c < 6) bgColor = "bg-red-500"; // Red Home Run (Horizontal)? No standard is vertical?
        // Let's stick to standard Reference image logic:
        // Red Home Run: Row 7, Cols 1-5? No.
        // Let's just create generic white cells with borders for now and overlay tokens.

        return (
            <div key={`${r}-${c}`} className={`${bgColor} border border-black/20 relative flex items-center justify-center`}>
                {/* Dots/Stars */}
            </div>
        );
    };

    return (
        <div className="min-h-screen bg-[#1a1c2e] flex flex-col items-center justify-center p-4">
            <Head><title>Ludo Royale</title></Head>
            <Toaster />

            {/* Header */}
            <div className="w-full max-w-lg mb-8 flex items-center justify-between text-white">
                <button onClick={() => router.back()} className="p-2 bg-white/10 rounded-full hover:bg-white/20 transition-colors">
                    <ArrowLeft />
                </button>
                <h1 className="text-2xl font-black tracking-wider uppercase bg-clip-text text-transparent bg-gradient-to-r from-blue-400 to-purple-400">Ludo Royale</h1>
                <div className="w-10"></div>
            </div>

            {/* Turn Indicator */}
            <div className="flex items-center gap-8 mb-8">
                <div className={`flex flex-col items-center gap-2 p-4 rounded-2xl transition-all ${turn === 'blue' ? 'bg-blue-600 shadow-[0_0_30px_rgba(37,99,235,0.4)] scale-110' : 'bg-white/5 opacity-50'}`}>
                    <div className="w-12 h-12 bg-white rounded-full flex items-center justify-center font-black text-blue-600 text-xl">
                        <User />
                    </div>
                    <span className="text-white font-bold text-xs">YOU (BLUE)</span>
                </div>

                <div className="text-2xl font-black text-white/20">VS</div>

                <div className={`flex flex-col items-center gap-2 p-4 rounded-2xl transition-all ${turn === 'yellow' ? 'bg-yellow-500 shadow-[0_0_30px_rgba(234,179,8,0.4)] scale-110' : 'bg-white/5 opacity-50'}`}>
                    <div className="w-12 h-12 bg-white rounded-full flex items-center justify-center font-black text-yellow-600 text-xl">
                        <Cpu />
                    </div>
                    <span className="text-white font-bold text-xs">CPU (YELLOW)</span>
                </div>
            </div>

            {/* THE BOARD */}
            <div className="relative w-full max-w-[400px] aspect-square bg-white border-[8px] border-[#333] rounded-lg shadow-2xl overflow-hidden mb-8">
                {/* 15x15 Grid */}
                <div className="w-full h-full grid grid-cols-[repeat(15,1fr)] grid-rows-[repeat(15,1fr)]">
                    {Array.from({ length: 15 }).map((_, r) =>
                        Array.from({ length: 15 }).map((_, c) => renderCell(r, c))
                    )}
                </div>

                {/* Tokens Overlay */}
                {/* Ideally we map exact coordinates, for now placing them in bases */}
                <div className={`absolute transition-all duration-500 w-[6%] h-[6%] rounded-full shadow-lg border-2 border-white z-10
                    ${bluePos === 0 ? 'bottom-[15%] left-[15%] bg-blue-600' : 'bottom-[42%] left-[6%] bg-blue-600'} 
                 `}></div>

                <div className={`absolute transition-all duration-500 w-[6%] h-[6%] rounded-full shadow-lg border-2 border-white z-10
                    ${yellowPos === 0 ? 'bottom-[15%] right-[15%] bg-yellow-500' : 'bottom-[42%] right-[6%] bg-yellow-500'} 
                 `}></div>

                {/* Center Winner */}
                {winner && (
                    <div className="absolute inset-0 bg-black/80 flex items-center justify-center flex-col z-50 animate-fadeIn">
                        <Trophy size={64} className="text-yellow-400 mb-4 animate-bounce" />
                        <h2 className="text-3xl font-black text-white mb-2">{winner === 'blue' ? 'VICTORY!' : 'DEFEAT'}</h2>
                        <button onClick={() => router.query.battleId ? router.push(`/battle/${router.query.battleId}`) : router.reload()} className="px-8 py-3 bg-blue-600 text-white rounded-xl font-bold hover:bg-blue-500">
                            Continue
                        </button>
                    </div>
                )}
            </div>

            {/* Controls */}
            <div className="flex flex-col items-center">
                <button
                    onClick={rollDice}
                    disabled={rolling || turn !== 'blue' || !!winner}
                    className={`w-64 h-16 rounded-2xl font-black text-xl flex items-center justify-center gap-3 transition-all
                        ${turn === 'blue' && !rolling ? 'bg-gradient-to-r from-blue-500 to-indigo-600 text-white shadow-xl hover:scale-105 active:scale-95 cursor-pointer' : 'bg-gray-700 text-gray-500 cursor-not-allowed'}
                    `}
                >
                    {rolling ? (
                        <div className="animate-spin text-3xl">🎲</div>
                    ) : (
                        <>
                            <Dice5 />
                            {dice > 0 ? `ROLLED ${dice}` : 'ROLL DICE'}
                        </>
                    )}
                </button>
                <div className="mt-4 text-gray-500 text-xs font-medium">
                    {bluePos === 0 ? 'Roll 6 to start' : 'Race to the center!'}
                </div>
            </div>

        </div>
    );
};

export default LudoGame;
