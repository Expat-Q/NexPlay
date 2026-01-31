import React, { useState, useEffect } from "react";
import Head from "next/head";
import { useRouter } from "next/router";
import { Chess, Move } from "chess.js";
import { Chessboard } from "react-chessboard";
import { RefreshCw, Volume2, VolumeX, BookOpen, Skull, Trophy, HelpCircle, ArrowLeft } from "lucide-react";
import { Toaster, toast } from "react-hot-toast";
import { useAccount } from "wagmi";
import { submitGameScore } from "@/lib/backendApi";
import { useResponsiveSize } from "@/hooks/useResponsiveSize";
import { ViewportManager } from "@/utils/ViewportManager";
import { TouchManager } from "@/utils/TouchManager";
import { GamePageLayout } from "@/components/GamePageLayout";
import GameRulesModal from "@/components/game/GameRulesModal";

const ChessGame = () => {
    const router = useRouter();
    const { address } = useAccount();
    const responsive = useResponsiveSize();

    const [game, setGame] = useState(new Chess());
    const [fen, setFen] = useState(game.fen());
    const [soundEnabled, setSoundEnabled] = useState(true);
    const [gameOver, setGameOver] = useState(false);
    const [playerColor, setPlayerColor] = useState<'w' | 'b'>('w');
    const [timeLeft, setTimeLeft] = useState(300); // 5 minutes

    // Move Logic State
    const [selectedSquare, setSelectedSquare] = useState<string | null>(null);
    const [optionSquares, setOptionSquares] = useState<Record<string, React.CSSProperties>>({});
    const [moveFrom, setMoveFrom] = useState<string | null>(null);
    const [moveTo, setMoveTo] = useState<string | null>(null);

    const [showRules, setShowRules] = useState(false);

    // Responsive sizing
    const boardRef = React.useRef<HTMLDivElement>(null);
    const [boardWidth, setBoardWidth] = useState(350);

    // Get responsive utilities
    const spacing = responsive.getResponsiveSpacing();
    const fontSizes = responsive.getResponsiveFontSizes();
    const touchTarget = responsive.getTouchTargetInfo();
    const borderRadius = responsive.getResponsiveBorderRadius(12);
    const buttonSize = Math.max(touchTarget.minimumSize, responsive.isSmallMobile ? 40 : 44);

    // Initialize viewport and touch management
    useEffect(() => {
        ViewportManager.setViewportMeta(ViewportManager.getGameViewportConfig());
        return () => {
            ViewportManager.cleanup();
        };
    }, []);

    // Responsive board sizing
    useEffect(() => {
        const updateBoardSize = () => {
            // Calculate reserved space for header and footer in GamePageLayout
            // We need a bit more buffer for the Chess board to ensure it fits comfortably
            const reservedHeight = 250; // Approximated header + footer + padding
            const availableHeight = responsive.height - reservedHeight;
            const availableWidth = responsive.width - (spacing.medium * 2);

            const size = Math.min(availableWidth, availableHeight, 600);

            setBoardWidth(prev => {
                const newWidth = Math.floor(size);
                return Math.abs(prev - newWidth) > 5 ? newWidth : prev;
            });
        };

        updateBoardSize();
        const orientationHandler = () => setTimeout(updateBoardSize, 150);
        ViewportManager.addOrientationChangeListener(orientationHandler);

        return () => {
            ViewportManager.removeOrientationChangeListener(orientationHandler);
        };
    }, [responsive.width, responsive.height, spacing.medium]);

    // Setup touch targets
    useEffect(() => {
        const buttons = document.querySelectorAll('[data-chess-button]');
        TouchManager.setupTouchTargets(Array.from(buttons) as HTMLElement[]);

        // Auto-show rules
        if (!localStorage.getItem('has_seen_chess_rules')) {
            setShowRules(true);
            localStorage.setItem('has_seen_chess_rules', 'true');
        }

        return () => {
            TouchManager.clearTouchTargets();
        };
    }, []);

    // Sounds
    const playSound = React.useCallback((type: 'move' | 'capture' | 'win' | 'lose') => {
        if (!soundEnabled) return;
        try {
            const audio = new Audio(`/sounds/${type}.mp3`);
            audio.play().catch(() => { });
        } catch (e) { }
    }, [soundEnabled]);

    const safeGameMutate = React.useCallback((modify: (g: Chess) => void) => {
        setGame((g) => {
            const update = new Chess(g.fen());
            modify(update);
            return update;
        });
    }, []);

    // --- MOVE LOGIC + HIGHLIGHTING ---

    function getMoveOptions(square: string) {
        const moves = game.moves({
            square: square as any,
            verbose: true,
        });
        if (moves.length === 0) {
            setOptionSquares({});
            return false;
        }

        const newSquares: Record<string, React.CSSProperties> = {};
        moves.map((move) => {
            newSquares[move.to] = {
                background:
                    game.get(move.to as any) && game.get(move.to as any)?.color !== game.get(square as any)?.color
                        ? "radial-gradient(circle, rgba(255,0,0,.5) 25%, transparent 25%)" // Capture risk
                        : "radial-gradient(circle, rgba(0,255,0,.5) 25%, transparent 25%)", // Normal move
                borderRadius: "50%",
            };
            return move;
        });
        newSquares[square] = {
            background: "rgba(255, 255, 0, 0.4)", // Highlight selected piece
        };
        setOptionSquares(newSquares);
        return true;
    }

    function onSquareClick(square: string) {
        if (gameOver || game.turn() !== playerColor) return;

        // If touching same square, deselect
        if (selectedSquare === square) {
            setSelectedSquare(null);
            setOptionSquares({});
            return;
        }

        // Attempt to move
        if (selectedSquare) {
            const move = makeMove(selectedSquare, square);
            if (move) return; // Move successful

            // If move failed, check if clicking another piece of own color
            const piece = game.get(square as any);
            if (piece && piece.color === playerColor) {
                setSelectedSquare(square);
                getMoveOptions(square);
                return;
            }

            // Deselect if clicking empty square or invalid move
            setSelectedSquare(null);
            setOptionSquares({});
            return;
        }

        // Just selecting a piece
        const piece = game.get(square as any);
        if (piece && piece.color === playerColor) {
            setSelectedSquare(square);
            getMoveOptions(square);
        }
    }

    function makeMove(sourceSquare: string, targetSquare: string) {
        let move = null;
        safeGameMutate((g) => {
            try {
                move = g.move({
                    from: sourceSquare,
                    to: targetSquare,
                    promotion: "q", // always promote to queen for simplicity
                });
            } catch (e) { }
        });

        if (move) {
            setFen(game.fen());
            playSound(move.flags.includes('c') ? 'capture' : 'move');
            setSelectedSquare(null);
            setOptionSquares({});
            return true;
        }
        return false;
    }

    function onDrop(sourceSquare: string, targetSquare: string) {
        if (gameOver) return false;
        return makeMove(sourceSquare, targetSquare);
    }

    // --- BOT LOGIC (Random / Simple) ---
    const makeCalculatedMove = React.useCallback(() => {
        const possibleMoves = game.moves({ verbose: true });
        if (game.isGameOver() || possibleMoves.length === 0) return;

        // Prioritize capturing hanging pieces or trade
        const captures = possibleMoves.filter(m => m.flags.includes('c') || m.flags.includes('e'));
        let move;
        if (captures.length > 0) {
            move = captures[Math.floor(Math.random() * captures.length)]; // Random capture
        } else {
            move = possibleMoves[Math.floor(Math.random() * possibleMoves.length)];
        }

        safeGameMutate((g) => {
            g.move(move.san);
            setFen(g.fen());
            playSound(move.flags.includes('c') ? 'capture' : 'move');
        });
    }, [game, playSound, safeGameMutate]);

    useEffect(() => {
        if (game.turn() !== playerColor && !gameOver) {
            const timer = setTimeout(() => {
                makeCalculatedMove();
            }, 750); // Slight delay for realism
            return () => clearTimeout(timer);
        }
    }, [game, gameOver, playerColor, makeCalculatedMove]);

    // --- GAME END LOGIC ---
    const submitScore = React.useCallback(async (score: number) => {
        if (address && router.query.battleId) {
            await submitGameScore({
                player_wallet: address,
                score: score,
                sport: "chess",
                game_type: "chess",
                battleId: router.query.battleId as string
            });
        }
    }, [address, router.query.battleId]);

    useEffect(() => {
        if (game.isGameOver()) {
            setGameOver(true);
            const winner = game.turn() === 'w' ? 'Black' : 'White';
            if (game.isDraw()) {
                toast("Draw!", { icon: '🤝' });
            } else if ((winner === 'White' && playerColor === 'w') || (winner === 'Black' && playerColor === 'b')) {
                playSound('win');
                submitScore(1000);
            } else {
                playSound('lose');
                submitScore(100);
            }
        }
    }, [game, playerColor, playSound, submitScore]);

    // Timer
    useEffect(() => {
        if (gameOver || game.turn() !== playerColor) return;
        const timer = setInterval(() => {
            setTimeLeft((prev) => {
                if (prev <= 1) {
                    setGameOver(true);
                    playSound('lose');
                    submitScore(100);
                    return 0;
                }
                return prev - 1;
            });
        }, 1000);
        return () => clearInterval(timer);
    }, [gameOver, game, playerColor, playSound, submitScore]);

    const formatTime = (seconds: number) => {
        const m = Math.floor(seconds / 60);
        const s = seconds % 60;
        return `${m}:${s.toString().padStart(2, '0')}`;
    };

    const resetGame = React.useCallback(() => {
        const g = new Chess();
        setGame(g);
        setFen(g.fen());
        setGameOver(false);
        setTimeLeft(300);
        setSelectedSquare(null);
        setOptionSquares({});
    }, []);

    // Memoize standard board styles
    const customDarkSquareStyle = React.useMemo(() => ({ backgroundColor: "#779954" }), []);
    const customLightSquareStyle = React.useMemo(() => ({ backgroundColor: "#e9edcc" }), []);

    const GameHeader = (
        <div className="flex w-full items-center justify-between">
            <div className="flex items-center gap-3">
                <button
                    onClick={() => router.back()}
                    className="w-10 h-10 rounded-full bg-white/5 active:bg-white/10 active:scale-95 text-white/50 hover:text-white flex items-center justify-center transition-all"
                >
                    <ArrowLeft size={20} />
                </button>
                <button
                    data-chess-button
                    onClick={() => setSoundEnabled(!soundEnabled)}
                    className="w-10 h-10 rounded-full bg-white/5 active:bg-white/10 active:scale-95 text-white/50 hover:text-white flex items-center justify-center transition-all"
                >
                    {soundEnabled ? <Volume2 size={20} /> : <VolumeX size={20} className="text-red-400" />}
                </button>
                <div
                    className={`flex flex-col items-center px-4 py-1 bg-black/30 border rounded-lg ${timeLeft < 30 ? 'border-red-500/50 bg-red-900/10' : 'border-white/5'}`}
                >
                    <span className="text-gray-400 uppercase text-[10px] font-bold">Time</span>
                    <span className={`font-mono font-black ${timeLeft < 30 ? 'text-red-500' : 'text-white'}`}>
                        {formatTime(timeLeft)}
                    </span>
                </div>
            </div>

            <div className="flex items-center gap-3">
                <button
                    data-chess-button
                    onClick={resetGame}
                    className="w-10 h-10 rounded-full bg-white/5 active:bg-white/10 active:scale-95 text-white/50 hover:text-white flex items-center justify-center transition-all"
                >
                    <RefreshCw size={20} />
                </button>
                <button
                    onClick={() => setShowRules(true)}
                    className="w-10 h-10 rounded-full bg-white/5 active:bg-white/10 active:scale-95 text-white/50 hover:text-white flex items-center justify-center transition-all"
                >
                    <HelpCircle size={20} />
                </button>
            </div>
        </div>
    );

    return (
        <GamePageLayout
            title="Chess"
            header={GameHeader}
            className="bg-[#0a0b1e]"
        >
            <Head>
                <title>Chess Master</title>
            </Head>

            {/* Main Board Area */}
            <div className="flex-1 w-full flex flex-col items-center justify-center relative select-none">

                {/* Opponent Info (Top) */}
                <div className="w-full max-w-[500px] flex items-center justify-end px-4 mb-2" style={{ gap: spacing.small }}>
                    <div className="text-right">
                        <div className="text-white font-bold text-sm">Deep Blue</div>
                        <div className={`text-xs ${game.turn() === 'b' ? 'text-yellow-400 animate-pulse' : 'text-gray-500'}`}>
                            {game.turn() === 'b' ? 'Thinking...' : 'Waiting'}
                        </div>
                    </div>
                    <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-gray-700 to-gray-900 border border-white/10 flex items-center justify-center shadow-inner">
                        <span className="text-xl">🤖</span>
                    </div>
                </div>

                {/* The Board */}
                <div
                    className="relative z-10 shadow-2xl rounded-sm overflow-hidden"
                    style={{
                        borderWidth: `${responsive.getResponsiveBorderWidth(8)}px`,
                        borderColor: '#303030',
                        borderStyle: 'solid',
                        width: boardWidth,
                        height: boardWidth
                    }}
                >
                    <Chessboard
                        id="BasicBoard"
                        position={fen}
                        onPieceDrop={onDrop}
                        onSquareClick={onSquareClick}
                        boardWidth={boardWidth}
                        customDarkSquareStyle={customDarkSquareStyle}
                        customLightSquareStyle={customLightSquareStyle}
                        customSquareStyles={optionSquares}
                        arePiecesDraggable={!gameOver}
                        animationDuration={200}
                    />
                </div>

                {/* Player Info (Bottom) */}
                <div className="w-full max-w-[500px] flex items-center px-4 mt-2" style={{ gap: spacing.small }}>
                    <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-blue-600 to-blue-800 border border-white/10 flex items-center justify-center shadow-lg">
                        <span className="text-white font-bold text-sm">You</span>
                    </div>
                    <div>
                        <div className="text-white font-bold text-sm">Player 1</div>
                        <div className={`text-xs ${game.turn() === 'w' ? 'text-green-400 font-bold' : 'text-gray-500'}`}>
                            {game.turn() === 'w' ? 'Your Turn' : '...'}
                        </div>
                    </div>
                </div>
            </div>

            {/* Game Over Overlay in Layout scope if we wanted, but logic is simpler here */}
            {gameOver && (
                <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 backdrop-blur-sm animate-fadeIn p-4">
                    <div className="bg-[#1e1e1e] border border-white/10 rounded-2xl p-8 max-w-sm w-full text-center relative overflow-hidden shadow-2xl">
                        <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-blue-500 to-purple-500"></div>

                        <h2 className="text-3xl font-black italic uppercase text-white mb-2">
                            {game.isDraw() ? "Draw!" : (game.turn() === 'w' ? "Defeat" : "Victory")}
                        </h2>
                        <p className="text-gray-400 mb-8">
                            {game.isDraw() ? "Technically, nobody won." : (game.turn() === 'w' ? "Better luck next time." : "Excellent strategy commander.")}
                        </p>

                        <button
                            onClick={resetGame}
                            className="w-full bg-blue-600 hover:bg-blue-500 text-white font-bold py-3 px-6 rounded-xl transition-all active:scale-95"
                        >
                            PLAY AGAIN
                        </button>
                    </div>
                </div>
            )}

            <GameRulesModal
                isOpen={showRules}
                onClose={() => setShowRules(false)}
                rules={[
                    {
                        icon: <BookOpen className="text-blue-400" />,
                        title: "Objective",
                        description: "Checkmate the opponent's King. Control the center.",
                        color: "blue"
                    },
                    {
                        icon: <Skull className="text-red-400" />,
                        title: "Capture",
                        description: "Move onto an opponent's piece to capture it. They are removed from the board.",
                        color: "red"
                    },
                    {
                        icon: <Trophy className="text-yellow-400" />,
                        title: "Winning",
                        description: "Put the King in 'Check' where he cannot escape. That is Checkmate.",
                        color: "yellow"
                    }
                ]}
            />
        </GamePageLayout>
    );
};

export default ChessGame;