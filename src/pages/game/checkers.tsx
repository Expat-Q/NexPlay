import React, { useState, useEffect } from 'react';
import Head from 'next/head';
import { useRouter } from 'next/router';
import { useAccount } from 'wagmi';
import { ArrowLeft, RefreshCw, Trophy, Volume2, VolumeX, Swords, Skull } from 'lucide-react';
import { Toaster, toast } from 'react-hot-toast';
import { submitGameScore } from '@/lib/backendApi';
import { playSound } from '@/utils/sound';
import { useResponsiveSize } from '@/hooks/useResponsiveSize';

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

    const [board, setBoard] = useState<Board>([]);
    const [turn, setTurn] = useState<PieceColor>('red'); // Red = Player
    const [selectedPos, setSelectedPos] = useState<Position | null>(null);
    const [mustJumpPos, setMustJumpPos] = useState<Position | null>(null); // For multi-jumps
    const [gameOver, setGameOver] = useState(false);
    const [soundEnabled, setSoundEnabled] = useState(true);

    // Stats
    const [capturedRed, setCapturedRed] = useState(0); // Red pieces lost (Black kills)
    const [capturedBlack, setCapturedBlack] = useState(0); // Black pieces lost (Red kills)

    // Init Board
    useEffect(() => {
        resetGame();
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
        setCapturedRed(0);
        setCapturedBlack(0);
    };

    const playFx = (type: 'move' | 'capture' | 'win') => {
        if (soundEnabled) playSound(type);
    };

    // --- GAME LOGIC ---

    // Get valid moves (Omni-directional + Flying Kings)
    const getMoves = (b: Board, currentTurn: PieceColor): Map<string, Move[]> => {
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
                                else pieceMoves.push({ from: { r, c }, to: { r: nr, c: nc }, jump: { r: r + dr * (k - 1), c: c + dc * (k - 1) } }); // Approx jump pos logic fix needed?
                                // Actually, capturing logic with 'hasCaptured' needs precise coord of victim.
                                // Simplified Flying Capture for UI responsiveness:
                                // Just standard iteration.
                            } else {
                                if (target.color === currentTurn) break;
                                if (!hasCaptured) {
                                    hasCaptured = true;
                                    // Check if next spot is empty
                                    const landR = nr + dr, landC = nc + dc;
                                    if (isValidPos(landR, landC) && b[landR][landC] === null) {
                                        // It's a capture!
                                        // Allow landing on any subsequent empty squares? Standard rules say yes.
                                        let m = 1;
                                        while (true) {
                                            const lr = nr + dr * m, lc = nc + dc * m;
                                            if (!isValidPos(lr, lc) || b[lr][lc] !== null) break;
                                            pieceMoves.push({ from: { r, c }, to: { r: lr, c: lc }, jump: { r: nr, c: nc } });
                                            m++;
                                        }
                                    }
                                    break; // Stop after processing capture line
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
    };

    const isValidPos = (r: number, c: number) => r >= 0 && c >= 0 && r < BOARD_SIZE && c < BOARD_SIZE;

    const handleSquareClick = (r: number, c: number) => {
        if (gameOver || turn !== 'red') return;

        // If in multi-jump sequence, enforce using the specific piece ONLY when trying to select a piece
        if (mustJumpPos && board[r][c]?.color === 'red') {
            if (r !== mustJumpPos.r || c !== mustJumpPos.c) {
                toast.error("Must continue jumping with active piece!");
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
            // Force verify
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
            // Delay slightly to show method of victory
            setTimeout(() => endGame('red'), 300);
        } else if (redCount === 0) {
            setTimeout(() => endGame('black'), 300);
        } else {
            setTurn(prev => prev === 'red' ? 'black' : 'red');
        }
    };

    const endGame = async (winner: PieceColor) => {
        if (gameOver) return; // Prevent double trigger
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

        // Check if current player has moves
        const movesMap = getMoves(board, turn);
        const hasMoves = movesMap.size > 0;

        if (!hasMoves) {
            // Current player has no moves -> Loss
            const winner = turn === 'red' ? 'black' : 'red';
            console.log(`No moves for ${turn}, ${winner} wins.`);
            endGame(winner);
            return;
        }

        // AI Move if Black's turn
        if (turn === 'black') {
            const timer = setTimeout(() => {
                const bestMove = getBestMove(board);
                if (bestMove) {
                    executeMove(bestMove);
                } else {
                    // Fallback if AI has no moves (should be caught by hasMoves above, but safe to keep)
                    endGame('red');
                }
            }, 600);
            return () => clearTimeout(timer);
        }
    }, [turn, gameOver, board]);

    // AI HELPER FUNCTIONS (Hoisted manually by placement)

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
                // Material
                let val = p.isKing ? 50 : 10;
                // Position (Central Control Bonus)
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

        // Shuffle moves to ensure randomness for equal evaluations (unpredictability)
        for (let i = moves.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [moves[i], moves[j]] = [moves[j], moves[i]];
        }

        let best = moves[0];
        let maxVal = -Infinity;

        // Depth 2 (Easier)
        for (const m of moves) {
            const nextB = applyMove(currentBoard, m);
            // If jump, small bonus to encourage aggression
            const jumpBonus = m.jump ? 5 : 0;
            const val = minimax(nextB, 2, false, -Infinity, Infinity) + jumpBonus;

            if (val > maxVal) {
                maxVal = val;
                best = m;
            }
        }
        return best;
    };


    return (
        <div
            className="w-full bg-[#1e1e1e] flex flex-col items-center p-2 overflow-hidden relative touch-none gap-2 select-none"
            style={{
                height: '100dvh',
                minHeight: '100vh',
                paddingTop: 'max(env(safe-area-inset-top), 8px)',
                paddingBottom: 'max(env(safe-area-inset-bottom), 8px)',
                paddingLeft: 'max(env(safe-area-inset-left), 8px)',
                paddingRight: 'max(env(safe-area-inset-right), 8px)'
            }}
        >
            <Head>
                <title>Checkers Royale</title>
                <meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=0, viewport-fit=cover" />
            </Head>
            <Toaster />

            {/* Scoreboard */}
            <div className="w-full max-w-[500px] mb-4 bg-black/40 p-4 rounded-xl flex justify-between items-center backdrop-blur-sm border border-white/5 shrink-0">
                <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full bg-red-600 border-2 border-red-800 shadow-lg flex items-center justify-center font-bold text-white">You</div>
                    <div className="text-2xl font-black text-white flex items-center gap-1">
                        <Skull className="text-white/50 w-5 h-5" /> {capturedBlack}
                    </div>
                </div>

                <Swords className="text-white/20 w-8 h-8" />

                <div className="flex items-center gap-3">
                    <div className="text-2xl font-black text-white flex items-center gap-1">
                        {capturedRed} <Skull className="text-white/50 w-5 h-5" />
                    </div>
                    <div className="w-10 h-10 rounded-full bg-black border-2 border-gray-700 shadow-lg flex items-center justify-center font-bold text-white">CPU</div>
                </div>
            </div>

            <div className="w-full max-w-lg mb-2 flex justify-between items-center text-white shrink-0 relative z-50 pointer-events-auto">
                <button
                    onClick={() => router.push('/game')} // Explicit navigation
                    className="p-3 min-w-[44px] min-h-[44px] bg-white/10 rounded-full hover:bg-white/20 transition-all flex items-center justify-center">
                    <ArrowLeft />
                </button>
                <div className="font-bold text-2xl tracking-wider uppercase">Checkers</div>
                <div className="flex gap-2">
                    <button
                        onClick={() => setSoundEnabled(!soundEnabled)}
                        className="p-3 min-w-[44px] min-h-[44px] bg-white/10 rounded-full hover:bg-white/20 transition-all flex items-center justify-center">
                        {soundEnabled ? <Volume2 /> : <VolumeX className="text-red-400" />}
                    </button>
                    {!router.query.battleId && (
                        <button onClick={resetGame} className="p-3 min-w-[44px] min-h-[44px] bg-white/10 rounded-full hover:bg-white/20 transition-all flex items-center justify-center">
                            <RefreshCw />
                        </button>
                    )}
                </div>
            </div>

            {/* Board */}
            <div className="relative w-full max-w-[500px] aspect-square bg-[#d2b48c] border-8 border-[#5d4037] rounded-lg shadow-2xl grid grid-cols-8 grid-rows-8 mx-auto shrink-0 touch-action-none">
                {board.map((row, r) =>
                    row.map((piece, c) => {
                        const isDark = (r + c) % 2 === 1;
                        const isSelected = selectedPos?.r === r && selectedPos?.c === c;

                        return (
                            <div
                                key={`${r}-${c}`}
                                onClick={() => handleSquareClick(r, c)}
                                className={`
                                    relative flex items-center justify-center
                                    ${isDark ? 'bg-[#8b4513]' : 'bg-[#f0e68c]'}
                                    ${isSelected ? 'ring-inset ring-4 ring-yellow-400' : ''}
                                `}
                            >
                                {piece && (
                                    <div className={`
                                        w-[80%] h-[80%] rounded-full shadow-lg border-4 transition-all duration-200
                                        ${piece.color === 'red' ? 'bg-red-600 border-red-800' : 'bg-black border-gray-700'}
                                        ${isSelected ? 'scale-110' : ''}
                                    `}>
                                        {piece.isKing && (
                                            <div className="flex items-center justify-center h-full text-yellow-500">
                                                <Trophy size={20} />
                                            </div>
                                        )}
                                        <div className="absolute inset-2 border-2 border-white/10 rounded-full"></div>
                                    </div>
                                )}
                            </div>
                        );
                    })
                )}
            </div>

            <div className="mt-8 text-white/50 text-sm font-medium">
                {turn === 'red' ? "Your Turn (Flying Kings Enabled)" : "CPU Thinking..."}
            </div>

            {gameOver && (
                <div className="fixed inset-0 bg-black/80 flex items-center justify-center z-50 animate-fadeIn">
                    <div className="bg-[#1e1e1e] p-8 rounded-2xl text-center max-w-sm w-full border border-white/10 mx-4">
                        <h2 className="text-3xl font-black text-white mb-4">Game Over</h2>
                        {!router.query.battleId ? (
                            <button onClick={resetGame} className="w-full py-4 bg-blue-600 rounded-xl text-white font-bold hover:bg-blue-500 uppercase tracking-widest">Play Again</button>
                        ) : (
                            <button onClick={() => router.push('/game')} className="w-full py-4 bg-green-600 rounded-xl text-white font-bold hover:bg-green-500 uppercase tracking-widest">Continue</button>
                        )}
                    </div>
                </div>
            )}
        </div>
    );
};

export default CheckersGame;
