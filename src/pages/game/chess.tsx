import React, { useState, useEffect } from 'react';
import Head from 'next/head';
import { useRouter } from 'next/router';
import { useAccount } from 'wagmi';
import { ArrowLeft, Trophy } from 'lucide-react';
import { Toaster, toast } from 'react-hot-toast';
import { submitGameScore } from '@/lib/backendApi';
import { Chess, Move } from 'chess.js';
import { Chessboard } from 'react-chessboard';

const ChessGame = () => {
    const router = useRouter();
    const { address } = useAccount();

    const [game, setGame] = useState(new Chess());
    const [score, setScore] = useState(0);
    const [gameOver, setGameOver] = useState(false);
    const [resultMsg, setResultMsg] = useState('');
    const [playerColor, setPlayerColor] = useState<'white' | 'black'>('white');

    // Bot Logic (Random/Simple for now)
    function makeRandomMove() {
        const possibleMoves = game.moves();
        if (game.isGameOver() || game.isDraw() || possibleMoves.length === 0) return;

        const randomIndex = Math.floor(Math.random() * possibleMoves.length);

        // Slightly smarter: try to capture if possible
        let move = possibleMoves[randomIndex];
        const captures = game.moves({ verbose: true }).filter(m => m.flags.includes('c'));
        if (captures.length > 0) {
            move = captures[Math.floor(Math.random() * captures.length)].san;
        }

        try {
            game.move(move);
            setGame(new Chess(game.fen()));

            if (game.isGameOver()) {
                handleGameOver();
            }
        } catch (e) { console.error(e); }
    }

    function onDrop(sourceSquare: string, targetSquare: string) {
        if (gameOver) return false;

        try {
            const move = game.move({
                from: sourceSquare,
                to: targetSquare,
                promotion: 'q', // always promote to queen for simplicity
            });

            if (move === null) return false;

            setGame(new Chess(game.fen()));

            // Score for moving? Maybe just for winning.
            // setScore(s => s + 10); 

            if (game.isGameOver()) {
                handleGameOver();
            } else {
                setTimeout(makeRandomMove, 500);
            }
            return true;
        } catch (e) {
            return false;
        }
    }

    const handleGameOver = () => {
        setGameOver(true);
        if (game.isCheckmate()) {
            // Did we win or lose?
            // If it's white's turn (game.turn() === 'w') and checkmate, Black won.
            // Assuming player is White.
            if (game.turn() === 'b') {
                setResultMsg('VICTORY!');
                setScore(1000); // Big points
                finishGame(1000);
            } else {
                setResultMsg('DEFEAT');
                finishGame(100); // Pity points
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
                toast.success(`Score Submitted: ${finalScore}`);
            }
        } catch (e) {
            console.error(e);
        }
    };

    const SafeChessboard = Chessboard as any;

    return (
        <div className="min-h-screen bg-[#1e1e1e] flex flex-col items-center justify-center p-4 text-white">
            <Head><title>Chess Arena</title></Head>
            <Toaster />

            <div className="w-full max-w-md mb-6 flex justify-between items-center">
                <button onClick={() => router.back()} className="p-2 bg-white/10 rounded-full hover:bg-white/20">
                    <ArrowLeft />
                </button>
                <div className="text-xl font-bold">Chess Blitz</div>
                <div className="w-10"></div>
            </div>

            <div className="relative w-full max-w-md aspect-square bg-[#262421] p-1 rounded-sm shadow-2xl">
                <SafeChessboard position={game.fen()} onPieceDrop={onDrop} />

                {gameOver && (
                    <div className="absolute inset-0 bg-black/80 flex flex-col items-center justify-center z-10 font-bold backdrop-blur-sm">
                        <div className="text-4xl text-yellow-500 mb-2">{resultMsg}</div>
                        <div className="text-xl text-white mb-6">Score: {score}</div>
                        <button
                            onClick={() => router.push(router.query.battleId ? `/battle/${router.query.battleId}` : '/game')}
                            className="px-8 py-3 bg-white text-black rounded-lg hover:scale-105 transition-transform"
                        >
                            Continue
                        </button>
                    </div>
                )}
            </div>

            <div className="mt-8 text-gray-500 text-sm font-mono text-center">
                {game.isCheck() ? <div className="text-red-500 font-bold animate-pulse">CHECK!</div> : "Your Move"}
            </div>
        </div>
    );
};

export default ChessGame;
