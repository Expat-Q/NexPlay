import React, { useState, useEffect, useCallback } from 'react';
import Head from 'next/head';
import { useRouter } from 'next/router';
import { useAccount } from 'wagmi';
import { RefreshCw, Trophy, Volume2, VolumeX, ArrowLeft } from 'lucide-react';
import { Toaster, toast } from 'react-hot-toast';
import { submitGameScore } from '@/lib/backendApi';
import { playSound } from '@/utils/sound';
import { useResponsiveSize } from '@/hooks/useResponsiveSize';
import { useBoardDimensions } from '@/hooks/useBoardDimensions';
import { GamePageLayout } from '@/components/GamePageLayout';
import { ViewportManager } from '@/utils/ViewportManager';
import { TouchManager } from '@/utils/TouchManager';
import GameRulesModal from '@/components/game/GameRulesModal';
import { BookOpen, Skull, Trophy as TrophyIcon } from 'lucide-react';

// --- TYPES ---
type PieceColor = 'red' | 'black';
type Piece = { color: PieceColor; isKing: boolean } | null;
type Board = Piece[][];
type Position = { r: number; c: number };
type Move = { from: Position; to: Position; jump?: Position };

const BOARD_SIZE = 8;

const CheckersGame = () => {
    const router = useRouter();
    const { address } = useAccount();
    const responsive = useResponsiveSize();

    const [board, setBoard] = useState<Board>([]);
    const [turn, setTurn] = useState<PieceColor>('red'); // Red = Player
    const [selectedPos, setSelectedPos] = useState<Position | null>(null);
    const [mustJumpPos, setMustJumpPos] = useState<Position | null>(null); // For multi-jumps
    const [gameOver, setGameOver] = useState(false);
    const [soundEnabled, setSoundEnabled] = useState(true);
    const [showRules, setShowRules] = useState(false);

    // Stats
    const [capturedRed, setCapturedRed] = useState(0); // Red pieces lost (Black kills)
    const [capturedBlack, setCapturedBlack] = useState(0); // Black pieces lost (Red kills)

    // Responsive grid dimensions
    // Reserve ~200px for Header (60px) + Footer (100px) + Padding
    const { width: boardWidth, height: boardHeight, size: boardSize } = useBoardDimensions(200, 24);

    // Derived Scale & Cell Size
    const cellSize = Math.floor(boardSize / BOARD_SIZE);

    // Initialize viewport
    useEffect(() => {
        ViewportManager.setViewportMeta(ViewportManager.getGameViewportConfig());
        return () => ViewportManager.cleanup();
    }, []);

    // Setup touch targets for interactive elements
    useEffect(() => {
        const buttons = document.querySelectorAll('[data-checkers-button]');
        const squares = document.querySelectorAll('[data-checkers-square]');

        TouchManager.setupTouchTargets([
            ...Array.from(buttons) as HTMLElement[],
            ...Array.from(squares) as HTMLElement[]
        ]);

        return () => {
            TouchManager.clearTouchTargets();
        };
    }, [board]);

    // Init Board
    useEffect(() => {
        resetGame();
        if (!localStorage.getItem('has_seen_checkers_rules')) {
            setShowRules(true);
            localStorage.setItem('has_seen_checkers_rules', 'true');
        }
    }, []);

    const resetGame = () => {
        const newBoard: Board = Array(BOARD_SIZE).fill(null).map(() => Array(BOARD_SIZE).fill(null));
        for (let r = 0; r < BOARD_SIZE; r++) {
            for (let c = 0; c < BOARD_SIZE; c++) {
                if ((r + c) % 2 === 1) {
                    if (r < 3) newBoard[r][c] = { color: 'black', isKing: false }; // CPU
                    if (r > 4) newBoard[r][c] = { color: 'red', isKing: false }; // Player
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

    // --- GAME LOGIC ---

    // Get valid moves (Omni-directional + Flying Kings)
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
                    // Regular Piece Direction Check (Forward Only)
                    if (!piece.isKing) {
                        if (currentTurn === 'red' && dr > 0) continue; // Red moves UP (-1)
                        if (currentTurn === 'black' && dr < 0) continue; // Black moves DOWN (+1)
                    }

                    if (piece.isKing) {
                        // Flying King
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
                        // Omni-Directional Regular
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
    }, [BOARD_SIZE]);

    const isValidPos = (r: number, c: number) => r >= 0 && c >= 0 && r < BOARD_SIZE && c < BOARD_SIZE;

    const getValidMovesForSelected = useCallback(() => {
        if (!selectedPos) return [];
        const allMoves = getMoves(board, 'red');
        return allMoves.get(`${selectedPos.r},${selectedPos.c}`) || [];
    }, [selectedPos, board, getMoves]);

    const handleSquareClick = (r: number, c: number) => {
        if (gameOver || turn !== 'red') return;

        // Provide haptic feedback
        TouchManager.provideFeedback('tap');

        // If in multi-jump sequence, enforce using the specific piece ONLY when trying to select a piece
        if (mustJumpPos && board[r][c]?.color === 'red') {
            if (r !== mustJumpPos.r || c !== mustJumpPos.c) {
                toast.error("Must continue jumping with active piece!");
                TouchManager.provideFeedback('error');
                return;
            }
        }

        if (board[r][c]?.color === 'red') {
            const allMoves = getMoves(board, 'red');
            const moves = allMoves.get(`${r},${c}`);
            if (moves) setSelectedPos({ r, c });
            else setSelectedPos(null);
            return;
        }

        if (selectedPos) {
            const allMoves = getMoves(board, 'red');
            const moves = allMoves.get(`${selectedPos.r},${selectedPos.c}`);
            const move = moves?.find(m => m.to.r === r && m.to.c === c);
            if (move) executeMove(move);
        }
    };

    const executeMove = (move: Move) => {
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

        // King Promotion Check (Explicit)
        const isRedKing = piece.color === 'red' && move.to.r === 0;
        const isBlackKing = piece.color === 'black' && move.to.r === BOARD_SIZE - 1;

        if ((isRedKing || isBlackKing) && !piece.isKing) {
            piece.isKing = true;
            playFx('win'); // Sound cue for promotion
            console.log(`Promoted ${piece.color} to King at ${move.to.r},${move.to.c}`);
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
                toast("Double Jump Available!", { icon: '🔥' });
                return; // Do NOT switch turn
            }
        }

        setMustJumpPos(null);

        // Check Win Condition (Capture All)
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

    const endGame = async (winner: PieceColor) => {
        if (gameOver) return;
        setGameOver(true);
        if (address && router.query.battleId) {
            let score = 0;
            if (winner === 'red') {
                score = 1000 + capturedBlack * 100;
                playFx('win');
                toast.success("You Win!");
            } else {
                score = capturedBlack * 100;
                toast.error("You Lost! (Score Submitted)");
            }

            if (score > 0) {
                await submitGameScore({
                    player_wallet: address,
                    score: score,
                    sport: "checkers",
                    game_type: "checkers",
                    battleId: router.query.battleId as string
                });
            }
        } else {
            if (winner === 'red') {
                playFx('win');
                toast.success("You Win!");
            } else {
                toast.error("You Lost!");
            }
        }
    };

    // Turn & Win Logic (No Moves)
    useEffect(() => {
        if (gameOver) return;
        if (!board || board.length === 0 || !board[0]) return;

        const movesMap = getMoves(board, turn);
        const hasMoves = movesMap.size > 0;

        if (!hasMoves) {
            const winner = turn === 'red' ? 'black' : 'red';
            console.log(`No moves for ${turn}, ${winner} wins.`);
            endGame(winner);
            return;
        }

        if (turn === 'black') {
            const timer = setTimeout(() => {
                const bestMove = getBestMove(board);
                if (bestMove) {
                    executeMove(bestMove);
                } else {
                    endGame('red');
                }
            }, 600);
            return () => clearTimeout(timer);
        }
    }, [turn, gameOver, board, getMoves]);

    // AI HELPER FUNCTIONS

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
                if (c > 1 && c < 6 && r > 1 && r < 6) val += 1;
                if (p.color === 'black' && r === 0) val += 2;
                if (p.color === 'red' && r === 7) val += 2;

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

        for (let i = moves.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [moves[i], moves[j]] = [moves[j], moves[i]];
        }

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

    // Calculate piece size with proper touch targets
    const pieceScale = responsive.isSmallMobile ? 0.75 : 0.8;
    const minPieceSize = Math.max(32, responsive.getTouchTargetInfo().minimumSize * 0.75); // At least 32px or 75% of touch target
    const pieceSize = Math.max(minPieceSize, cellSize * pieceScale);
    const pieceBorderWidth = responsive.getResponsiveBorderWidth(4);

    // Button sizing
    const buttonSize = Math.max(responsive.getTouchTargetInfo().minimumSize, responsive.isSmallMobile ? 40 : 44);

    // --- COMPONENTS ---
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

    const GameHeader = (
        <div className="w-full flex flex-col items-center">
            <div className="w-full flex justify-between items-center mb-2">
                <div className="flex items-center gap-3">
                    <button
                        onClick={() => router.back()}
                        className="w-8 h-8 bg-white/5 rounded-lg flex items-center justify-center text-white/50 active:scale-95 transition-all"
                    >
                        <ArrowLeft size={18} />
                    </button>
                    <div className="font-bold tracking-[0.2em] text-white/30 text-sm md:text-base">CHECKERS</div>
                </div>
                <div className="flex gap-2">
                    <button
                        data-checkers-button
                        onClick={() => setSoundEnabled(!soundEnabled)}
                        className="w-10 h-10 bg-white/5 rounded-lg flex items-center justify-center text-white/50 active:scale-95 transition-all"
                    >
                        {soundEnabled ? <Volume2 size={20} /> : <VolumeX size={20} className="text-red-400" />}
                    </button>
                    <button
                        data-checkers-button
                        onClick={resetGame}
                        className="w-10 h-10 bg-white/5 rounded-lg flex items-center justify-center text-white/50 active:scale-95 transition-all"
                    >
                        <RefreshCw size={20} />
                    </button>
                    <button
                        onClick={() => setShowRules(true)}
                        className="w-10 h-10 bg-white/5 rounded-lg flex items-center justify-center text-white/50 active:scale-95 transition-all"
                    >
                        <BookOpen size={20} />
                    </button>
                </div>
            </div>

            {/* Score Board */}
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
    );

    const GameFooter = (
        <div className="w-full flex items-center justify-between">
            <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-red-600 to-red-800 border border-white/10 flex items-center justify-center shadow-lg">
                    <span className="text-white font-bold">You</span>
                </div>
                <div>
                    <div className="text-white font-bold leading-tight">Player 1</div>
                    <div className={`text-xs font-bold uppercase tracking-wider ${turn === 'red' ? 'text-green-400' : 'text-gray-500'}`}>
                        {turn === 'red' ? "Your Turn" : "Waiting..."}
                    </div>
                </div>
            </div>

            {/* Turn Indicator / Status */}
            <div className={`px-4 py-2 rounded-lg font-bold uppercase tracking-wider text-sm border ${turn === 'red' ? 'bg-green-500/10 border-green-500/30 text-green-400' : 'bg-white/5 border-white/10 text-gray-500'}`}>
                {turn === 'red' ? 'Go!' : 'Thinking'}
            </div>
        </div>
    );

    return (
        <GamePageLayout title="Checkers Royale" header={GameHeader} footer={GameFooter}>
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
                {/* Grid */}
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
                                    `}
                                    style={{
                                        width: cellSize,
                                        height: cellSize,
                                    }}
                                >
                                    {/* Highlights */}
                                    {isSelected && <div className="absolute inset-0 bg-yellow-400/30 animate-pulse border-2 border-yellow-400" />}
                                    {isValidMove && <div className="absolute w-4 h-4 bg-green-500/50 rounded-full" />}

                                    {/* Piece */}
                                    {renderPiece(board[row]?.[col], row, col)}
                                </div>
                            );
                        })}
                    </div>
                ))}
            </div>

            {/* Game Over Modal */}
            {gameOver && (
                <div className="fixed inset-0 bg-black/80 flex items-center justify-center z-50 animate-fadeIn" style={{ padding: '24px' }}>
                    <div className="bg-[#1e1e1e] text-center border border-white/10 shadow-2xl p-6 rounded-2xl w-full max-w-sm relative overflow-hidden">
                        <Trophy className="w-16 h-16 text-yellow-500 mx-auto mb-4 animate-bounce" />
                        <h2 className="text-3xl font-black text-white italic tracking-tighter mb-2">
                            {capturedBlack === 12 ? "VICTORY!" : "GAME OVER"}
                        </h2>
                        <p className="text-gray-400 mb-6">
                            {capturedBlack === 12 ? "You eliminated all opponents!" : "Better luck next time."}
                        </p>

                        <button
                            onClick={resetGame}
                            className="w-full bg-white text-black font-black uppercase tracking-widest py-4 rounded-xl hover:scale-105 active:scale-95 transition-all"
                        >
                            Play Again
                        </button>
                        <button
                            onClick={() => router.push('/')}
                            className="w-full mt-3 bg-white/5 text-white font-bold uppercase tracking-widest py-4 rounded-xl border border-white/10 active:scale-95 transition-all"
                        >
                            Exit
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
                        description: "Capture all opponent pieces or block them so they cannot move.",
                        color: "blue"
                    },
                    {
                        icon: <Skull className="text-red-400" />,
                        title: "Movement",
                        description: "Move diagonally forward. Kings can move diagonally any distance (Flying Kings).",
                        color: "red"
                    },
                    {
                        icon: <TrophyIcon className="text-yellow-400" />,
                        title: "Capturing",
                        description: "Jump over opponent pieces to capture. You can multi-jump if available.",
                        color: "yellow"
                    }
                ]}
            />
        </GamePageLayout>
    );
};

export default CheckersGame;