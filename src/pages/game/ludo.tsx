import React, { useState, useEffect, useRef } from 'react';
import Head from 'next/head';
import { useRouter } from 'next/router';
import { useAccount } from 'wagmi';
import { ArrowLeft, Trophy, Volume2, VolumeX, RotateCcw, Play, Star } from 'lucide-react';

import { Toaster, toast } from 'react-hot-toast';
import { submitGameScore } from '@/lib/backendApi';
import { playSound } from '@/utils/sound';

// --- CONFIGURATION ---
type PlayerColor = 'blue' | 'red' | 'green' | 'yellow';
type TokenState = number; // -1: Base, 0-51: Main Path, 52-57: Home Stretch, 99: Finished

// 1v1 Mode: Blue (Player) vs Red (CPU)
const COLORS: PlayerColor[] = ['blue', 'red'];
const SAFE_SPOTS = [0, 8, 13, 21, 26, 34, 39, 47]; // Global path indices
const START_OFFSETS: Record<PlayerColor, number> = {
    blue: 0,
    red: 13,
    green: 26,
    yellow: 39
};

// Coordinate Mappings (15x15 Grid)
// [Row, Col]
const BASE_COORDS: Record<PlayerColor, [number, number][]> = {
    blue: [[2, 2], [2, 3], [3, 2], [3, 3]],
    red: [[2, 11], [2, 12], [3, 11], [3, 12]],
    green: [[11, 11], [11, 12], [12, 11], [12, 12]],
    yellow: [[11, 2], [11, 3], [12, 2], [12, 3]]
};

const PATH_COORDS = [
    // Blue Start -> Right (0-4)
    [6, 1], [6, 2], [6, 3], [6, 4], [6, 5],
    // Up (5-10)
    [5, 6], [4, 6], [3, 6], [2, 6], [1, 6], [0, 6],
    // Turn Right (11-12)
    [0, 7], [0, 8],
    // Down (13-17)
    [1, 8], [2, 8], [3, 8], [4, 8], [5, 8],
    // Right (18-23)
    [6, 9], [6, 10], [6, 11], [6, 12], [6, 13], [6, 14],
    // Turn Down (24-25)
    [7, 14], [8, 14],
    // Left (26-30)
    [8, 13], [8, 12], [8, 11], [8, 10], [8, 9],
    // Down (31-36)
    [9, 8], [10, 8], [11, 8], [12, 8], [13, 8], [14, 8],
    // Turn Left (37-38)
    [14, 7], [14, 6],
    // Up (39-43)
    [13, 6], [12, 6], [11, 6], [10, 6], [9, 6],
    // Left (44-49)
    [8, 5], [8, 4], [8, 3], [8, 2], [8, 1], [8, 0],
    // Turn Up (50-51)
    [7, 0], [6, 0]
];

const HOME_COORDS: Record<PlayerColor, [number, number][]> = {
    blue: [[7, 1], [7, 2], [7, 3], [7, 4], [7, 5], [7, 6]],
    red: [[1, 7], [2, 7], [3, 7], [4, 7], [5, 7], [6, 7]],
    green: [[7, 13], [7, 12], [7, 11], [7, 10], [7, 9], [7, 8]],
    yellow: [[13, 7], [12, 7], [11, 7], [10, 7], [9, 7], [8, 7]]
};

const CENTER_COORD: [number, number] = [7, 7];

export default function LudoGame() {
    const router = useRouter();
    const { address } = useAccount();

    const [players, setPlayers] = useState<Record<PlayerColor, TokenState[]>>({
        blue: [-1, -1, -1, -1],
        red: [-1, -1, -1, -1], // AI
        green: [-1, -1, -1, -1], // AI
        yellow: [-1, -1, -1, -1] // AI
    });

    // Game State
    const [turn, setTurn] = useState<PlayerColor>('blue');
    const [dice, setDice] = useState<number>(0); // 0 = Waiting to roll
    const [rolling, setRolling] = useState(false);
    const [canRoll, setCanRoll] = useState(true);
    const [winner, setWinner] = useState<PlayerColor | null>(null);
    const [soundEnabled, setSoundEnabled] = useState(true);
    const [gameLog, setGameLog] = useState<string[]>([]);
    const [blueCaptures, setBlueCaptures] = useState(0);

    // Refs for logic consistency
    const stateRef = useRef({ players, turn, dice, canRoll, winner });
    useEffect(() => {
        stateRef.current = { players, turn, dice, canRoll, winner };
    }, [players, turn, dice, canRoll, winner]);

    const playFx = (key: 'move' | 'capture' | 'dice' | 'win') => {
        if (soundEnabled) playSound(key);
    };

    // --- GAME LOGIC ---

    const getPosition = (color: PlayerColor, tokenIdx: number) => {
        const state = players[color][tokenIdx];
        if (state === -1) return BASE_COORDS[color][tokenIdx];
        if (state === 99) return CENTER_COORD; // Won
        if (state >= 52) { // Home Stretch
            const homeIdx = state - 52;
            if (homeIdx < 6) return HOME_COORDS[color][homeIdx];
            return CENTER_COORD;
        }
        // Main path logic
        const offset = START_OFFSETS[color];
        const globalIdx = (state + offset) % 52;
        return PATH_COORDS[globalIdx];
    };

    const nextTurn = () => {
        const currentIdx = COLORS.indexOf(stateRef.current.turn);
        const nextIdx = (currentIdx + 1) % COLORS.length;
        const nextColor = COLORS[nextIdx];

        setTurn(nextColor);
        setDice(0);
        setCanRoll(true);
        setGameLog(prev => [`${nextColor.toUpperCase()}'s Turn`, ...prev.slice(0, 4)]);
    };

    const handleRoll = () => {
        if (!canRoll || rolling || winner) return;
        setRolling(true);
        playFx('dice');

        // Animation
        let rolls = 0;
        const interval = setInterval(() => {
            setDice(Math.floor(Math.random() * 6) + 1);
            rolls++;
            if (rolls > 10) {
                clearInterval(interval);
                const finalRoll = Math.floor(Math.random() * 6) + 1;
                // const finalRoll = 6; // DEBUG
                setDice(finalRoll);
                setRolling(false);
                setCanRoll(false);
                checkMoves(finalRoll);
            }
        }, 60);
    };

    // AI Auto-Roll Trigger
    useEffect(() => {
        if (stateRef.current.turn !== 'blue' && canRoll && !rolling && !winner && dice === 0) {
            const timer = setTimeout(() => {
                handleRoll();
            }, 1000);
            return () => clearTimeout(timer);
        }
    }, [turn, canRoll, rolling, winner, dice]);

    const checkMoves = (roll: number) => {
        const { turn, players } = stateRef.current;
        const myTokens = players[turn];

        // Check if any move is possible
        const possibleMoves = myTokens.map((pos, idx) => canMove(pos, roll));
        const hasMove = possibleMoves.includes(true);

        if (!hasMove) {
            if (roll === 6) {
                toast("No moves, but rolled 6! Roll again.");
                setDice(0); // Reset for effect check
                setCanRoll(true);
            } else {
                toast(`No moves for ${turn}!`, { icon: '🚫' });
                setTimeout(nextTurn, 1000);
            }
        } else {
            // If AI, trigger move
            if (turn !== 'blue') {
                setTimeout(() => aiMove(roll, possibleMoves), 800);
            }
        }
    };

    const canMove = (currentPos: number, roll: number): boolean => {
        if (currentPos === 99) return false; // Already finished
        if (currentPos === -1) return roll === 6; // Need 6 to start

        // In home stretch - need exact roll to finish
        if (currentPos >= 52) {
            return (currentPos + roll) <= 57;
        }

        // On main path - check if would exceed home stretch
        if (currentPos + roll > 57) return false;

        return true;
    };

    // Move Lock
    const isProcessingMove = useRef(false);

    const moveToken = (color: PlayerColor, tokenIdx: number) => {
        if (isProcessingMove.current) return; // Prevent double-clicks

        const { dice, canRoll } = stateRef.current;
        // Validation
        if (color !== stateRef.current.turn) return;
        if (canRoll) return;
        if (!canMove(stateRef.current.players[color][tokenIdx], dice)) return;

        isProcessingMove.current = true; // Lock

        // Perform Move
        setPlayers(prev => {
            const newPlayers = { ...prev };
            // DEEP COPY the specific player's array to avoid mutating previous state
            const myTokens = [...newPlayers[color]];
            newPlayers[color] = myTokens;

            const currentPos = myTokens[tokenIdx];
            let newPos = currentPos;

            // Logic
            if (currentPos === -1) {
                // Enter board at position 0 (local)
                newPos = 0;
            } else if (currentPos >= 52 && currentPos < 57) {
                // Already in home stretch, just move forward
                newPos = currentPos + dice;
            } else if (currentPos + dice >= 52) {
                // Transition to home stretch
                newPos = 52 + ((currentPos + dice) - 52);
            } else {
                // Normal move on main path
                newPos = currentPos + dice;
            }

            // Check Win (must reach exactly 57)
            if (newPos > 57) {
                // Should not happen due to canMove check, but safety
                toast("Need exact roll to finish!");
                isProcessingMove.current = false;
                return prev; // Don't move
            }

            if (newPos === 57) {
                newPos = 99; // Finished
                playFx('win');
            }

            // Capture Logic (only on main path, not in home stretch)
            if (newPos >= 0 && newPos < 52) {
                const myGlobal = (newPos + START_OFFSETS[color]) % 52;

                if (!SAFE_SPOTS.includes(myGlobal)) {
                    // Create a map to track all captures needed
                    const captures: Record<string, number[]> = {};

                    Object.entries(newPlayers).forEach(([pColor, tokens]) => {
                        if (pColor === color) return; // Don't capture self

                        tokens.forEach((tPos, tIdx) => {
                            if (tPos >= 0 && tPos < 52) {
                                const oppGlobal = (tPos + START_OFFSETS[pColor as PlayerColor]) % 52;
                                if (oppGlobal === myGlobal) {
                                    if (!captures[pColor]) captures[pColor] = [];
                                    captures[pColor].push(tIdx);
                                }
                            }
                        });
                    });

                    // Execute all captures
                    Object.entries(captures).forEach(([pColor, indices]) => {
                        const capturedTokens = [...newPlayers[pColor as PlayerColor]];
                        indices.forEach(idx => {
                            capturedTokens[idx] = -1;
                        });
                        newPlayers[pColor as PlayerColor] = capturedTokens;
                        playFx('capture');
                        setGameLog(l => [`${color} captured ${indices.length} ${pColor} token(s)!`, ...l.slice(0, 4)]);

                        // Track Blue Captures
                        if (color === 'blue') {
                            setBlueCaptures(prev => prev + indices.length);
                        }
                    });
                }
            } else if (newPos !== 99) {
                playFx('move');
            }

            myTokens[tokenIdx] = newPos;

            // Check Game Win
            if (myTokens.every(p => p === 99)) {
                setWinner(color);
                playFx('win');

                if (address && router.query.battleId) {
                    if (color === 'blue') {
                        submitGameScore({
                            player_wallet: address,
                            score: 5000 + (blueCaptures * 200), // Win + Captures
                            sport: "ludo",
                            game_type: "ludo",
                            battleId: router.query.battleId as string
                        });
                    } else {
                        // AI Won - Calculate Partial for Blue
                        const crowned = newPlayers['blue'].filter(p => p === 99).length;
                        const partialScore = (crowned * 1000) + (blueCaptures * 200);

                        if (partialScore > 0) {
                            submitGameScore({
                                player_wallet: address,
                                score: partialScore,
                                sport: "ludo",
                                game_type: "ludo",
                                battleId: router.query.battleId as string
                            });
                            toast.error(`Lost! Submitted Partial Score: ${partialScore}`, { duration: 4000 });
                        }
                    }
                }
            }

            return newPlayers;
        });

        // Unlock after short delay (to prevent rapid clicks before state settles)
        setTimeout(() => { isProcessingMove.current = false; }, 500);

        // Determine Next Step
        if (dice === 6) {
            setDice(0); // Reset to trigger Effect
            setCanRoll(true);
        } else {
            setTimeout(nextTurn, 600);
        }
    };

    // AI Logic - Improved
    const aiMove = (roll: number, possibleMoves: boolean[]) => {
        const { turn, players } = stateRef.current;
        const myTokens = players[turn];
        const validIndices = possibleMoves
            .map((can, i) => can ? i : -1)
            .filter(i => i !== -1);

        if (validIndices.length === 0) {
            setTimeout(nextTurn, 1000);
            return;
        }

        let bestIdx = validIndices[0];
        let bestScore = -1;

        // Smarter AI: Score each move
        validIndices.forEach(idx => {
            let score = 0;
            const currentPos = myTokens[idx];

            if (currentPos === -1) {
                score = 100; // Prioritize entering board
            } else {
                let newPos = currentPos;

                if (currentPos >= 52) {
                    newPos = currentPos + roll;
                } else if (currentPos + roll >= 52) {
                    newPos = 52 + ((currentPos + roll) - 52);
                } else {
                    newPos = currentPos + roll;
                }

                // Check if this move captures opponent
                if (newPos >= 0 && newPos < 52) {
                    const myGlobal = (newPos + START_OFFSETS[turn]) % 52;
                    COLORS.forEach(otherColor => {
                        if (otherColor === turn) return;
                        players[otherColor].forEach(tPos => {
                            if (tPos >= 0 && tPos < 52) {
                                const oppGlobal = (tPos + START_OFFSETS[otherColor]) % 52;
                                if (oppGlobal === myGlobal && !SAFE_SPOTS.includes(myGlobal)) {
                                    score += 200; // High priority for captures
                                }
                            }
                        });
                    });
                }

                // Prefer moving tokens closer to home
                score += newPos;

                // Bonus for reaching home stretch
                if (newPos >= 52) score += 50;

                // Bonus for finishing
                if (newPos === 57) score += 300;
            }

            if (score > bestScore) {
                bestScore = score;
                bestIdx = idx;
            }
        });

        moveToken(turn, bestIdx);
    };

    // --- RENDER HELPERS ---

    return (
        <div className="h-[100dvh] w-full bg-[#1a1c2e] flex flex-col items-center p-2 overflow-hidden touch-none gap-2">
            <Head><title>Ludo Royale</title></Head>
            <Toaster position="top-center" />

            {/* Header */}
            <div className="w-full max-w-lg mb-4 flex justify-between items-center text-white">
                <button onClick={() => router.push('/game')} className="p-3 bg-white/10 rounded-full hover:bg-white/20 transition-all">
                    <ArrowLeft />
                </button>
                <div className="font-bold text-2xl tracking-wider uppercase flex items-center gap-2">
                    Ludo <span className="text-yellow-400">Royale</span>
                </div>
                <button onClick={() => setSoundEnabled(!soundEnabled)} className="p-3 bg-white/10 rounded-full hover:bg-white/20 transition-all">
                    {soundEnabled ? <Volume2 /> : <VolumeX className="text-red-400" />}
                </button>
            </div>

            {/* Status Bar */}
            <div className="bg-[#2a2d4a] rounded-xl p-3 w-full max-w-lg mb-2 flex items-center justify-between border border-white/5 shadow-xl shrink-0">
                <div className="flex items-center gap-3">
                    <div className={`px-4 py-1.5 rounded-lg text-sm font-bold uppercase transition-all shadow-lg
                        ${turn === 'blue' ? 'bg-blue-600 text-white' : ''}
                        ${turn === 'red' ? 'bg-red-600 text-white' : ''}
                        ${turn === 'green' ? 'bg-green-600 text-white' : ''}
                        ${turn === 'yellow' ? 'bg-yellow-600 text-white' : ''}
                    `}>
                        {turn === 'blue' ? 'Your Turn' : `${turn} (CPU)`}
                    </div>
                    <div className="text-xs text-gray-500">
                        {gameLog[0]}
                    </div>
                </div>
                <div className="flex items-center gap-4">
                    <div className="text-right">
                        <div className="text-xs text-gray-400 font-bold uppercase">Dice</div>
                        <div className={`text-2xl font-black ${rolling ? 'animate-pulse text-yellow-400' : 'text-white'}`}>
                            {dice || '-'}
                        </div>
                    </div>
                </div>
            </div>

            {/* Game Board */}
            <div className="relative w-full max-w-[500px] aspect-square bg-[#151725] rounded-xl shadow-2xl p-1 grid grid-cols-15 grid-rows-15 border border-white/5 mx-auto">

                {/* 4 Colored Bases with CPU Labels */}
                <div className="absolute top-0 left-0 w-[40%] h-[40%] bg-blue-100 border-2 border-black p-4">
                    <div className="w-full h-full bg-blue-500 rounded-3xl border-4 border-dashed border-blue-200 shadow-inner flex flex-col items-center justify-center">
                        <span className="text-white font-black text-xs uppercase tracking-widest opacity-80 mt-1">Player</span>
                    </div>
                </div>
                <div className="absolute top-0 right-0 w-[40%] h-[40%] bg-red-100 border-2 border-black p-4">
                    <div className="w-full h-full bg-red-500 rounded-3xl border-4 border-dashed border-red-200 shadow-inner flex flex-col items-center justify-center">
                        <span className="text-white font-black text-xs uppercase tracking-widest opacity-80 mt-1">CPU</span>
                    </div>
                </div>
                <div className="absolute bottom-0 right-0 w-[40%] h-[40%] bg-green-100 border-2 border-black p-4">
                    <div className="w-full h-full bg-green-500 rounded-3xl border-4 border-dashed border-green-200 shadow-inner flex flex-col items-center justify-center">
                        <span className="text-white font-black text-xs uppercase tracking-widest opacity-80 mt-1">CPU</span>
                    </div>
                </div>
                <div className="absolute bottom-0 left-0 w-[40%] h-[40%] bg-yellow-100 border-2 border-black p-4">
                    <div className="w-full h-full bg-yellow-500 rounded-3xl border-4 border-dashed border-yellow-200 shadow-inner flex flex-col items-center justify-center">
                        <span className="text-white font-black text-xs uppercase tracking-widest opacity-80 mt-1">CPU</span>
                    </div>
                </div>

                {/* Center / Home */}
                <div className="absolute top-[40%] left-[40%] w-[20%] h-[20%] z-10">
                    <div className="w-full h-full bg-gradient-to-br from-gray-800 to-black p-1 flex items-center justify-center relative shadow-2xl overflow-hidden">
                        {/* Triangles background */}
                        <div className="absolute inset-0 flex flex-wrap">
                            <div className="w-full h-1/2 flex">
                                <div className="w-1/2 h-full bg-blue-500/80 clip-triangle-tl"></div>
                                <div className="w-1/2 h-full bg-red-500/80 clip-triangle-tr"></div>
                            </div>
                            <div className="w-full h-1/2 flex">
                                <div className="w-1/2 h-full bg-yellow-500/80 clip-triangle-bl"></div>
                                <div className="w-1/2 h-full bg-green-500/80 clip-triangle-br"></div>
                            </div>
                        </div>
                        <Trophy className="text-yellow-400 drop-shadow-md w-12 h-12 z-20 animate-pulse" />
                    </div>
                </div>

                {/* Grid Cells (Classic Layout) */}
                <div className="absolute inset-0 grid grid-cols-15 grid-rows-15 w-full h-full pointer-events-none">
                    {Array.from({ length: 225 }).map((_, i) => {
                        const r = Math.floor(i / 15);
                        const c = i % 15;

                        // Identify Zone
                        const isBase = (r < 6 && c < 6) || (r < 6 && c > 8) || (r > 8 && c > 8) || (r > 8 && c < 6);
                        const isCenter = r >= 6 && r <= 8 && c >= 6 && c <= 8;
                        if (isBase || isCenter) return <div key={i} />; // Skip base/center rendering here

                        // Path Determinations
                        let bgColor = 'white';
                        let symbol = null;
                        let borderColor = 'rgba(0,0,0,0.1)';

                        // Home Columns (Colored)
                        if (c === 7 && r > 0 && r < 6) bgColor = '#ef4444'; // Red Home Stretch
                        if (r === 7 && c > 8 && c < 14) bgColor = '#22c55e'; // Green Home Stretch
                        if (c === 7 && r > 8 && r < 14) bgColor = '#eab308'; // Yellow Home Stretch
                        if (r === 7 && c > 0 && c < 6) bgColor = '#3b82f6'; // Blue Home Stretch

                        // Start Spots (Darker Color + Arrow?)
                        if (r === 6 && c === 1) { bgColor = '#3b82f6'; symbol = '➤'; } // Blue Start
                        if (r === 1 && c === 8) { bgColor = '#ef4444'; symbol = '➤'; } // Red Start
                        if (r === 8 && c === 13) { bgColor = '#22c55e'; symbol = '➤'; } // Green Start
                        if (r === 13 && c === 6) { bgColor = '#eab308'; symbol = '➤'; } // Yellow Start

                        // Safe Spot visual
                        const safeIndex = SAFE_SPOTS.find(idx => {
                            const [pr, pc] = PATH_COORDS[idx];
                            return pr === r && pc === c;
                        });

                        if (safeIndex !== undefined) {
                            symbol = <Star className="w-4 h-4 text-gray-400 opacity-50" fill="currentColor" />;
                        }

                        return (
                            <div key={i} className="flex items-center justify-center text-[10px] font-bold shadow-[inset_0_0_2px_rgba(0,0,0,0.1)]"
                                style={{
                                    backgroundColor: bgColor,
                                    gridColumnStart: c + 1,
                                    gridRowStart: r + 1,
                                    border: `1px solid ${borderColor}`,
                                    color: (bgColor !== 'white') ? 'white' : 'gray'
                                }}>
                                {symbol}
                            </div>
                        )
                    })}
                </div>

                {/* Big Dice Overlay (If Rolling) */}
                {rolling && (
                    <div className="absolute inset-0 z-40 bg-black/20 flex items-center justify-center backdrop-blur-[2px]">
                        <div className="w-24 h-24 bg-white rounded-2xl shadow-2xl flex items-center justify-center animate-spin">
                            <div className="text-4xl font-black text-black">?</div>
                        </div>
                    </div>
                )}
                {/* Result Dice */}
                {!rolling && dice > 0 && (
                    <div className="absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 z-[100] pointer-events-none">
                        <div className="w-16 h-16 bg-white border-4 border-gray-300 rounded-2xl shadow-xl flex items-center justify-center animate-bounce">
                            <span className="text-4xl font-black text-black">{dice}</span>
                        </div>
                    </div>
                )}

                {/* TOKENS */}
                {/* TOKENS */}
                {COLORS.map(color => (
                    players[color].map((pos, idx) => {
                        const [r, c] = getPosition(color, idx);

                        // Calculate Stacking
                        let stackIndex = 0;
                        let stackSize = 0;

                        // Count all tokens at this exact position [r, c]
                        COLORS.forEach(col => {
                            players[col].forEach((p, i) => {
                                const [pr, pc] = getPosition(col, i);
                                if (pr === r && pc === c) {
                                    stackSize++;
                                    // If this is the current token or one before it in determinstic order:
                                    // Order: Blue -> Red -> Green -> Yellow. Then Index 0->3.
                                    // We match 'color' and 'idx' loop to determine "my" index in the stack.
                                    // Simple check: is this loop iteration 'after' the current outer loop?
                                    // We can just rely on unique keys, but we need the index 0..N for this specific cell.
                                }
                            });
                        });

                        // Re-calculate stackIndex correctly:
                        // Iterate again, stop when we find ourselves.
                        let tempCount = 0;
                        COLORS.forEach(col => {
                            players[col].forEach((p, i) => {
                                const [pr, pc] = getPosition(col, i);
                                if (pr === r && pc === c) {
                                    if (col === color && i === idx) {
                                        stackIndex = tempCount;
                                    }
                                    tempCount++;
                                }
                            });
                        });

                        // Cluster Offsets (for 15x15 grid cells)
                        // Scale down if multiple
                        const scale = stackSize > 1 ? (stackSize > 2 ? 0.6 : 0.75) : 0.9;

                        // Map stackIndex to offsets (X, Y) in % relative to cell
                        // 0: TL, 1: BR, 2: TR, 3: BL
                        const offsets = [
                            { x: -15, y: -15 }, // 0: Top-Left
                            { x: 15, y: 15 },   // 1: Bottom-Right
                            { x: 15, y: -15 },  // 2: Top-Right
                            { x: -15, y: 15 }   // 3: Bottom-Left
                        ];

                        // If winner (pos === 99), tight packing in center
                        const isWinner = pos === 99;
                        const finalScale = isWinner ? 0.6 : scale;

                        // Safe access
                        const off = offsets[stackIndex % 4] || { x: 0, y: 0 };
                        const tx = stackSize > 1 ? off.x : 0;
                        const ty = stackSize > 1 ? off.y : 0;

                        return (
                            <div
                                key={`${color}-${idx}`}
                                onClick={() => moveToken(color, idx)}
                                className={`absolute transition-all duration-300 ease-out z-50 flex items-center justify-center`}
                                style={{
                                    top: `${(r / 15) * 100}%`,
                                    left: `${(c / 15) * 100}%`,
                                    width: `${100 / 15}%`,
                                    height: `${100 / 15}%`,
                                    transform: `translate(${tx}%, ${ty}%) scale(${finalScale})`,
                                    padding: '0%'
                                }}
                            >
                                <div className={`
                                    w-[80%] h-[80%] rounded-full shadow-md border-[2px] border-white
                                    ${color === 'blue' ? 'bg-blue-600 ring-1 ring-blue-900' : ''}
                                    ${color === 'red' ? 'bg-red-500 ring-1 ring-red-900' : ''}
                                    ${color === 'green' ? 'bg-green-500 ring-1 ring-green-900' : ''}
                                    ${color === 'yellow' ? 'bg-yellow-500 ring-1 ring-yellow-900' : ''}
                                    ${(turn === color && canMove(pos, dice) && !canRoll && color === 'blue') ? 'animate-bounce cursor-pointer ring-4 ring-yellow-400' : ''}
                                `}>
                                    {/* Inner dot */}
                                    <div className="w-full h-full rounded-full bg-gradient-to-t from-black/20 to-transparent"></div>
                                </div>
                            </div>
                        )
                    })
                ))}

            </div>

            {/* Controls */}
            <div className="mt-8 flex gap-4">
                <button
                    disabled={!canRoll || turn !== 'blue'}
                    onClick={handleRoll}
                    className={`
                        px-12 py-4 rounded-2xl font-black text-xl tracking-wider uppercase shadow-xl transition-all
                        ${canRoll && turn === 'blue' ? 'bg-gradient-to-r from-blue-600 to-indigo-600 text-white hover:scale-105 active:scale-95' : 'bg-gray-700 text-gray-500 opacity-50 cursor-not-allowed'}
                    `}
                >
                    {rolling ? 'Rolling...' : 'Roll Dice'}
                </button>
            </div>

            {/* Winner Overlay */}
            {winner && (
                <div className="fixed inset-0 z-50 bg-black/80 flex flex-col items-center justify-center animate-fadeIn">
                    <Trophy className="w-32 h-32 text-yellow-400 mb-8 animate-bounce" />
                    <h2 className="text-5xl font-black text-white mb-4 uppercase">{winner} Wins!</h2>
                    <button onClick={() => router.push('/game')} className="px-8 py-3 bg-white text-black font-bold rounded-full hover:scale-105 transition-transform">
                        Back to Menu
                    </button>
                </div>
            )}

            <style jsx global>{`
                .grid-cols-15 { grid-template-columns: repeat(15, minmax(0, 1fr)); }
                .grid-rows-15 { grid-template-rows: repeat(15, minmax(0, 1fr)); }
            `}</style>
        </div>
    );
}