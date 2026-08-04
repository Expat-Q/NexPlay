
import React, { useState, useEffect, useCallback, useRef } from "react";
import { Chess, Move } from "chess.js";
import { Chessboard } from "react-chessboard";
import { RefreshCw, Volume2, VolumeX, BookOpen, Skull, Trophy, HelpCircle, ArrowLeft } from "lucide-react";
import { Toaster, toast } from "react-hot-toast";
import { playSound } from "@/utils/sound";
import { useResponsiveSize } from "@/hooks/useResponsiveSize";
import { ViewportManager } from "@/utils/ViewportManager";
import { TouchManager } from "@/utils/TouchManager";
import GameRulesModal from "@/components/game/GameRulesModal";
import { useRouter } from "next/router";
import { useAccount } from "wagmi";

interface ChessProps {
    onGameEnd: (winner: 'w' | 'b' | 'draw') => void;
    isBotMatch?: boolean;
    isOnline?: boolean;
    socket?: any;
    roomId?: string;
}

export default function ChessGame({ onGameEnd, isBotMatch = true, isOnline = false, socket, roomId }: ChessProps) {
    const router = useRouter();
    const { address } = useAccount();
    const responsive = useResponsiveSize();

    const [game, setGame] = useState(new Chess());
    const [fen, setFen] = useState(game.fen());
    const [soundEnabled, setSoundEnabled] = useState(true);
    const [gameOver, setGameOver] = useState(false);

    // Online State
    const [playerColor, setPlayerColor] = useState<'w' | 'b'>('w'); // 'w' by default, syncs with server

    const [timeLeft, setTimeLeft] = useState(300); // 5 minutes
    const [opponentReconnectTime, setOpponentReconnectTime] = useState<number | null>(null);

    // Move Logic State
    const [selectedSquare, setSelectedSquare] = useState<string | null>(null);
    const [optionSquares, setOptionSquares] = useState<Record<string, React.CSSProperties>>({});

    const [showRules, setShowRules] = useState(false);
    const [boardWidth, setBoardWidth] = useState(350);

    // Responsive setup
    const spacing = responsive.getResponsiveSpacing();

    useEffect(() => {
        ViewportManager.setViewportMeta(ViewportManager.getGameViewportConfig());
        return () => ViewportManager.cleanup();
    }, []);

    // Responsive sizing
    useEffect(() => {
        const updateBoardSize = () => {
            const reservedHeight = 250;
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
        return () => ViewportManager.removeOrientationChangeListener(orientationHandler);
    }, [responsive.width, responsive.height, spacing.medium]);


    // --- ONLINE SOCKET LOGIC ---
    useEffect(() => {
        if (!isOnline || !socket || !roomId) return;

        console.log(`[Chess] Joining Room: ${roomId}`);
        socket.emit('join_battle_room', { roomId, wallet: address });

        socket.on('game_state', (battle: any) => {
            // For Chess, Player 1 (Red equivalent) is White
            if (battle.turn === socket.id) {
                setPlayerColor('w');
            } else {
                setPlayerColor('b');
            }

            // Sync board if reconnecting
            if (battle.gameState?.fen) {
                const g = new Chess(battle.gameState.fen);
                setGame(g);
                setFen(g.fen());
            }

            // Sync reconnection state
            if (battle.p1.disconnected || battle.p2.disconnected) {
                const disconnectedPlayer = battle.p1.disconnected ? battle.p1 : battle.p2;
                if (disconnectedPlayer.socketId !== socket.id) {
                    setOpponentReconnectTime(disconnectedPlayer.reconnectTime);
                }
            }
        });

        socket.on('game_update', (data: any) => {
            if (data.type === 'move') {
                const { from, to } = data.move;
                // Execute without validation/emission
                makeMove(from, to, false);
            }
        });

        socket.on('opponent_awaiting_reconnect', (data: any) => {
            setOpponentReconnectTime(data.reconnectTime || 30);
            toast.loading("Opponent disconnected. Waiting for reconnection...", { id: 'reconnect' });
        });

        socket.on('opponent_reconnected', () => {
            setOpponentReconnectTime(null);
            toast.dismiss('reconnect');
            toast.success("Opponent reconnected!");
        });

        socket.on('game_end', (data: any) => {
            if (data.reason === 'forfeit' || data.reason === 'timeout') {
                setGameOver(true);
                setOpponentReconnectTime(null);
                toast.dismiss('reconnect');
            }
        });

        socket.on('timer_update', (data: any) => {
            const { timers } = data;
            if (timers && timers[socket.id] !== undefined) {
                setTimeLeft(timers[socket.id]);
            }

            // Sync reconnection countdown if active
            if (opponentReconnectTime !== null) {
                // We could rely on server timer_update to decrement it, 
                // but the server sends p1.reconnectTime in battle object.
                // For simplicity, let's just decrement locally or expect periodic updates.
                setOpponentReconnectTime(prev => (prev !== null && prev > 0) ? prev - 1 : prev);
            }
        });

        return () => {
            socket.off('game_state');
            socket.off('game_update');
            socket.off('opponent_awaiting_reconnect');
            socket.off('opponent_reconnected');
            socket.off('timer_update');
            socket.off('game_end');
        };
    }, [isOnline, socket, roomId]);

    // Sounds
    const playSoundFx = React.useCallback((type: 'move' | 'capture' | 'win' | 'lose') => {
        if (!soundEnabled) return;
        try {
            // Simplified sound logic for component
            playSound(type as any); // Using the global utils/sound if available, but chess used local mp3s. 
            // Let's fallback to reusing the utils/sound which handles 'move', 'capture', 'win'. 'lose' might map to default.
        } catch (e) { }
    }, [soundEnabled]);

    const safeGameMutate = React.useCallback((modify: (g: Chess) => void) => {
        setGame((g) => {
            const update = new Chess(g.fen());
            modify(update);
            return update;
        });
    }, []);

    // --- MOVE LOGIC ---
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
                        ? "radial-gradient(circle, rgba(255,0,0,.5) 25%, transparent 25%)"
                        : "radial-gradient(circle, rgba(0,255,0,.5) 25%, transparent 25%)",
                borderRadius: "50%",
            };
            return move;
        });
        newSquares[square] = { background: "rgba(255, 255, 0, 0.4)" };
        setOptionSquares(newSquares);
        return true;
    }

    function onSquareClick(square: string) {
        if (gameOver) return;

        // Online Check
        if (isOnline && game.turn() !== playerColor) return;
        if (!isOnline && game.turn() !== 'w' && isBotMatch) return; // Bot plays black usually, or whatever playerColor is set to locally

        // If touching same square, deselect
        if (selectedSquare === square) {
            setSelectedSquare(null);
            setOptionSquares({});
            return;
        }

        // Attempt to move
        if (selectedSquare) {
            const moveSuccess = makeMove(selectedSquare, square, true);
            if (moveSuccess) return;

            // If move failed, check if clicking another piece of OWN color
            const piece = game.get(square as any);
            // Logic: If online, can only click own color. If local, can click current turn color (usually).
            const canSelect = isOnline ? (piece && piece.color === playerColor) : (piece && piece.color === game.turn());

            if (canSelect) {
                setSelectedSquare(square);
                getMoveOptions(square);
                return;
            }

            setSelectedSquare(null);
            setOptionSquares({});
            return;
        }

        // Just selecting a piece
        const piece = game.get(square as any);
        const canSelect = isOnline ? (piece && piece.color === playerColor) : (piece && piece.color === game.turn());

        if (canSelect) {
            setSelectedSquare(square);
            getMoveOptions(square);
        }
    }

    function makeMove(sourceSquare: string, targetSquare: string, isLocal: boolean = true) {
        let move = null;
        safeGameMutate((g) => {
            try {
                move = g.move({
                    from: sourceSquare,
                    to: targetSquare,
                    promotion: "q",
                });
            } catch (e) { }
        });

        if (move) {
            setFen(game.fen());
            playSoundFx(move.flags.includes('c') ? 'capture' : 'move');
            setSelectedSquare(null);
            setOptionSquares({});

            if (isOnline && isLocal) {
                socket.emit('make_move', {
                    roomId,
                    move: { from: sourceSquare, to: targetSquare, fen: game.fen() }
                });
            }

            return true;
        }
        return false;
    }

    function onDrop(sourceSquare: string, targetSquare: string) {
        if (gameOver) return false;
        // Check turn
        if (isOnline && game.turn() !== playerColor) return false;
        if (!isOnline && game.turn() !== 'w' && isBotMatch) return false;

        return makeMove(sourceSquare, targetSquare, true);
    }

    // Bot Logic
    const makeCalculatedMove = React.useCallback(() => {
        const possibleMoves = game.moves({ verbose: true });
        if (game.isGameOver() || possibleMoves.length === 0) return;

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
            playSoundFx(move.flags.includes('c') ? 'capture' : 'move');
        });
    }, [game, playSoundFx, safeGameMutate]);

    useEffect(() => {
        if (!isBotMatch || isOnline || gameOver) return;
        if (game.turn() !== 'w') { // Assuming player is White locally
            const timer = setTimeout(() => {
                makeCalculatedMove();
            }, 750);
            return () => clearTimeout(timer);
        }
    }, [game, gameOver, isBotMatch, isOnline, makeCalculatedMove]);

    // Game End
    useEffect(() => {
        if (game.isGameOver()) {
            setGameOver(true);
            const winner = game.turn() === 'w' ? 'b' : 'w'; // Previous turn won
            if (game.isDraw()) {
                onGameEnd('draw');
                toast("Draw!", { icon: '🤝' });
            } else {
                onGameEnd(winner);
            }
        }
    }, [game]);

    // Timer (Visual only for local, synced for online)
    useEffect(() => {
        if (gameOver || isOnline) return;
        if (isBotMatch && game.turn() !== 'w') return;

        const timer = setInterval(() => {
            setTimeLeft((prev) => {
                if (prev <= 1) {
                    setGameOver(true);
                    playSoundFx('lose');
                    onGameEnd('b'); // Time out loss
                    return 0;
                }
                return prev - 1;
            });
        }, 1000);
        return () => clearInterval(timer);
    }, [gameOver, game, isOnline, isBotMatch]);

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

    // Styles
    const customDarkSquareStyle = React.useMemo(() => ({ backgroundColor: "#779954" }), []);
    const customLightSquareStyle = React.useMemo(() => ({ backgroundColor: "#e9edcc" }), []);

    return (
        <div className="flex flex-col items-center w-full max-w-lg mx-auto">
            {/* Header */}
            <div className="flex w-full items-center justify-between mb-4 px-2">
                <div className="flex items-center gap-3">
                    <button onClick={() => router.back()} className="w-10 h-10 rounded-full bg-white/5 active:bg-white/10 active:scale-95 text-white/50 hover:text-white flex items-center justify-center transition-all">
                        <ArrowLeft size={20} />
                    </button>
                    <button onClick={() => setSoundEnabled(!soundEnabled)} className="w-10 h-10 rounded-full bg-white/5 active:bg-white/10 active:scale-95 text-white/50 hover:text-white flex items-center justify-center transition-all">
                        {soundEnabled ? <Volume2 size={20} /> : <VolumeX size={20} className="text-red-400" />}
                    </button>
                    <div className={`flex flex-col items-center px-4 py-1 bg-black/30 border rounded-lg ${timeLeft < 30 ? 'border-red-500/50 bg-red-900/10' : 'border-white/5'}`}>
                        <span className="text-gray-400 uppercase text-[10px] font-bold">Time</span>
                        <span className={`font-mono font-black ${timeLeft < 30 ? 'text-red-500' : 'text-white'}`}>
                            {formatTime(timeLeft)}
                        </span>
                    </div>
                </div>
                <div className="flex items-center gap-3">
                    {!isOnline && (
                        <button onClick={resetGame} className="w-10 h-10 rounded-full bg-white/5 active:bg-white/10 active:scale-95 text-white/50 hover:text-white flex items-center justify-center transition-all">
                            <RefreshCw size={20} />
                        </button>
                    )}
                    <button onClick={() => setShowRules(true)} className="w-10 h-10 rounded-full bg-white/5 active:bg-white/10 active:scale-95 text-white/50 hover:text-white flex items-center justify-center transition-all">
                        <HelpCircle size={20} />
                    </button>
                </div>
            </div>

            {/* Opponent Info */}
            <div className="w-full flex items-center justify-end px-4 mb-2 gap-2">
                <div className="text-right">
                    <div className="text-white font-bold text-sm">Opponent</div>
                    <div className={`text-xs ${game.turn() === (playerColor === 'w' ? 'b' : 'w') ? 'text-yellow-400 animate-pulse' : 'text-gray-500'}`}>
                        {game.turn() === (playerColor === 'w' ? 'b' : 'w') ? 'Thinking...' : 'Waiting'}
                    </div>
                </div>
                <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-gray-700 to-gray-900 border border-white/10 flex items-center justify-center shadow-inner">
                    <span className="text-xl">🤖</span>
                </div>
            </div>

            {/* Board */}
            <div className="relative z-10 shadow-2xl rounded-sm overflow-hidden"
                style={{
                    borderWidth: `8px`, borderColor: '#303030', borderStyle: 'solid',
                    width: boardWidth, height: boardWidth
                }}>
                <Chessboard
                    id="BasicBoard"
                    position={fen}
                    onPieceDrop={onDrop}
                    onSquareClick={onSquareClick}
                    boardWidth={boardWidth}
                    customDarkSquareStyle={customDarkSquareStyle}
                    customLightSquareStyle={customLightSquareStyle}
                    customSquareStyles={optionSquares}
                    arePiecesDraggable={!gameOver && (isOnline ? game.turn() === playerColor : game.turn() === 'w')}
                    animationDuration={200}
                    boardOrientation={playerColor === 'w' ? 'white' : 'black'}
                />
            </div>

            {/* Player Info */}
            <div className="w-full flex items-center px-4 mt-2 gap-2">
                <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-blue-600 to-blue-800 border border-white/10 flex items-center justify-center shadow-lg">
                    <span className="text-white font-bold text-sm">You</span>
                </div>
                <div>
                    <div className="text-white font-bold text-sm">Player 1</div>
                    <div className={`text-xs ${game.turn() === playerColor ? 'text-green-400 font-bold' : 'text-gray-500'}`}>
                        {game.turn() === playerColor ? 'Your Turn' : '...'}
                    </div>
                </div>
            </div>

            {/* Reconnection Overlay */}
            {opponentReconnectTime !== null && !gameOver && (
                <div className="absolute inset-0 z-40 flex items-center justify-center bg-black/50 backdrop-blur-md">
                    <div className="bg-gray-900 border border-white/10 p-6 rounded-2xl flex flex-col items-center gap-4 text-center max-w-xs mx-4 shadow-2xl">
                        <div className="w-12 h-12 border-4 border-blue-500/30 border-t-blue-500 rounded-full animate-spin"></div>
                        <div>
                            <h3 className="text-xl font-bold text-white mb-1">Opponent Disconnected</h3>
                            <p className="text-gray-400 text-sm">
                                Waiting for reconnection...
                            </p>
                        </div>
                        <div className="px-4 py-2 bg-blue-500/10 rounded-full border border-blue-500/20">
                            <span className="text-blue-400 font-mono font-black text-xl">
                                {opponentReconnectTime}s
                            </span>
                        </div>
                    </div>
                </div>
            )}

            {/* Game Over Modal (Local) */}
            {gameOver && !isOnline && (
                <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 backdrop-blur-sm animate-fadeIn p-4">
                    <div className="bg-[#1e1e1e] border border-white/10 rounded-2xl p-8 max-w-sm w-full text-center relative overflow-hidden shadow-2xl">
                        <h2 className="text-3xl font-black italic uppercase text-white mb-2">
                            {game.isDraw() ? "Draw!" : (game.turn() !== 'w' ? "Victory" : "Defeat")}
                        </h2>
                        <button onClick={resetGame} className="w-full bg-blue-600 hover:bg-blue-500 text-white font-bold py-3 px-6 rounded-xl transition-all active:scale-95">
                            PLAY AGAIN
                        </button>
                    </div>
                </div>
            )}

            <GameRulesModal isOpen={showRules} onClose={() => setShowRules(false)} rules={[
                { icon: <BookOpen className="text-blue-400" />, title: "Objective", description: "Checkmate the opponent's King.", color: "blue" },
                { icon: <Skull className="text-red-400" />, title: "Capture", description: "Move onto an opponent's piece to capture it.", color: "red" },
                { icon: <Trophy className="text-yellow-400" />, title: "Winning", description: "Checkmate overrides everything.", color: "yellow" }
            ]} />
        </div>
    );
}
