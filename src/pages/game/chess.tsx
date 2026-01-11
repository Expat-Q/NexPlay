import React, { useState, useEffect, useRef } from 'react';
import Head from 'next/head';
import { useRouter } from 'next/router';
import { useAccount } from 'wagmi';
import { ArrowLeft, Trophy, Volume2, VolumeX } from 'lucide-react';
import { Toaster, toast } from 'react-hot-toast';
import { submitGameScore } from '@/lib/backendApi';
import { Chess, Move } from 'chess.js';
import { Chessboard } from 'react-chessboard';

// --- AI LOGIC (Minimax + AlphaBeta) ---
// Piece values
const PIECE_VALUES: { [key: string]: number } = {
    p: 10, n: 30, b: 30, r: 50, q: 90, k: 900
};

// Simplified board eval
const evaluateBoard = (game: Chess) => {
    let totalEvaluation = 0;
    const board = game.board();
    for (let i = 0; i < 8; i++) {
        for (let j = 0; j < 8; j++) {
            const piece = board[i][j];
            if (piece) {
                const value = PIECE_VALUES[piece.type];
                totalEvaluation += piece.color === 'w' ? value : -value;
            }
        }
    }
    return totalEvaluation;
};

// Minimax with Alpha Beta
const minimax = (game: Chess, depth: number, alpha: number, beta: number, isMaximizingPlayer: boolean): number => {
    if (depth === 0 || game.isGameOver()) {
        return -evaluateBoard(game); // Negative because we want Black to MAXIMIZE its advantage (which is negative in raw score usually, but let's flip it)
        // Actually: White = Positive, Black = Negative.
        // If isMaximizing (Black), we want most Negative score? 
        // Let's standard: result is usually from White perspective.
        // isMaximizingPlayer (Black Turn) -> wants to Minimize global score.
        // Let's simplify:
        // Function returns Value from Perspective of Side To Move?
    }

    if (isMaximizingPlayer) {
        // Black Turn (Maximizing for Black means Minimizing White Score... wait. Let's just maximize Black's Score)
        // Let's stick to standard: White +, Black -.
        // Maximizing Player (Black) wants to minimize the score.
        let bestEval = Infinity;
        const potentialMoves = game.moves();
        for (const move of potentialMoves) {
            game.move(move);
            const evalNum = minimax(game, depth - 1, alpha, beta, false);
            game.undo();
            bestEval = Math.min(bestEval, evalNum);
            beta = Math.min(beta, evalNum);
            if (beta <= alpha) break;
        }
        return bestEval;
    } else {
        // White Turn (Minimizing for Black? No, Maximizing for White)
        let bestEval = -Infinity;
        const potentialMoves = game.moves();
        for (const move of potentialMoves) {
            game.move(move);
            const evalNum = minimax(game, depth - 1, alpha, beta, true);
            game.undo();
            bestEval = Math.max(bestEval, evalNum);
            alpha = Math.max(alpha, evalNum);
            if (beta <= alpha) break;
        }
        return bestEval;
    }
};

const getBestMove = (game: Chess) => {
    // AI is playing Black.
    // It wants to Minimize the White Score.
    let bestEval = Infinity;
    let bestMove = null;
    const potentialMoves = game.moves();

    // Sort moves to improve pruning? (Captures first)
    potentialMoves.sort((a, b) => {
        if (a.includes('x') && !b.includes('x')) return -1;
        if (!a.includes('x') && b.includes('x')) return 1;
        return 0;
    });

    for (const move of potentialMoves) {
        game.move(move);
        // Look ahead 2 (so fast)
        const evalNum = minimax(game, 2, -Infinity, Infinity, false); // Next is White (maximizing)
        game.undo();

        if (evalNum < bestEval) {
            bestEval = evalNum;
            bestMove = move;
        }
    }
    return bestMove;
};

// --- SOUND UTILS ---
const playSound = (type: 'move' | 'capture' | 'check') => {
    const ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.connect(gain);
    gain.connect(ctx.destination);

    if (type === 'move') {
        osc.frequency.setValueAtTime(300, ctx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(100, ctx.currentTime + 0.1);
        gain.gain.setValueAtTime(0.1, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.1);
        osc.start();
        osc.stop(ctx.currentTime + 0.1);
    } else if (type === 'capture') {
        osc.frequency.setValueAtTime(600, ctx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(100, ctx.currentTime + 0.15);
        gain.gain.setValueAtTime(0.2, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.15);
        osc.start();
        osc.stop(ctx.currentTime + 0.15);
    } else if (type === 'check') {
        osc.frequency.setValueAtTime(800, ctx.currentTime);
        osc.frequency.linearRampToValueAtTime(800, ctx.currentTime + 0.2);
        gain.gain.setValueAtTime(0.2, ctx.currentTime);
        gain.gain.linearRampToValueAtTime(0, ctx.currentTime + 0.2);
        osc.start();
        osc.stop(ctx.currentTime + 0.2);
    }
}

const ChessGame = () => {
    const router = useRouter();
    const { address } = useAccount();

    const [game, setGame] = useState(new Chess());
    const [score, setScore] = useState(0);
    const [gameOver, setGameOver] = useState(false);
    const [resultMsg, setResultMsg] = useState('');
    const [soundEnabled, setSoundEnabled] = useState(true);

    const safePlaySound = (move: any) => {
        if (!soundEnabled) return;
        if (game.inCheck()) playSound('check');
        else if (move.flags.includes('c') || move.flags.includes('e')) playSound('capture');
        else playSound('move');
    }

    function onDrop(sourceSquare: string, targetSquare: string) {
        if (gameOver) return false;

        try {
            const move = game.move({
                from: sourceSquare,
                to: targetSquare,
                promotion: 'q',
            });

            if (move === null) return false;

            setGame(new Chess(game.fen()));
            safePlaySound(move);

            if (game.isGameOver()) {
                handleGameOver();
            } else {
                setTimeout(makeCPUMove, 500);
            }
            return true;
        } catch (e) {
            return false;
        }
    }

    function makeCPUMove() {
        if (game.isGameOver()) return;

        // Use AI
        const bestMove = getBestMove(game);
        if (bestMove) {
            const move = game.move(bestMove);
            setGame(new Chess(game.fen()));
            safePlaySound(move);

            if (game.isGameOver()) {
                handleGameOver();
            }
        }
    }

    const handleGameOver = () => {
        setGameOver(true);
        if (game.isCheckmate()) {
            if (game.turn() === 'b') { // White won
                setResultMsg('VICTORY!');
                setScore(1000);
                finishGame(1000);
                playSound('check');
            } else {
                setResultMsg('DEFEAT');
                finishGame(100);
            }
        } else if (game.isDraw()) {
            setResultMsg('DRAW');
            finishGame(300);
        } else {
            setResultMsg('GAME OVER');
            finishGame(100);
        }
    };

    const finishGame = async (finalScore: number) => {
        try {
            if (address && router.query.battleId) {
                await submitGameScore({
                    player_wallet: address,
                    score: finalScore,
                    sport: "chess",
                    game_type: "chess",
                    battleId: router.query.battleId as string
                });
                toast.success("Game Finished!");
            }
        } catch (e) { console.error(e); }
    };

    return (
        <div className="min-h-screen bg-[#1a1c2e] flex flex-col items-center justify-center p-4">
            <Head><title>Grandmaster Chess</title></Head>
            <Toaster />

            <div className="w-full max-w-md mb-6 flex justify-between items-center text-white">
                <button onClick={() => router.back()} className="p-2 bg-white/10 rounded-full hover:bg-white/20 transition-colors"><ArrowLeft /></button>
                <div className="font-black text-2xl tracking-widest text-transparent bg-clip-text bg-gradient-to-r from-white to-gray-400">CHESS ARENA</div>
                <button onClick={() => setSoundEnabled(!soundEnabled)} className="p-2 bg-white/10 rounded-full hover:bg-white/20 transition-colors">
                    {soundEnabled ? <Volume2 /> : <VolumeX />}
                </button>
            </div>

            <div className="w-full max-w-[400px] bg-white/5 p-4 rounded-xl shadow-2xl border border-white/10">
                <Chessboard
                    position={game.fen()}
                    onPieceDrop={onDrop}
                    boardOrientation="white"
                    customDarkSquareStyle={{ backgroundColor: '#779556' }}
                    customLightSquareStyle={{ backgroundColor: '#ebecd0' }}
                    animationDuration={200}
                />
            </div>

            {/* Turn Indicator */}
            <div className="mt-8 flex items-center gap-4">
                <div className={`px-6 py-2 rounded-full font-bold transition-all ${game.turn() === 'w' ? 'bg-white text-black scale-110 shadow-lg' : 'bg-gray-700 text-gray-500'}`}>
                    YOUR TURN
                </div>
                <div className={`px-6 py-2 rounded-full font-bold transition-all ${game.turn() === 'b' ? 'bg-black text-white scale-110 shadow-lg border border-gray-600' : 'bg-gray-700 text-gray-500'}`}>
                    CPU THINKING...
                </div>
            </div>

            {gameOver && (
                <div className="absolute inset-0 bg-black/80 z-50 flex items-center justify-center p-6 animate-fadeIn">
                    <div className="bg-[#1a1c2e] p-8 rounded-3xl text-center border border-white/10 shadow-2xl">
                        <Trophy className="w-20 h-20 text-yellow-500 mx-auto mb-6" />
                        <h2 className="text-3xl font-black text-white mb-2">{resultMsg}</h2>
                        <div className="text-4xl font-black text-transparent bg-clip-text bg-gradient-to-r from-yellow-400 to-orange-500 mb-8">
                            {score} pts
                        </div>
                        <button
                            onClick={() => router.query.battleId ? router.push(`/battle/${router.query.battleId}`) : router.reload()}
                            className="w-full py-4 bg-blue-600 text-white rounded-xl font-bold hover:bg-blue-500 transition-all"
                        >
                            Return to Menu
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
};

export default ChessGame;
