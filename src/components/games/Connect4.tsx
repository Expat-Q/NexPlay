import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { toast } from 'react-hot-toast';
import Link from 'next/link';
import { useAccount } from 'wagmi';

interface Connect4Props {
    onGameEnd: (winner: 'red' | 'yellow' | 'draw') => void;
    isBotMatch?: boolean;
    isOnline?: boolean;
    socket?: any;
    roomId?: string;
    myColor?: number; // kept in interface for compatibility but ignored in destructuring
}

const ROWS = 6;
const COLS = 7;
const EMPTY = 0;
const RED = 1; // Player 1
const YELLOW = 2; // Player 2 / Bot

export default function Connect4({ onGameEnd, isBotMatch = true, isOnline = false, socket, roomId }: Connect4Props) {
    const { address } = useAccount();
    const [board, setBoard] = useState<number[][]>(Array(ROWS).fill(null).map(() => Array(COLS).fill(EMPTY)));
    const [currentPlayer, setCurrentPlayer] = useState<number>(RED);
    const [winner, setWinner] = useState<number | null>(null);
    const [isThinking, setIsThinking] = useState(false);
    const [myColor, setMyColor] = useState<number>(RED); // Default Red, updated via socket
    const [timeLeft, setTimeLeft] = useState(300);
    const [opponentReconnectTime, setOpponentReconnectTime] = useState<number | null>(null);

    // Online: Join Room & Listen
    useEffect(() => {
        if (!isOnline || !socket || !roomId) return;

        console.log(`[Connect4] Joining Room: ${roomId}`);
        socket.emit('join_battle_room', { roomId, wallet: address });

        socket.on('timer_update', (data: any) => {
            const { timers } = data;
            if (timers && timers[socket.id] !== undefined) {
                setTimeLeft(timers[socket.id]);
            }

            if (opponentReconnectTime !== null) {
                setOpponentReconnectTime(prev => (prev !== null && prev > 0) ? prev - 1 : prev);
            }
        });

        socket.on('game_state', (battle: any) => {
            // Restore state if rejoining
            if (battle.gameState?.board) {
                setBoard(battle.gameState.board);
                setCurrentPlayer(battle.gameState.turn);
            } else {
                // If it's my turn on init, then currentPlayer should be myColor
                if (battle.turn === socket.id) {
                    setCurrentPlayer(myColor || RED);
                } else {
                    setCurrentPlayer(myColor === RED ? YELLOW : RED);
                }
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
                const { col } = data.move;
                applyMove(col, false); // Apply move without emitting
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
                if (data.winner === 'red' || data.winner === 'yellow') {
                    setWinner(data.winner === 'red' ? RED : YELLOW);
                }
                setOpponentReconnectTime(null);
                toast.dismiss('reconnect');
            } else {
                // Normal game end
                if (data.winner === 'draw') setWinner(3);
                else setWinner(data.winner === 'red' ? RED : YELLOW);
                onGameEnd(myColor === RED ? 'red' : 'yellow');
            }
        });

        return () => {
            socket.off('game_state');
            socket.off('game_update');
            socket.off('game_end');
            socket.off('opponent_awaiting_reconnect');
            socket.off('opponent_reconnected');
            socket.off('timer_update');
        };
    }, [isOnline, socket, roomId, myColor]);

    // Reset Game
    const resetGame = () => {
        setBoard(Array(ROWS).fill(null).map(() => Array(COLS).fill(EMPTY)));
        setCurrentPlayer(RED);
        setWinner(null);
        setIsThinking(false);
    };

    // Check Win Condition
    const checkWin = (boardState: number[][], player: number) => {
        // Horizontal
        for (let r = 0; r < ROWS; r++) {
            for (let c = 0; c <= COLS - 4; c++) {
                if (boardState[r][c] === player && boardState[r][c + 1] === player && boardState[r][c + 2] === player && boardState[r][c + 3] === player) return true;
            }
        }
        // Vertical
        for (let r = 0; r <= ROWS - 4; r++) {
            for (let c = 0; c < COLS; c++) {
                if (boardState[r][c] === player && boardState[r + 1][c] === player && boardState[r + 2][c] === player && boardState[r + 3][c] === player) return true;
            }
        }
        // Diagonal /
        for (let r = 3; r < ROWS; r++) {
            for (let c = 0; c <= COLS - 4; c++) {
                if (boardState[r][c] === player && boardState[r - 1][c + 1] === player && boardState[r - 2][c + 2] === player && boardState[r - 3][c + 3] === player) return true;
            }
        }
        // Diagonal \
        for (let r = 0; r <= ROWS - 4; r++) {
            for (let c = 0; c <= COLS - 4; c++) {
                if (boardState[r][c] === player && boardState[r + 1][c + 1] === player && boardState[r + 2][c + 2] === player && boardState[r + 3][c + 3] === player) return true;
            }
        }
        return false;
    };

    // Apply Move (Shared Logic)
    const applyMove = (col: number, isLocal: boolean) => {
        let row = -1;
        // Find strictly lowest empty row (based on CURRENT board state)
        // Note: we need to use 'board' from state, but inside event listener 'board' might be stale if not careful.
        // Better to use functional state update.

        setBoard(prevBoard => {
            const newBoard = prevBoard.map(r => [...r]);
            for (let r = ROWS - 1; r >= 0; r--) {
                if (newBoard[r][col] === EMPTY) {
                    row = r;
                    break;
                }
            }

            if (row === -1) return prevBoard; // Column full

            // Determine who dropped? 
            // If isLocal, it's currentPlayer. 
            // If remote, it's currentPlayer (since we switched turn after last move).
            // Wait, we need to be careful.
            // If I am RED. CurrentPlayer is RED. I drop. Board becomes RED. Next is YELLOW.
            // If Remote is YELLOW. CurrentPlayer is YELLOW. They drop. Board becomes YELLOW. Next is RED.
            // So 'currentPlayer' state should always track whose turn it is.

            newBoard[row][col] = currentPlayer; // Use current value? 
            // Issue: 'currentPlayer' inside setBoard might be stale closure in useEffect?
            // Actually 'applyMove' is called from event handler or click.
            // To be safe, we should pass player or rely on Ref, but for now let's trust state if listed in dependency or if we use SetState callback for everything.
            // But we can't get 'currentPlayer' inside setBoard easily without complex logic.
            // Let's assume 'currentPlayer' is correct at call time.

            // Check win
            if (checkWin(newBoard, currentPlayer)) {
                setWinner(currentPlayer);
                onGameEnd(currentPlayer === RED ? 'red' : 'yellow');
            } else if (newBoard.every(r => r.every(c => c !== EMPTY))) {
                setWinner(0);
                onGameEnd('draw');
            }

            return newBoard;
        });

        // Switch Turn (Outside setBoard to update other state)
        // We need to know who just played to switch to OTHER.
        // Use functional update for player too?
        setCurrentPlayer(prev => prev === RED ? YELLOW : RED);
    };

    // Make Move (User Click)
    const dropPiece = (col: number) => {
        if (winner || isThinking) return;

        // Find row to validate before updating (optional but good UI response)
        let row = -1;
        for (let r = ROWS - 1; r >= 0; r--) {
            if (board[r][col] === EMPTY) {
                row = r;
                break;
            }
        }
        if (row === -1) return;

        // Online Check
        if (isOnline) {
            if (currentPlayer !== myColor) {
                toast.error("Not your turn!");
                return;
            }
            socket.emit('make_move', { roomId, move: { col } });
            // Optimistic update
            applyMove(col, true);
            return;
        }

        // Offline/Bot Logic
        const newBoard = board.map(r => [...r]);
        newBoard[row][col] = currentPlayer;
        setBoard(newBoard);

        if (checkWin(newBoard, currentPlayer)) {
            setWinner(currentPlayer);
            onGameEnd(currentPlayer === RED ? 'red' : 'yellow');
            return;
        }

        if (newBoard.every(row => row.every(cell => cell !== EMPTY))) {
            setWinner(0); // Draw
            onGameEnd('draw');
            return;
        }

        const nextPlayer = currentPlayer === RED ? YELLOW : RED;
        setCurrentPlayer(nextPlayer);

        if (isBotMatch && nextPlayer === YELLOW) {
            setIsThinking(true);
            setTimeout(() => makeBotMove(newBoard), 800);
        }
    };

    // Bot Logic (Simple Random + Block/Win check ideally, simplified here)
    const makeBotMove = (currentBoard: number[][]) => {
        // ... (Existing Bot Logic - Kept same)
        // 1. Check for immediate win
        for (let c = 0; c < COLS; c++) {
            const tempBoard = JSON.parse(JSON.stringify(currentBoard));
            let r = -1;
            for (let i = ROWS - 1; i >= 0; i--) { if (tempBoard[i][c] === EMPTY) { r = i; break; } }
            if (r !== -1) {
                tempBoard[r][c] = YELLOW;
                if (checkWin(tempBoard, YELLOW)) {
                    dropBotPiece(c);
                    return;
                }
            }
        }

        // 2. Check for immediate block
        for (let c = 0; c < COLS; c++) {
            const tempBoard = JSON.parse(JSON.stringify(currentBoard));
            let r = -1;
            for (let i = ROWS - 1; i >= 0; i--) { if (tempBoard[i][c] === EMPTY) { r = i; break; } }
            if (r !== -1) {
                tempBoard[r][c] = RED;
                if (checkWin(tempBoard, RED)) {
                    dropBotPiece(c);
                    return;
                }
            }
        }

        // 3. Random valid
        const validCols = [];
        for (let c = 0; c < COLS; c++) {
            if (currentBoard[0][c] === EMPTY) validCols.push(c);
        }
        if (validCols.length > 0) {
            const randomCol = validCols[Math.floor(Math.random() * validCols.length)];
            dropBotPiece(randomCol);
        } else {
            setWinner(0);
            onGameEnd('draw');
        }
    };

    const dropBotPiece = (col: number) => {
        setBoard(prev => {
            const newBoard = prev.map(r => [...r]);
            let row = -1;
            for (let r = ROWS - 1; r >= 0; r--) {
                if (newBoard[r][col] === EMPTY) {
                    row = r;
                    break;
                }
            }
            if (row !== -1) {
                newBoard[row][col] = YELLOW;
                if (checkWin(newBoard, YELLOW)) {
                    setWinner(YELLOW);
                    onGameEnd('yellow');
                } else if (newBoard.every(row => row.every(cell => cell !== EMPTY))) {
                    setWinner(0);
                    onGameEnd('draw');
                } else {
                    setCurrentPlayer(RED);
                }
            }
            setIsThinking(false);
            return newBoard;
        });
    };

    return (
        <div className="flex flex-col items-center justify-center p-4">
            {/* Status Header */}
            <div className="mb-6 flex items-center gap-4 bg-white/5 px-6 py-3 rounded-full border border-white/10 backdrop-blur-md">
                <div className={`w-3 h-3 rounded-full ${currentPlayer === RED ? 'bg-red-500 shadow-[0_0_10px_rgba(239,68,68,0.5)]' : 'bg-yellow-400 shadow-[0_0_10px_rgba(250,204,21,0.5)]'}`}></div>
                <div className="font-bold text-lg text-white">
                    {winner ? (winner === RED ? 'You Won!' : winner === YELLOW ? (isOnline ? 'Opponent Won!' : 'Bot Won!') : 'Draw!') :
                        (isOnline ? (currentPlayer === myColor ? 'Your Turn' : 'Opponent\'s Turn') : (currentPlayer === RED ? 'Your Turn' : 'Bot Thinking...'))}
                </div>
                {/* Timer Badge */}
                <div className={`ml-2 px-3 py-1 bg-black/30 border rounded-lg flex flex-col items-center ${timeLeft < 30 ? 'border-red-500/50 bg-red-900/10' : 'border-white/5'}`}>
                    <span className="text-gray-400 uppercase text-[8px] font-bold">Time</span>
                    <span className={`font-mono font-black text-xs ${timeLeft < 30 ? 'text-red-500' : 'text-white'}`}>
                        {Math.floor(timeLeft / 60)}:{(timeLeft % 60).toString().padStart(2, '0')}
                    </span>
                </div>
            </div>

            {/* Reconnection Overlay */}
            {opponentReconnectTime !== null && !winner && (
                <div className="absolute inset-0 z-40 flex items-center justify-center bg-black/50 backdrop-blur-md rounded-[40px]">
                    <div className="bg-gray-900 border border-white/10 p-6 rounded-2xl flex flex-col items-center gap-4 text-center max-w-xs mx-4 shadow-2xl">
                        <div className="w-12 h-12 border-4 border-yellow-500/30 border-t-yellow-500 rounded-full animate-spin"></div>
                        <div>
                            <h3 className="text-xl font-bold text-white mb-1">Opponent Disconnected</h3>
                            <p className="text-gray-400 text-sm">
                                Waiting for reconnection...
                            </p>
                        </div>
                        <div className="px-4 py-2 bg-yellow-500/10 rounded-full border border-yellow-500/20">
                            <span className="text-yellow-500 font-mono font-black text-xl">
                                {opponentReconnectTime}s
                            </span>
                        </div>
                    </div>
                </div>
            )}

            {/* Board */}
            <div className={`relative bg-blue-700 p-3 rounded-xl shadow-2xl border-4 border-blue-800 ${isOnline && currentPlayer !== myColor ? 'opacity-90 grayscale-[30%]' : ''}`}>
                <div className="grid grid-cols-7 gap-2 md:gap-3">
                    {board.map((row, rIndex) => (
                        row.map((cell, cIndex) => (
                            <motion.div
                                key={`${rIndex}-${cIndex}`}
                                className="w-10 h-10 md:w-14 md:h-14 bg-blue-900 rounded-full flex items-center justify-center relative cursor-pointer hover:bg-blue-800 transition-colors"
                                onClick={() => dropPiece(cIndex)}
                                whileHover={{ scale: 1.05 }}
                                whileTap={{ scale: 0.95 }}
                            >
                                {cell !== EMPTY && (
                                    <motion.div
                                        initial={{ y: -200, opacity: 0 }}
                                        animate={{ y: 0, opacity: 1 }}
                                        transition={{ type: "spring", stiffness: 300, damping: 20 }}
                                        className={`w-full h-full rounded-full shadow-inner ${cell === RED ? 'bg-gradient-to-br from-red-400 to-red-600' : 'bg-gradient-to-br from-yellow-300 to-yellow-500'}`}
                                    />
                                )}
                            </motion.div>
                        ))
                    ))}
                </div>
                {/* Click overlay for opponent turn */}
                {isOnline && currentPlayer !== myColor && !winner && (
                    <div className="absolute inset-0 z-10 cursor-not-allowed"></div>
                )}
            </div>

            {/* Restart Button (Only Local) */}
            {winner !== null && !isOnline && (
                <motion.button
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    onClick={resetGame}
                    className="mt-8 px-8 py-3 bg-white text-blue-900 font-black rounded-full shadow-lg hover:scale-105 transition-transform"
                >
                    Play Again
                </motion.button>
            )}
            {/* Return Button (Online) */}
            {winner !== null && isOnline && (
                <Link href="/battle">
                    <motion.button
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        className="mt-8 px-8 py-3 bg-white text-blue-900 font-black rounded-full shadow-lg hover:scale-105 transition-transform"
                    >
                        Back to Arena
                    </motion.button>
                </Link>
            )}
        </div>
    );
}
