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
            className="w-full bg-[#1e1e1e] flex flex-col overflow-hidden"
            style={{
                height: '100dvh',
                minHeight: '100vh',
                maxHeight: '100svh',
                paddingTop: 'env(safe-area-inset-top)',
                paddingBottom: 'env(safe-area-inset-bottom)'
            }}
        >
            <Head>
                <title>Chess Master</title>
                <meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover" />
            </Head>
            <Toaster />

            {/* Header - Fixed at top */}
            <div className="w-full px-4 py-2 flex justify-between items-center text-white shrink-0 z-[101] relative pointer-events-auto">
                <button
                    onClick={handleBack}
                    onTouchEnd={handleBack}
                    className="group min-w-[44px] min-h-[44px] p-3 bg-white/10 rounded-full hover:bg-white/20 active:scale-95 transition-transform flex items-center justify-center relative cursor-pointer"
                    style={{
                        WebkitTapHighlightColor: 'transparent',
                        touchAction: 'manipulation'
                    }}
                >
                    <ArrowLeft className="w-6 h-6 pointer-events-none group-active:scale-90 transition-transform" />
                </button>
                <div className="font-bold text-2xl tracking-wider uppercase drop-shadow-sm select-none">Chess</div>
                <div className="flex gap-2 items-center">
                    <div className={`px-3 py-1 bg-black/40 rounded-lg font-mono font-bold select-none ${timeLeft < 30 ? 'text-red-500 animate-pulse' : 'text-white'}`}>
                        {formatTime(timeLeft)}
                    </div>
                    <button
                        onClick={() => setSoundEnabled(!soundEnabled)}
                        className="min-w-[44px] min-h-[44px] p-3 bg-white/10 rounded-full hover:bg-white/20 active:scale-95 transition-transform flex items-center justify-center cursor-pointer"
                        style={{ WebkitTapHighlightColor: 'transparent' }}
                    >
                        {soundEnabled ? <Volume2 className="w-5 h-5" /> : <VolumeX className="text-red-400 w-5 h-5" />}
                    </button>
                    <button
                        onClick={resetGame}
                        className="min-w-[44px] min-h-[44px] p-3 bg-white/10 rounded-full hover:bg-white/20 active:scale-95 transition-transform flex items-center justify-center cursor-pointer"
                        style={{ WebkitTapHighlightColor: 'transparent' }}
                    >
                        <RefreshCw className="w-5 h-5" />
                    </button>
                </div>
            </div>

            {/* Board - Takes remaining space */}
            <div className="flex-1 w-full flex items-center justify-center px-4 min-h-0 relative z-10">
                <div ref={boardRef} className="w-full max-w-[500px] aspect-square shadow-2xl rounded-lg overflow-hidden border-4 border-[#4a4a4a] flex items-center justify-center bg-[#303030]">
                    {boardWidth > 0 && (
                        <Chessboard
                            position={fen}
                            onPieceDrop={onDrop}
                            boardWidth={boardWidth}
                            customDarkSquareStyle={{ backgroundColor: "#779954" }}
                            customLightSquareStyle={{ backgroundColor: "#e9edcc" }}
                            arePiecesDraggable={!gameOver}
                        />
                    )}
                </div>
            </div>

            {/* Status - Fixed at bottom */}
            <div className="w-full text-center py-3 pb-safe-bottom text-white/50 text-sm font-medium shrink-0 select-none">
                {game.turn() === playerColor ? "Your Turn" : "CPU Thinking..."}
                {game.inCheck() && <span className="text-red-500 ml-2 font-bold">CHECK!</span>}
            </div>

            {/* Game Over Modal */}
            {gameOver && (
                <div className="fixed inset-0 bg-black/80 flex items-center justify-center z-[200] animate-fadeIn p-4">
                    <div className="bg-[#1e1e1e] p-8 rounded-2xl text-center border border-white/10 shadow-2xl max-w-sm w-full">
                        <h2 className="text-3xl font-black text-white mb-4">Game Over</h2>
                        <div className="text-xl text-gray-300 mb-6 font-mono">
                            {game.isDraw() ? "Draw" : (game.turn() === 'w' ? "Black Wins" : "White Wins")}
                        </div>
                        <div className="flex gap-3 flex-col sm:flex-row">
                            <button
                                onClick={resetGame}
                                className="flex-1 py-3 bg-blue-600 hover:bg-blue-500 text-white rounded-xl font-bold uppercase tracking-wider transition-all min-h-[48px] active:scale-95"
                            >
                                Play Again
                            </button>
                            <button
                                onClick={handleBack}
                                onTouchEnd={handleBack}
                                className="flex-1 py-3 bg-white/10 hover:bg-white/20 text-white rounded-xl font-bold uppercase tracking-wider transition-all min-h-[48px] active:scale-95"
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
