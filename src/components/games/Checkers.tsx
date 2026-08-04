
import React, { useState, useEffect, useCallback } from 'react';
import { RefreshCw, Trophy, Volume2, VolumeX, ArrowLeft, BookOpen, Skull, Trophy as TrophyIcon } from 'lucide-react';
import { Toaster, toast } from 'react-hot-toast';
import { playSound } from '@/utils/sound';
import { useResponsiveSize } from '@/hooks/useResponsiveSize';
import { useBoardDimensions } from '@/hooks/useBoardDimensions';
import { ViewportManager } from '@/utils/ViewportManager';
import { TouchManager } from '@/utils/TouchManager';
import GameRulesModal from '@/components/game/GameRulesModal';
import Link from 'next/link';
import { useRouter } from 'next/router';
import { useAccount } from 'wagmi';

// --- TYPES ---
type PieceColor = 'red' | 'black';
type Piece = { color: PieceColor; isKing: boolean } | null;
type Board = Piece[][];
type Position = { r: number; c: number };
type Move = { from: Position; to: Position; jump?: Position };

const BOARD_SIZE = 8;

interface CheckersProps {
    onGameEnd: (winner: 'red' | 'black' | 'draw') => void;
    isBotMatch?: boolean;
    isOnline?: boolean;
    socket?: any;
    roomId?: string;
    myColor?: PieceColor;
}

export default function Checkers({
    onGameEnd,
    isBotMatch = true,
    isOnline = false,
    socket,
    roomId
}: CheckersProps) {
    const router = useRouter();
    const { address } = useAccount();
    const responsive = useResponsiveSize();

    const [board, setBoard] = useState<Board>([]);
    const [turn, setTurn] = useState<PieceColor>('red'); // Red = Player 1
    const [selectedPos, setSelectedPos] = useState<Position | null>(null);
    const [mustJumpPos, setMustJumpPos] = useState<Position | null>(null);
    const [gameOver, setGameOver] = useState(false);
    const [soundEnabled, setSoundEnabled] = useState(true);
    const [showRules, setShowRules] = useState(false);
    const [timeLeft, setTimeLeft] = useState(300);
    const [opponentReconnectTime, setOpponentReconnectTime] = useState<number | null>(null);

    // Online specific state
    const [myColor, setMyColor] = useState<PieceColor>('red');

    // Stats
    const [capturedRed, setCapturedRed] = useState(0);
    const [capturedBlack, setCapturedBlack] = useState(0);

    const { width: boardWidth, height: boardHeight, size: boardSize } = useBoardDimensions(200, 24);
    const cellSize = Math.floor(boardSize / BOARD_SIZE);

    useEffect(() => {
        ViewportManager.setViewportMeta(ViewportManager.getGameViewportConfig());
        return () => ViewportManager.cleanup();
    }, []);

    useEffect(() => {
        resetGame();
        if (!localStorage.getItem('has_seen_checkers_rules')) {
            setShowRules(true);
            localStorage.setItem('has_seen_checkers_rules', 'true');
        }
    }, []);

    // --- ONLINE SOCKET LOGIC ---
    useEffect(() => {
        if (!isOnline || !socket || !roomId) return;

        console.log(`[Checkers] Joining Room: ${roomId}`);
        socket.emit('join_battle_room', { roomId, wallet: address });

        socket.on('game_state', (battle: any) => {
            if (battle.turn === socket.id) {
                setMyColor(turn); // If it's my turn on init, I am 'turn' color (Red usually)
            } else {
                setMyColor(turn === 'red' ? 'black' : 'red');
            }

            // Sync full state if exists
            if (battle.gameState?.board) {
                setBoard(battle.gameState.board);
                setTurn(battle.gameState.turn);
            }
        });

        socket.on('game_update', (data: any) => {
            if (data.type === 'move') {
                const { from, to, jump } = data.move;
                // Execute move locally without validation (trust server/remote)
                executeMove({ from, to, jump }, false); // false = remote
            }
        });

        socket.on('opponent_disconnected', () => {
            toast.error("Opponent disconnected! You win!");
            onGameEnd(myColor);
        });

        socket.on('timer_update', (data: any) => {
            const { timers } = data;
            if (timers && timers[socket.id] !== undefined) {
                setTimeLeft(timers[socket.id]);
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

        return () => {
            socket.off('game_state');
            socket.off('game_update');
            socket.off('opponent_awaiting_reconnect');
            socket.off('opponent_reconnected');
            socket.off('timer_update');
            socket.off('game_end');
        };
    }, [isOnline, socket, roomId]);


    const resetGame = () => {
        const newBoard: Board = Array(BOARD_SIZE).fill(null).map(() => Array(BOARD_SIZE).fill(null));
        for (let r = 0; r < BOARD_SIZE; r++) {
            for (let c = 0; c < BOARD_SIZE; c++) {
                if ((r + c) % 2 === 1) {
                    if (r < 3) newBoard[r][c] = { color: 'black', isKing: false };
                    if (r > 4) newBoard[r][c] = { color: 'red', isKing: false };
                }
            }
        }
        setBoard(newBoard);
        setTurn('red');
        setGameOver(false);
        setSelectedPos(null);
        setMustJumpPos(null);
        setCapturedRed(0);
        setCapturedBlack(0);
    };

    const playFx = (type: 'move' | 'capture' | 'win') => {
        if (soundEnabled) playSound(type);
    };

    // --- MOVE LOGIC ---
    const getMoves = useCallback((b: Board, currentTurn: PieceColor): Map<string, Move[]> => {
        const moves = new Map<string, Move[]>();
        if (!b || b.length !== BOARD_SIZE || !b[0]) return moves;

        for (let r = 0; r < BOARD_SIZE; r++) {
            for (let c = 0; c < BOARD_SIZE; c++) {
                const piece = b[r][c];
                if (!piece || piece.color !== currentTurn) continue;

                const pieceMoves: Move[] = [];
                const dirs = [[-1, -1], [-1, 1], [1, -1], [1, 1]];

                for (const [dr, dc] of dirs) {
                    if (!piece.isKing) {
                        if (currentTurn === 'red' && dr > 0) continue;
                        if (currentTurn === 'black' && dr < 0) continue;
                    }

                    if (piece.isKing) {
                        let k = 1;
                        let hasCaptured = false;
                        while (true) {
                            const nr = r + dr * k, nc = c + dc * k;
                            if (!isValidPos(nr, nc)) break;
                            const target = b[nr][nc];

                            if (target === null) {
                                if (!hasCaptured) pieceMoves.push({ from: { r, c }, to: { r: nr, c: nc } });
                                else pieceMoves.push({ from: { r, c }, to: { r: nr, c: nc }, jump: { r: r + dr * (k - 1), c: c + dc * (k - 1) } });
                            } else {
                                if (target.color === currentTurn) break;
                                if (!hasCaptured) {
                                    hasCaptured = true;
                                    const landR = nr + dr, landC = nc + dc;
                                    if (isValidPos(landR, landC) && b[landR][landC] === null) {
                                        let m = 1;
                                        while (true) {
                                            const lr = nr + dr * m, lc = nc + dc * m;
                                            if (!isValidPos(lr, lc) || b[lr][lc] !== null) break;
                                            pieceMoves.push({ from: { r, c }, to: { r: lr, c: lc }, jump: { r: nr, c: nc } });
                                            m++;
                                        }
                                    }
                                    break;
                                } else break;
                            }
                            k++;
                        }
                    } else {
                        const nr = r + dr, nc = c + dc;
                        if (isValidPos(nr, nc) && b[nr][nc] === null) {
                            pieceMoves.push({ from: { r, c }, to: { r: nr, c: nc } });
                        }

                        const jr = r + dr * 2, jc = c + dc * 2;
                        if (isValidPos(jr, jc) && b[jr][jc] === null) {
                            const midPiece = b[r + dr][c + dc];
                            if (midPiece && midPiece.color !== currentTurn) {
                                pieceMoves.push({ from: { r, c }, to: { r: jr, c: jc }, jump: { r: r + dr, c: c + dc } });
                            }
                        }
                    }
                }
                if (pieceMoves.length > 0) moves.set(`${r},${c}`, pieceMoves);
            }
        }
        return moves;
    }, []);

    const isValidPos = (r: number, c: number) => r >= 0 && c >= 0 && r < BOARD_SIZE && c < BOARD_SIZE;

    const getValidMovesForSelected = useCallback(() => {
        if (!selectedPos) return [];
        const allMoves = getMoves(board, turn);
        return allMoves.get(`${selectedPos.r},${selectedPos.c}`) || [];
    }, [selectedPos, board, turn, getMoves]);

    const handleSquareClick = (r: number, c: number) => {
        if (gameOver) return;

        // Online Check
        if (isOnline && turn !== myColor) {
            return; // Not your turn
        }
        if (!isOnline && turn !== 'red' && isBotMatch) {
            return; // Bot turn
        }


        // Provide haptic feedback
        TouchManager.provideFeedback('tap');

        if (mustJumpPos && board[r][c]?.color === turn) {
            if (r !== mustJumpPos.r || c !== mustJumpPos.c) {
                toast.error("Must continue jumping!");
                TouchManager.provideFeedback('error');
                return;
            }
        }

        if (board[r][c]?.color === turn) {
            const allMoves = getMoves(board, turn);
            const moves = allMoves.get(`${r},${c}`);
            if (moves) setSelectedPos({ r, c });
            else setSelectedPos(null);
            return;
        }

        if (selectedPos) {
            const allMoves = getMoves(board, turn);
            const moves = allMoves.get(`${selectedPos.r},${selectedPos.c}`);
            const move = moves?.find(m => m.to.r === r && m.to.c === c);
            if (move) executeMove(move, true);
        }
    };

    const executeMove = (move: Move, isLocal: boolean) => {
        // Emit if online and local
        if (isOnline && isLocal) {
            socket.emit('make_move', { roomId, move });
        }

        const newBoard = board.map(row => row.map(p => p ? { ...p } : null));
        const piece = newBoard[move.from.r][move.from.c]!;

        newBoard[move.to.r][move.to.c] = piece;
        newBoard[move.from.r][move.from.c] = null;

        if (move.jump) {
            const victim = newBoard[move.jump.r][move.jump.c];
            newBoard[move.jump.r][move.jump.c] = null;
            playFx('capture');

            if (victim?.color === 'black') setCapturedBlack(p => p + 1);
            else setCapturedRed(p => p + 1);
        } else {
            playFx('move');
        }

        // King Promotion
        const isRedKing = piece.color === 'red' && move.to.r === 0;
        const isBlackKing = piece.color === 'black' && move.to.r === BOARD_SIZE - 1;

        if ((isRedKing || isBlackKing) && !piece.isKing) {
            piece.isKing = true;
            playFx('win');
        }

        setBoard(newBoard);
        setSelectedPos(null);

        // Multi-Jump Logic
        if (move.jump) {
            const tempMovesMap = getMoves(newBoard, piece.color);
            const movesFromLand = tempMovesMap.get(`${move.to.r},${move.to.c}`);
            const canJumpAgain = movesFromLand?.some(m => m.jump);

            if (canJumpAgain) {
                setMustJumpPos(move.to);
                setSelectedPos(move.to);
                if (isLocal) toast("Double Jump Available!", { icon: '🔥' });
                return; // Turn stays same
            }
        }

        setMustJumpPos(null);

        // Check Win
        const redCount = newBoard.flat().filter(p => p?.color === 'red').length;
        const blackCount = newBoard.flat().filter(p => p?.color === 'black').length;

        if (blackCount === 0) {
            setTimeout(() => endGame('red'), 300);
        } else if (redCount === 0) {
            setTimeout(() => endGame('black'), 300);
        } else {
            setTurn(prev => prev === 'red' ? 'black' : 'red');
        }
    };

    const endGame = (winner: PieceColor) => {
        setGameOver(true);
        onGameEnd(winner);
    };

    // Bot Logic
    useEffect(() => {
        if (gameOver || isOnline) return;
        if (!isBotMatch) return; // PvP local? 

        if (turn === 'black') {
            const timer = setTimeout(() => {
                const bestMove = getBestMove(board);
                if (bestMove) {
                    executeMove(bestMove, false);
                } else {
                    endGame('red');
                }
            }, 600);
            return () => clearTimeout(timer);
        }
    }, [turn, gameOver, board, isBotMatch, isOnline]);

    // ... AI Helper Functions ...
    // (Simplified for component - copying key parts)
    const applyMove = (b: Board, move: Move) => {
        const newB = b.map(row => row.map(p => p ? { ...p } : null));
        const piece = newB[move.from.r][move.from.c]!;
        newB[move.to.r][move.to.c] = piece;
        newB[move.from.r][move.from.c] = null;
        if (move.jump) newB[move.jump.r][move.jump.c] = null;
        if ((piece.color === 'red' && move.to.r === 0) || (piece.color === 'black' && move.to.r === BOARD_SIZE - 1)) {
            piece.isKing = true;
        }
        return newB;
    };

    const evaluateBoard = (b: Board) => {
        let score = 0;
        for (let r = 0; r < BOARD_SIZE; r++) {
            for (let c = 0; c < BOARD_SIZE; c++) {
                const p = b[r][c];
                if (!p) continue;
                let val = p.isKing ? 50 : 10;
                if (p.color === 'black') score += val;
                else score -= val;
            }
        }
        return score;
    };

    const minimax = (b: Board, depth: number, isMax: boolean, alpha: number, beta: number): number => {
        if (depth === 0) return evaluateBoard(b);
        const movesMap = getMoves(b, isMax ? 'black' : 'red');
        const moves: Move[] = [];
        movesMap.forEach(ms => moves.push(...ms));

        if (moves.length === 0) return isMax ? -1000 : 1000;

        if (isMax) {
            let maxEval = -Infinity;
            for (const m of moves) {
                const nextB = applyMove(b, m);
                const evalVal = minimax(nextB, depth - 1, false, alpha, beta);
                maxEval = Math.max(maxEval, evalVal);
                alpha = Math.max(alpha, evalVal);
                if (beta <= alpha) break;
            }
            return maxEval;
        } else {
            let minEval = Infinity;
            for (const m of moves) {
                const nextB = applyMove(b, m);
                const evalVal = minimax(nextB, depth - 1, true, alpha, beta);
                minEval = Math.min(minEval, evalVal);
                beta = Math.min(beta, evalVal);
                if (beta <= alpha) break;
            }
            return minEval;
        }
    };

    const getBestMove = (currentBoard: Board) => {
        const movesMap = getMoves(currentBoard, 'black');
        const moves: Move[] = [];
        movesMap.forEach(ms => moves.push(...ms));
        if (moves.length === 0) return null;

        let best = moves[0];
        let maxVal = -Infinity;

        for (const m of moves) {
            const nextB = applyMove(currentBoard, m);
            const jumpBonus = m.jump ? 5 : 0;
            const val = minimax(nextB, 2, false, -Infinity, Infinity) + jumpBonus;

            if (val > maxVal) {
                maxVal = val;
                best = m;
            }
        }
        return best;
    };


    // UI Helpers
    const pieceScale = responsive.isSmallMobile ? 0.75 : 0.8;
    const minPieceSize = Math.max(32, responsive.getTouchTargetInfo().minimumSize * 0.75);
    const pieceSize = Math.max(minPieceSize, cellSize * pieceScale);
    const pieceBorderWidth = responsive.getResponsiveBorderWidth(4);

    const renderPiece = (piece: Piece, r: number, c: number) => {
        if (!piece) return null;
        const isSelected = selectedPos?.r === r && selectedPos?.c === c;
        return (
            <div
                className={`
                    rounded-full shadow-lg transition-all duration-200
                    ${piece.color === 'red' ? 'bg-red-600' : 'bg-black'}
                    ${isSelected ? 'scale-110' : ''}
                `}
                style={{
                    width: `${pieceSize}px`,
                    height: `${pieceSize}px`,
                    borderWidth: `${pieceBorderWidth}px`,
                    borderColor: piece.color === 'red' ? '#991b1b' : '#374151',
                    borderStyle: 'solid',
                    position: 'relative'
                }}
            >
                {piece.isKing && (
                    <div className="flex items-center justify-center h-full text-yellow-500">
                        <Trophy size={Math.max(12, pieceSize * 0.4)} />
                    </div>
                )}
                <div
                    className="absolute rounded-full"
                    style={{
                        inset: `${Math.max(4, pieceBorderWidth * 1.5)}px`,
                        borderWidth: '2px',
                        borderColor: 'rgba(255, 255, 255, 0.1)',
                        borderStyle: 'solid'
                    }}
                ></div>
            </div>
        );
    };

    return (
        <div className="flex flex-col items-center w-full max-w-lg mx-auto">
            {/* Header */}
            <div className="w-full flex flex-col items-center mb-4">
                <div className="w-full flex justify-between items-center mb-2">
                    <div className="flex items-center gap-3">
                        <Link href={isOnline ? "/battle" : "/game"} className="w-8 h-8 bg-white/5 rounded-lg flex items-center justify-center text-white/50 hover:bg-white/10 transition-colors">
                            <ArrowLeft size={18} />
                        </Link>
                        <div className="font-bold tracking-[0.2em] text-white/30 text-sm md:text-base">CHECKERS</div>
                    </div>
                    <div className="flex gap-2 items-center">
                        <div className={`flex flex-col items-center px-3 py-1 bg-black/30 border rounded-lg ${timeLeft < 30 ? 'border-red-500/50 bg-red-900/10' : 'border-white/5'}`}>
                            <span className="text-gray-400 uppercase text-[8px] font-bold">Time</span>
                            <span className={`font-mono font-black text-xs ${timeLeft < 30 ? 'text-red-500' : 'text-white'}`}>
                                {Math.floor(timeLeft / 60)}:{(timeLeft % 60).toString().padStart(2, '0')}
                            </span>
                        </div>
                        <button onClick={() => setSoundEnabled(!soundEnabled)} className="w-10 h-10 bg-white/5 rounded-lg flex items-center justify-center text-white/50">
                            {soundEnabled ? <Volume2 size={20} /> : <VolumeX size={20} className="text-red-400" />}
                        </button>
                        {!isOnline && (
                            <button onClick={resetGame} className="w-10 h-10 bg-white/5 rounded-lg flex items-center justify-center text-white/50">
                                <RefreshCw size={20} />
                            </button>
                        )}
                        <button onClick={() => setShowRules(true)} className="w-10 h-10 bg-white/5 rounded-lg flex items-center justify-center text-white/50">
                            <BookOpen size={20} />
                        </button>
                    </div>
                </div>
                {/* Score */}
                <div className="flex gap-4">
                    <div className="flex items-center gap-2 bg-red-900/20 px-3 py-1 rounded-full border border-red-500/20">
                        <div className="w-3 h-3 rounded-full bg-red-500 shadow-[0_0_8px_rgba(239,68,68,0.6)]"></div>
                        <span className="text-white font-mono font-bold">{12 - capturedRed}</span>
                    </div>
                    <div className="flex items-center gap-2 bg-gray-800/40 px-3 py-1 rounded-full border border-gray-600/20">
                        <div className="w-3 h-3 rounded-full bg-black border border-gray-600"></div>
                        <span className="text-white font-mono font-bold">{12 - capturedBlack}</span>
                    </div>
                </div>
            </div>

            {/* Board */}
            <div
                className="relative bg-[#d2b48c] shadow-2xl mx-auto shrink-0 touch-action-none"
                style={{
                    width: cellSize * BOARD_SIZE,
                    height: cellSize * BOARD_SIZE,
                    border: '8px solid #5d4037',
                    borderRadius: '4px',
                    boxShadow: '0 20px 50px rgba(0,0,0,0.5)'
                }}
            >
                {Array.from({ length: BOARD_SIZE }).map((_, row) => (
                    <div key={row} className="flex">
                        {Array.from({ length: BOARD_SIZE }).map((_, col) => {
                            const isDark = (row + col) % 2 === 1;
                            const isSelected = selectedPos?.r === row && selectedPos?.c === col;
                            const isValidMove = getValidMovesForSelected().some(m => m.to.r === row && m.to.c === col);

                            return (
                                <div
                                    key={`${row}-${col}`}
                                    onClick={() => handleSquareClick(row, col)}
                                    className={`relative flex items-center justify-center
                                        ${isDark ? 'bg-[#8b4513]' : 'bg-[#eecfa1]'}
                                        ${isOnline && turn !== myColor ? 'cursor-not-allowed opacity-90' : 'cursor-pointer'}
                                    `}
                                    style={{ width: cellSize, height: cellSize }}
                                >
                                    {isSelected && <div className="absolute inset-0 bg-yellow-400/30 animate-pulse border-2 border-yellow-400" />}
                                    {isValidMove && <div className="absolute w-4 h-4 bg-green-500/50 rounded-full" />}
                                    {renderPiece(board[row]?.[col], row, col)}
                                </div>
                            );
                        })}
                    </div>
                ))}

                {/* Overlay for opponent turn */}
                {isOnline && turn !== myColor && !gameOver && (
                    <div className="absolute inset-0 z-10 bg-black/5 cursor-wait"></div>
                )}
            </div>

            {/* Footer */}
            <div className="w-full flex items-center justify-between mt-4 px-2">
                <div className="flex items-center gap-3">
                    <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-red-600 to-red-800 border border-white/10 flex items-center justify-center shadow-lg">
                        <span className="text-white font-bold">You</span>
                    </div>
                    <div>
                        <div className="text-white font-bold leading-tight">Player 1</div>
                        <div className={`text-xs font-bold uppercase tracking-wider ${turn === (isOnline ? myColor : 'red') ? 'text-green-400' : 'text-gray-500'}`}>
                            {turn === (isOnline ? myColor : 'red') ? "Your Turn" : "Waiting..."}
                        </div>
                    </div>
                </div>
                <div className={`px-4 py-2 rounded-lg font-bold uppercase tracking-wider text-sm border ${turn === (isOnline ? myColor : 'red') ? 'bg-green-500/10 border-green-500/30 text-green-400' : 'bg-white/5 border-white/10 text-gray-500'}`}>
                    {turn === (isOnline ? myColor : 'red') ? 'Go!' : 'Thinking'}
                </div>
            </div>

            {/* Game Over Modal (Local Only - Page handles online result) */}
            {gameOver && !isOnline && (
                <div className="fixed inset-0 bg-black/80 flex items-center justify-center z-50 animate-fadeIn" style={{ padding: '24px' }}>
                    <div className="bg-[#1e1e1e] text-center border border-white/10 shadow-2xl p-6 rounded-2xl w-full max-w-sm relative overflow-hidden">
                        <Trophy className="w-16 h-16 text-yellow-500 mx-auto mb-4 animate-bounce" />
                        <h2 className="text-3xl font-black text-white italic tracking-tighter mb-2">
                            {capturedBlack === 12 ? "VICTORY!" : "GAME OVER"}
                        </h2>
                        <button onClick={resetGame} className="w-full bg-white text-black font-black uppercase tracking-widest py-4 rounded-xl hover:scale-105 transition-all">
                            Play Again
                        </button>
                    </div>
                </div>
            )}

            {/* Reconnection Overlay */}
            {opponentReconnectTime !== null && !gameOver && (
                <div className="absolute inset-0 z-40 flex items-center justify-center bg-black/50 backdrop-blur-md">
                    <div className="bg-gray-900 border border-white/10 p-6 rounded-2xl flex flex-col items-center gap-4 text-center max-w-xs mx-4 shadow-2xl">
                        <div className="w-12 h-12 border-4 border-red-500/30 border-t-red-500 rounded-full animate-spin"></div>
                        <div>
                            <h3 className="text-xl font-bold text-white mb-1">Opponent Disconnected</h3>
                            <p className="text-gray-400 text-sm">
                                Waiting for reconnection...
                            </p>
                        </div>
                        <div className="px-4 py-2 bg-red-500/10 rounded-full border border-red-500/20">
                            <span className="text-red-500 font-mono font-black text-xl">
                                {opponentReconnectTime}s
                            </span>
                        </div>
                    </div>
                </div>
            )}
            <GameRulesModal isOpen={showRules} onClose={() => setShowRules(false)} rules={[]} />
        </div>
    );
}
