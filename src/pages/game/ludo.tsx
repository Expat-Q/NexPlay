import React, { useState, useEffect } from 'react';
import Head from 'next/head';
import { useRouter } from 'next/router';
import { useAccount } from 'wagmi';
import { ArrowLeft, Dice5 } from 'lucide-react';
import { Toaster, toast } from 'react-hot-toast';
import { submitGameScore } from '@/lib/backendApi';

// Simplified Ludo for Mini-App (Race to Center)
// Just a visual approximation using a grid track
const LudoGame = () => {
    const router = useRouter();
    const { address } = useAccount();

    const [dice, setDice] = useState(1);
    const [rolling, setRolling] = useState(false);
    const [playerPos, setPlayerPos] = useState(0); // 0 to 50
    const [cpuPos, setCpuPos] = useState(0);
    const [turn, setTurn] = useState<'player' | 'cpu'>('player');
    const [winner, setWinner] = useState<'player' | 'cpu' | null>(null);

    const WIN_POS = 20; // Short track for rapid play

    const rollDice = () => {
        if (rolling || turn !== 'player' || winner) return;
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
            movePlayer(final);
        }, 1000);
    };

    const movePlayer = (steps: number) => {
        setPlayerPos(prev => {
            const next = prev + steps;
            if (next >= WIN_POS) {
                setWinner('player');
                submitScore(1000); // Winner score
                return WIN_POS;
            }
            return next;
        });

        if (!winner) {
            setTurn('cpu');
            setTimeout(cpuTurn, 1500);
        }
    };

    const cpuTurn = () => {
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

            setCpuPos(prev => {
                const next = prev + final;
                if (next >= WIN_POS) {
                    setWinner('cpu');
                    submitScore(100); // Loser score
                    return WIN_POS;
                }
                return next;
            });
            setTurn('player');
        }, 1000);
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

    // Render Board Track
    const renderTrack = (pos: number, color: string) => {
        return (
            <div className="flex gap-1 mb-4 flex-wrap justify-center">
                {Array.from({ length: WIN_POS + 1 }).map((_, i) => (
                    <div
                        key={i}
                        className={`w-8 h-8 rounded-full flex items-center justify-center border-2 
                        ${i === pos ? (color === 'blue' ? 'bg-blue-500 border-white' : 'bg-red-500 border-white') :
                                i === WIN_POS ? 'bg-yellow-400 border-yellow-600' : 'bg-white/10 border-white/20'}
                        transition-all duration-300`}
                    >
                        {i === pos && <div className="w-3 h-3 bg-white rounded-full animate-bounce"></div>}
                        {i === WIN_POS && i !== pos && "👑"}
                    </div>
                ))}
            </div>
        )
    }

    return (
        <div className="min-h-screen bg-gradient-to-br from-indigo-900 to-purple-900 flex flex-col items-center p-6 text-white text-center">
            <Head><title>Ludo Rush</title></Head>
            <Toaster />

            <div className="w-full flex justify-between items-center mb-10">
                <button onClick={() => router.back()}><ArrowLeft /></button>
                <div className="font-black text-2xl tracking-widest">LUDO RUSH</div>
                <div className="w-6"></div>
            </div>

            <div className="bg-white/5 p-6 rounded-3xl w-full max-w-md border border-white/10 shadow-2xl backdrop-blur-sm mb-8">
                <div className="text-left text-xs font-bold text-blue-300 mb-2 uppercase">You (Blue)</div>
                {renderTrack(playerPos, 'blue')}

                <div className="h-px bg-white/10 my-6"></div>

                <div className="text-left text-xs font-bold text-red-300 mb-2 uppercase">CPU (Red)</div>
                {renderTrack(cpuPos, 'red')}
            </div>

            {/* Dice Area */}
            <div className="mb-12">
                <div className={`w-24 h-24 bg-white text-black rounded-2xl flex items-center justify-center text-5xl font-black shadow-[0_0_30px_rgba(255,255,255,0.2)] transition-transform ${rolling ? 'animate-spin' : ''}`}>
                    {dice}
                </div>
            </div>

            {/* Controls */}
            {winner ? (
                <div>
                    <h2 className="text-4xl font-black mb-4">{winner === 'player' ? 'YOU WON! 🎉' : 'CPU WON 🤖'}</h2>
                    <button
                        onClick={() => router.push(router.query.battleId ? `/battle/${router.query.battleId}` : '/game')}
                        className="px-8 py-3 bg-white text-black font-bold rounded-xl"
                    >
                        Continue
                    </button>
                </div>
            ) : (
                <button
                    onClick={rollDice}
                    disabled={turn !== 'player' || rolling}
                    className={`w-full max-w-xs py-4 rounded-xl font-black text-xl flex items-center justify-center gap-3 transition-all ${turn === 'player' ? 'bg-blue-600 hover:bg-blue-500 shadow-lg shadow-blue-500/40 text-white' : 'bg-gray-700 text-gray-400 cursor-not-allowed'}`}
                >
                    <Dice5 /> {turn === 'player' ? 'ROLL DICE' : 'CPU TURN...'}
                </button>
            )}

        </div>
    );
};

export default LudoGame;
