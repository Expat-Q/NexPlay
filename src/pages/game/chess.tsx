import React, { useState, useEffect } from "react";
import Head from "next/head";
import { useRouter } from "next/router";
import { Chess } from "chess.js";
import { Chessboard } from "react-chessboard";
import { ArrowLeft, RefreshCw, Volume2, VolumeX } from "lucide-react";
import { Toaster, toast } from "react-hot-toast";
import { useAccount } from "wagmi";
import { submitGameScore } from "@/lib/backendApi";

const ChessGame = () => {
    const router = useRouter();
    const { address } = useAccount();
    const [game, setGame] = useState(new Chess());
    const [fen, setFen] = useState(game.fen());
    const [moveFrom, setMoveFrom] = useState<string | null>(null);
    const [optionSquares, setOptionSquares] = useState({});
    const [rightClickedSquares, setRightClickedSquares] = useState({});
    const [soundEnabled, setSoundEnabled] = useState(true);
    const [gameOver, setGameOver] = useState(false);
    const [playerColor, setPlayerColor] = useState<'w' | 'b'>('w'); // Player is White
    const [difficulty, setDifficulty] = useState(1); // 0=Easy, 1=Medium, 2=Hard

    // Responsive Board
    const boardRef = React.useRef<HTMLDivElement>(null);
    const [boardWidth, setBoardWidth] = useState(350);

    useEffect(() => {
        if (!boardRef.current) return;
        const resizeObserver = new ResizeObserver(() => {
            if (boardRef.current) {
                setBoardWidth(boardRef.current.offsetWidth - 8); // Subtract border/padding if needed
            }
        });
        resizeObserver.observe(boardRef.current);
        return () => resizeObserver.disconnect();
    }, []);

    // Sounds
    const playSound = (type: 'move' | 'capture' | 'win' | 'lose') => {
        if (!soundEnabled) return;
        const audio = new Audio(`/sounds/${type}.mp3`); // Assuming sounds exist, otherwise silent fail
        audio.play().catch(() => { });
    };

    function safeGameMutate(modify: (g: Chess) => void) {
        setGame((g) => {
            const update = new Chess(g.fen());
            modify(update);
            return update;
        });
    }

    // --- BOT LOGIC ---
    const makeRandomMove = () => {
        const possibleMoves = game.moves();
        if (game.isGameOver() || game.isDraw() || possibleMoves.length === 0) return;
        const randomIndex = Math.floor(Math.random() * possibleMoves.length);
        safeGameMutate((g) => {
            g.move(possibleMoves[randomIndex]);
            setFen(g.fen());
            playSound('move');
        });
    };

    const makeCalculatedMove = () => {
        // Simplified "AI" - Capture if possible, else random
        // Real Minimax is complex for client-side JS without WebWorker, keeping it light for now unless requested.
        const possibleMoves = game.moves({ verbose: true });
        if (game.isGameOver() || possibleMoves.length === 0) return;

        // prioritize captures
        const captures = possibleMoves.filter(m => m.flags.includes('c') || m.flags.includes('e'));
        let move;
        if (captures.length > 0) {
            move = captures[Math.floor(Math.random() * captures.length)];
        } else {
            move = possibleMoves[Math.floor(Math.random() * possibleMoves.length)];
        }

        safeGameMutate((g) => {
            g.move(move.san);
            setFen(g.fen());
            playSound(move.flags.includes('c') ? 'capture' : 'move');
        });
    };

    useEffect(() => {
        if (game.turn() !== playerColor && !gameOver) {
            // Bot Turn
            const timer = setTimeout(() => {
                makeCalculatedMove();
            }, 500);
            return () => clearTimeout(timer);
        }
    }, [game.fen()]);

    useEffect(() => {
        if (game.isGameOver()) {
            setGameOver(true);
            const winner = game.turn() === 'w' ? 'Black' : 'White'; // If turn is White and game over, Black won (or draw)

            if (game.isDraw()) {
                toast("Draw!", { icon: '🤝' });
            } else if ((winner === 'White' && playerColor === 'w') || (winner === 'Black' && playerColor === 'b')) {
                playFx('win');
                toast.success("Checkmate! You Win!");
                submitScore(1000);
            } else {
                playFx('lose');
                toast.error("Checkmate! You Lost!");
                submitScore(100); // Participation
            }
        }
    }, [game.fen()]);

    const submitScore = async (score: number) => {
        if (address && router.query.battleId) {
            await submitGameScore({
                player_wallet: address,
                score: score,
                sport: "chess",
                game_type: "chess",
                battleId: router.query.battleId as string
            });
        }
    };

    function playFx(type) {
        if (soundEnabled) {
            // Placeholder for actual sound logic
        }
    }

    // --- PLAYER MOVES ---

    function onDrop(sourceSquare, targetSquare) {
        if (gameOver) return false;
        let move = null;
        safeGameMutate((g) => {
            try {
                move = g.move({
                    from: sourceSquare,
                    to: targetSquare,
                    promotion: "q",
                });
                setFen(g.fen());
                if (move) playSound(move.flags.includes('c') ? 'capture' : 'move');
            } catch (error) {
                // Invalid move
            }
        });
        return move !== null;
    }

    const [timeLeft, setTimeLeft] = useState(300); // 5 minutes

    useEffect(() => {
        if (gameOver || game.turn() !== playerColor) return;
        const timer = setInterval(() => {
            setTimeLeft((prev) => {
                if (prev <= 1) {
                    setGameOver(true);
                    playFx('lose');
                    toast.error("Time's Up! You Lost!");
                    submitScore(100);
                    return 0;
                }
                return prev - 1;
            });
        }, 1000);
        return () => clearInterval(timer);
    }, [gameOver, game.turn()]);

    const formatTime = (seconds: number) => {
        const m = Math.floor(seconds / 60);
        const s = seconds % 60;
        return `${m}:${s.toString().padStart(2, '0')}`;
    };

    const resetGame = () => {
        const g = new Chess();
        setGame(g);
        setFen(g.fen());
        setGameOver(false);
        setTimeLeft(300);
    };

    const handleBack = (e: React.MouseEvent | React.TouchEvent) => {
        e.preventDefault();
        e.stopPropagation();

        // Add haptic feedback for iOS
        if (navigator.vibrate) {
            navigator.vibrate(10);
        }

        const targetRoute = router.query.battleId
            ? `/battle/${router.query.battleId}`
            : '/game';

        router.push(targetRoute);
    };

    return (
        <div
            className="w-full bg-[#1e1e1e] flex flex-col overflow-hidden select-none"
            style={{
                height: '100dvh',
                minHeight: '100vh',
                paddingTop: 'env(safe-area-inset-top)',
                paddingBottom: 'env(safe-area-inset-bottom)'
            }}
        >
            <Head>
                <title>Chess Master</title>
                <meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover" />
            </Head>
            <Toaster />

            {/* --- TOP SECTION: Opponent & Header --- */}
            <div className="w-full bg-[#181818] border-b border-white/5 pb-4 pt-2 shadow-xl shrink-0 z-20">
                {/* Header Row */}
                <div className="flex justify-between items-center px-4 mb-4">
                    <button
                        onClick={handleBack}
                        onTouchEnd={handleBack}
                        className="p-2 bg-white/5 rounded-lg active:bg-white/10 active:scale-95 transition-all text-white/50 hover:text-white"
                        style={{ touchAction: 'manipulation' }}
                    >
                        <ArrowLeft className="w-6 h-6" />
                    </button>
                    <div className="font-bold text-lg tracking-[0.2em] text-white/30">CHESS</div>
                    <div className="flex gap-2">
                        <button onClick={() => setSoundEnabled(!soundEnabled)} className="p-2 bg-white/5 rounded-lg active:bg-white/10 active:scale-95 transition-all text-white/50 hover:text-white">
                            {soundEnabled ? <Volume2 className="w-5 h-5" /> : <VolumeX className="w-5 h-5 text-red-400" />}
                        </button>
                        <button onClick={resetGame} className="p-2 bg-white/5 rounded-lg active:bg-white/10 active:scale-95 transition-all text-white/50 hover:text-white">
                            <RefreshCw className="w-5 h-5" />
                        </button>
                    </div>
                </div>

                {/* Opponent Card */}
                <div className="flex items-center justify-between px-6">
                    <div className="flex items-center gap-3">
                        <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-gray-700 to-gray-900 border border-white/10 flex items-center justify-center shadow-inner">
                            <span className="text-2xl">🤖</span>
                        </div>
                        <div>
                            <div className="text-white font-bold text-sm">Deep Blue</div>
                            <div className={`text-xs font-mono font-medium ${game.turn() === 'b' ? 'text-yellow-400 animate-pulse' : 'text-gray-500'}`}>
                                {game.turn() === 'b' ? 'Thinking...' : 'Waiting'}
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            {/* --- MIDDLE SECTION: The Board --- */}
            <div className="flex-1 w-full bg-[#1e1e1e] flex items-center justify-center relative overflow-hidden px-2 py-4">
                {/* Board Container - Maximize Size */}
                <div ref={boardRef} className="w-full max-w-[500px] aspect-square shadow-2xl rounded-sm overflow-hidden border-[8px] border-[#303030] relative z-10">
                    {boardWidth > 0 && (
                        <Chessboard
                            position={fen}
                            onPieceDrop={onDrop}
                            boardWidth={boardWidth}
                            customDarkSquareStyle={{ backgroundColor: "#779954" }}
                            customLightSquareStyle={{ backgroundColor: "#e9edcc" }}
                            arePiecesDraggable={!gameOver}
                            animationDuration={200}
                        />
                    )}
                </div>

                {/* Subtle Background Elements to fill void */}
                <div className="absolute inset-0 opacity-5 pointer-events-none">
                    <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[120%] h-[120%] bg-[radial-gradient(circle,theme(colors.white)_1px,transparent_1px)] bg-[size:24px_24px]"></div>
                </div>
            </div>

            {/* --- BOTTOM SECTION: Player --- */}
            <div className="w-full bg-[#181818] border-t border-white/5 pt-4 pb-safe-bottom shadow-[0_-10px_40px_rgba(0,0,0,0.5)] z-20 shrink-0">
                <div className="px-6 pb-6">
                    <div className="flex items-center justify-between">
                        <div className="flex items-center gap-3">
                            <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-blue-600 to-blue-800 border border-white/10 flex items-center justify-center shadow-lg transform -translate-y-1">
                                <span className="text-xl font-bold text-white">You</span>
                            </div>
                            <div>
                                <div className="text-white font-bold text-lg leading-tight">Player 1</div>
                                <div className={`text-xs font-bold uppercase tracking-wider ${game.turn() === 'w' ? 'text-green-400' : 'text-gray-500'}`}>
                                    {game.turn() === 'w' ? 'Your Turn' : 'Waiting...'}
                                </div>
                            </div>
                        </div>

                        {/* Timer */}
                        <div className={`flex flex-col items-end px-4 py-2 rounded-lg bg-black/30 border border-white/5 ${timeLeft < 30 ? 'border-red-500/50 bg-red-900/10' : ''}`}>
                            <span className="text-[10px] text-gray-400 uppercase tracking-widest font-bold">Time</span>
                            <span className={`font-mono text-2xl font-black ${timeLeft < 30 ? 'text-red-500' : 'text-white'}`}>
                                {formatTime(timeLeft)}
                            </span>
                        </div>
                    </div>
                </div>
            </div>

            {/* Game Over Modal */}
            {gameOver && (
                <div className="fixed inset-0 bg-black/90 flex items-center justify-center z-[200] animate-fadeIn p-4 backdrop-blur-sm">
                    <div className="bg-[#1e1e1e] p-8 rounded-3xl text-center border border-white/10 shadow-2xl max-w-xs w-full relative overflow-hidden">
                        <div className="absolute top-0 left-0 w-full h-2 bg-gradient-to-r from-blue-500 via-purple-500 to-pink-500"></div>

                        <h2 className="text-4xl font-black text-white mb-2 uppercase italic tracking-tighter">
                            {game.isDraw() ? "Draw" : (game.turn() === 'w' ? "Defeat" : "Victory")}
                        </h2>

                        <div className="text-sm text-gray-400 mb-8 font-mono border-y border-white/5 py-3">
                            {game.isDraw() ? "Stalemate / Draw" : (game.turn() === 'w' ? "Black wins by Checkmate" : "White wins by Checkmate")}
                        </div>

                        <div className="flex flex-col gap-3">
                            <button
                                onClick={resetGame}
                                className="w-full py-4 bg-white text-black rounded-xl font-black uppercase tracking-widest hover:scale-[1.02] active:scale-95 transition-all shadow-xl"
                            >
                                Play Again
                            </button>
                            <button
                                onClick={handleBack}
                                onTouchEnd={handleBack}
                                className="w-full py-4 bg-white/5 hover:bg-white/10 text-white rounded-xl font-bold uppercase tracking-widest border border-white/10 active:scale-95 transition-all"
                            >
                                Exit
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default ChessGame;
