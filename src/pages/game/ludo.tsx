import React, { useState, useEffect, useRef } from 'react';
import Head from 'next/head';
import { useRouter } from 'next/router';
import { useAccount } from 'wagmi';
import { ArrowLeft, Dice5, Trophy, Skull, Home, Volume2, VolumeX } from 'lucide-react';
import { Toaster, toast } from 'react-hot-toast';
import { submitGameScore } from '@/lib/backendApi';
import { playSound } from '@/utils/sound';

// --- COORDINATE MAPPING ---

type PlayerColor = 'blue' | 'red' | 'green' | 'yellow';

const PATH_OFFSET: Record<PlayerColor, number> = {
    blue: 0,
    red: 13,
    green: 26,
    yellow: 39
};

// Safe zones (Star positions)
const SAFE_ZONES = [0, 8, 13, 21, 26, 34, 39, 47];

// Board Path Coordinates (15x15 Grid)
// Normalized 0-51 loop path (Star at 8,21,34,47 are safe globes? Check offsets)
// Standard Ludo Path: 52 cells.
const MAIN_PATH = [
    // Q1 (Blue Start Area -> Top)
    { r: 6, c: 1 }, { r: 6, c: 2 }, { r: 6, c: 3 }, { r: 6, c: 4 }, { r: 6, c: 5 }, // 0-4
    { r: 5, c: 6 }, { r: 4, c: 6 }, { r: 3, c: 6 }, { r: 2, c: 6 }, { r: 1, c: 6 }, { r: 0, c: 6 }, // 5-10
    { r: 0, c: 7 }, { r: 0, c: 8 }, // 11-12 (Top Turn)

    // Q2 (Red Start Area -> Right)
    { r: 1, c: 8 }, { r: 2, c: 8 }, { r: 3, c: 8 }, { r: 4, c: 8 }, { r: 5, c: 8 }, // 13-17
    { r: 6, c: 9 }, { r: 6, c: 10 }, { r: 6, c: 11 }, { r: 6, c: 12 }, { r: 6, c: 13 }, { r: 6, c: 14 }, // 18-23
    { r: 7, c: 14 }, { r: 8, c: 14 }, // 24-25 (Right Turn)

    // Q3 (Green Start Area -> Bottom)
    { r: 8, c: 13 }, { r: 8, c: 12 }, { r: 8, c: 11 }, { r: 8, c: 10 }, { r: 8, c: 9 }, // 26-30
    { r: 9, c: 8 }, { r: 10, c: 8 }, { r: 11, c: 8 }, { r: 12, c: 8 }, { r: 13, c: 8 }, { r: 14, c: 8 }, // 31-36
    { r: 14, c: 7 }, { r: 14, c: 6 }, // 37-38 (Bot Turn)

    // Q4 (Yellow Start Area -> Left)
    { r: 13, c: 6 }, { r: 12, c: 6 }, { r: 11, c: 6 }, { r: 10, c: 6 }, { r: 9, c: 6 }, // 39-43
    { r: 8, c: 5 }, { r: 8, c: 4 }, { r: 8, c: 3 }, { r: 8, c: 2 }, { r: 8, c: 1 }, { r: 8, c: 0 }, // 44-49
    { r: 7, c: 0 }, { r: 6, c: 0 } // 50-51 (Left Turn)
];

const HOME_RUNS = {
    blue: [{ r: 7, c: 1 }, { r: 7, c: 2 }, { r: 7, c: 3 }, { r: 7, c: 4 }, { r: 7, c: 5 }, { r: 7, c: 6 }], // Target (7,7)
    red: [{ r: 1, c: 7 }, { r: 2, c: 7 }, { r: 3, c: 7 }, { r: 4, c: 7 }, { r: 5, c: 7 }, { r: 6, c: 7 }],
    green: [{ r: 7, c: 13 }, { r: 7, c: 12 }, { r: 7, c: 11 }, { r: 7, c: 10 }, { r: 7, c: 9 }, { r: 7, c: 8 }],
    yellow: [{ r: 13, c: 7 }, { r: 12, c: 7 }, { r: 11, c: 7 }, { r: 10, c: 7 }, { r: 9, c: 7 }, { r: 8, c: 7 }]
};

// Bases
const BASES = {
    blue: [{ r: 2, c: 2 }, { r: 2, c: 3 }, { r: 3, c: 2 }, { r: 3, c: 3 }],
    red: [{ r: 2, c: 11 }, { r: 2, c: 12 }, { r: 3, c: 11 }, { r: 3, c: 12 }],
    green: [{ r: 11, c: 11 }, { r: 11, c: 12 }, { r: 12, c: 11 }, { r: 12, c: 12 }],
    yellow: [{ r: 11, c: 2 }, { r: 11, c: 3 }, { r: 12, c: 2 }, { r: 12, c: 3 }]
};

type GameState = {
    players: Record<PlayerColor, number[]>, // -1 = Base, 0-51 = Path, 52-57 = Home Run
    turn: PlayerColor,
    dice: number,
    canRoll: boolean,
    waitingForMove: boolean
};

const INITIAL_STATE: GameState = {
    players: {
        blue: [-1, -1, -1, -1],
        red: [-1, -1, -1, -1],
        green: [-1, -1, -1, -1],
        yellow: [-1, -1, -1, -1]
    },
    turn: 'blue',
    dice: 0,
    canRoll: true,
    waitingForMove: false
};

const LudoGame = () => {
    const router = useRouter();
    const { address } = useAccount();

    const [gameState, setGameState] = useState<GameState>(INITIAL_STATE);
    const [winner, setWinner] = useState<PlayerColor | null>(null);
    const [rolling, setRolling] = useState(false);
    const [soundEnabled, setSoundEnabled] = useState(true);

    useEffect(() => {
        // Init
    }, []);

    const playFx = (type: 'move' | 'capture' | 'dice' | 'win') => {
        if (soundEnabled) playSound(type);
    };

    const getCoordinates = (color: PlayerColor, tokenIndex: number, pos: number) => {
        if (pos === -1) {
            return BASES[color][tokenIndex];
        }
        if (pos >= 52) {
            // Home run
            const localPos = pos - 52;
            // Valid limit check
            if (localPos >= 0 && localPos < 6) return HOME_RUNS[color][localPos];
            return { r: 7, c: 7 }; // Reached center
        }

        // Path
        const offset = PATH_OFFSET[color];
        const actualIndex = (pos + offset) % 52;
        return MAIN_PATH[actualIndex];
    };

    const rollDice = () => {
        if (!gameState.canRoll || rolling || winner) return;

        playFx('dice');
        setRolling(true);
        let count = 0;
        const interval = setInterval(() => {
            setGameState(prev => ({ ...prev, dice: Math.floor(Math.random() * 6) + 1 }));
            count++;
            if (count > 8) {
                clearInterval(interval);
                setRolling(false);
                const finalRoll = Math.floor(Math.random() * 6) + 1;
                finishRoll(finalRoll);
            }
        }, 50);
    };

    const finishRoll = (roll: number) => {
        // Auto-move check: Does the player have any valid moves?
        const currentPlayer = gameState.players[gameState.turn];
        const hasValidMove = currentPlayer.some(pos => isValidMove(pos, roll));

        if (!hasValidMove) {
            setGameState(prev => ({ ...prev, dice: roll, canRoll: false, waitingForMove: false }));
            setTimeout(nextTurn, 1000);
        } else {
            setGameState(prev => ({ ...prev, dice: roll, canRoll: false, waitingForMove: true }));
            // If CPU (Yellow)
            if (gameState.turn === 'yellow') {
                setTimeout(() => cpuMove(roll), 1000);
            }
        }
    };

    const isValidMove = (currentPos: number, roll: number) => {
        if (currentPos === -1) return roll === 6;
        if (currentPos + roll > 57) return false; // Overshoot
        return true;
    };

    const moveLock = useRef(false);

    const handleTokenClick = (color: PlayerColor, index: number) => {
        if (winner || color !== gameState.turn || !gameState.waitingForMove) return;
        if (color !== 'blue') return; // Only Player (Blue) can interact

        // Prevent double-click / race condition
        if (moveLock.current) return;

        const currentPos = gameState.players[color][index];
        if (isValidMove(currentPos, gameState.dice)) {
            moveLock.current = true;
            performMove(color, index, gameState.dice);
            // Lock stays true until nextTurn or completion
        }
    };

    const performMove = (player: PlayerColor, index: number, roll: number) => {
        setGameState(prev => {
            // Guard
            if (!prev.waitingForMove) return prev;

            const newPlayers = { ...prev.players };
            const currentPos = newPlayers[player][index];
            let newPos = currentPos;

            if (currentPos === -1) newPos = 0; // Exit base
            else newPos += roll;

            // Debug Toast
            toast(`Debug: Pos ${currentPos} + Roll ${roll} = ${newPos}`, { icon: '🐛' });

            newPlayers[player][index] = newPos;

            // Capture Logic
            let captured = false;
            const myOffset = PATH_OFFSET[player];
            const myGlobal = (newPos + myOffset) % 52;
            const isSafe = SAFE_ZONES.includes(myGlobal);

            if (newPos < 52 && !isSafe) {
                (['blue', 'red', 'green', 'yellow'] as PlayerColor[]).forEach(opp => {
                    if (opp === player) return;
                    const oppOffset = PATH_OFFSET[opp];
                    newPlayers[opp] = newPlayers[opp].map(p => {
                        if (p >= 0 && p < 52) {
                            const oppGlobal = (p + oppOffset) % 52;
                            if (oppGlobal === myGlobal) {
                                captured = true;
                                return -1; // Send back to base
                            }
                        }
                        return p;
                    });
                });
            }

            if (captured) playFx('capture');
            else playFx('move');

            // Win Condition
            const allHome = newPlayers[player].every(p => p >= 57);
            if (allHome) {
                handleWin(player);
                return { ...prev, players: newPlayers, waitingForMove: false };
            }

            // NEXT TURN LOGIC (Atomic update)
            if (roll !== 6) {
                // Must wait delay before next turn? 
                // We can't schedule nextTurn inside reducer easily without side effects.
                // But we can set state here, and use Effect to trigger CPU.
                // Or just keep the timeout outside?
                // The issue is 'dice' logic.
                // If we don't reset dice here, user clicks again.
                // So we MUST reset dice/waiting flags inside this update.

                // If 6, we get another turn.
                // If not 6, we are done.
                // But performMove is called -> State Update.
                // Timeout -> nextTurn().
                // nextTurn sets turn to next.

                // Block interaction immediately
                return { ...prev, players: newPlayers, waitingForMove: false, canRoll: false };
            } else {
                // Roll again: Reset dice to 0 so we can't click token again with same 6.
                return { ...prev, players: newPlayers, waitingForMove: false, canRoll: true, dice: 0 };
            }
        });

        // Side Effects (Timeouts)
        if (roll !== 6) setTimeout(nextTurn, 500);
        else {
            moveLock.current = false; // Release lock for next roll
            if (player === 'yellow') setTimeout(rollDice, 1000);
        }
    };

    const handleWin = async (player: PlayerColor) => {
        // ... (Keep existing handleWin logic, just start slice after)
        setWinner(player);
        playFx('win');
        if (player === 'blue' && address) {
            await submitGameScore({
                player_wallet: address,
                score: 2000,
                sport: "ludo",
                game_type: "ludo",
                battleId: router.query.battleId as string
            });
            toast.success("VICTORY!", { icon: "🏆" });
        } else {
            toast("CPU WINS!", { icon: "💀" });
        }
    };

    const nextTurn = () => {
        setGameState(prev => {
            const nextP = prev.turn === 'blue' ? 'yellow' : 'blue';
            return {
                ...prev,
                turn: nextP,
                dice: 0,
                canRoll: true,
                waitingForMove: false
            };
        });
        moveLock.current = false; // Release lock
    };


    // Effect to trigger CPU turn
    useEffect(() => {
        if (!gameState.waitingForMove && gameState.turn === 'yellow' && gameState.canRoll && !rolling && !winner) {
            setTimeout(rollDice, 1000);
        }
    }, [gameState.turn, gameState.waitingForMove, gameState.canRoll, rolling, winner]);


    // --- ADVANCED CPU AI (Hardcore) ---
    const cpuMove = (roll: number) => {
        const tokens = gameState.players.yellow;
        const validIndices = tokens.map((t, i) => isValidMove(t, roll) ? i : -1).filter(i => i !== -1);

        if (validIndices.length === 0) return;

        // Hardcore Heuristic Scoring
        let bestMoveIdx = validIndices[0];
        let bestScore = -Infinity;

        validIndices.forEach(idx => {
            const currentPos = tokens[idx];
            let newPos = currentPos === -1 ? 0 : currentPos + roll;
            let moveScore = 0;

            const myOffset = PATH_OFFSET['yellow'];
            const myGlobal = (newPos + myOffset) % 52;
            const isSafe = SAFE_ZONES.includes(myGlobal);

            // 1. Kill
            if (newPos < 52 && !isSafe) {
                (['blue'] as PlayerColor[]).forEach(opp => {
                    const oppOffset = PATH_OFFSET[opp];
                    gameState.players[opp].forEach(oppPos => {
                        if (oppPos >= 0 && oppPos < 52) {
                            const oppGlobal = (oppPos + oppOffset) % 52;
                            if (oppGlobal === myGlobal) moveScore += 1000;
                        }
                    });
                });
            }

            // 2. Win
            if (newPos === 57) moveScore += 800;
            // 3. Safe
            if (isSafe) moveScore += 200;
            // 4. Exit Base
            if (currentPos === -1) moveScore += 150;
            // 5. Advance
            moveScore += newPos;

            // Random jitter
            moveScore += Math.random() * 10;

            if (moveScore > bestScore) {
                bestScore = moveScore;
                bestMoveIdx = idx;
            }
        });

        performMove('yellow', bestMoveIdx, roll);
    };


    return (
        <div className="min-h-screen bg-[#1a1c2e] flex flex-col items-center justify-center p-4">
            <Head><title>Ludo Royale</title></Head>
            <Toaster />

            {/* Header */}
            <div className="w-full max-w-lg mb-6 flex justify-between items-center text-white">
                <button
                    onClick={() => router.push('/game')} // Explicit return
                    className="p-3 bg-white/10 rounded-full hover:bg-white/20 transition-all">
                    <ArrowLeft />
                </button>
                <div className="font-bold text-2xl tracking-wider uppercase flex items-center gap-2">
                    Ludo <span className="text-yellow-400">Royale</span>
                </div>
                <button
                    onClick={() => setSoundEnabled(!soundEnabled)}
                    className="p-3 bg-white/10 rounded-full hover:bg-white/20 transition-all"
                >
                    {soundEnabled ? <Volume2 /> : <VolumeX className="text-red-400" />}
                </button>
            </div>

            {/* Turn Indicator */}
            <div className="mb-4 flex items-center gap-4">
                <div className={`px-6 py-2 rounded-full font-bold transition-all ${gameState.turn === 'blue' ? 'bg-blue-600 scale-110 shadow-lg ring-2 ring-white' : 'bg-white/10 text-white/50'}`}>
                    YOU
                </div>
                <div className="text-white/20 font-black">VS</div>
                <div className={`px-6 py-2 rounded-full font-bold transition-all ${gameState.turn === 'yellow' ? 'bg-yellow-500 text-black scale-110 shadow-lg ring-2 ring-white' : 'bg-white/10 text-white/50'}`}>
                    CPU
                </div>
            </div>

            {/* Board */}
            <div className="relative w-full max-w-[500px] aspect-square bg-white border-8 border-gray-800 rounded-xl shadow-2xl overflow-hidden">

                {/* Bases */}
                <div className="absolute top-0 left-0 w-[40%] h-[40%] bg-red-100 border-2 border-gray-800 p-4">
                    <div className="w-full h-full bg-red-500 rounded-xl relative">
                        {/* Decor tokens */}
                        <div className="absolute top-2 left-2 w-4 h-4 bg-white rounded-full"></div>
                        <div className="absolute top-2 right-2 w-4 h-4 bg-white rounded-full"></div>
                        <div className="absolute bottom-2 left-2 w-4 h-4 bg-white rounded-full"></div>
                        <div className="absolute bottom-2 right-2 w-4 h-4 bg-white rounded-full"></div>
                    </div>
                </div>
                <div className="absolute top-0 right-0 w-[40%] h-[40%] bg-green-100 border-2 border-gray-800 p-4">
                    <div className="w-full h-full bg-green-500 rounded-xl relative">
                        <div className="absolute top-2 left-2 w-4 h-4 bg-white rounded-full"></div>
                        <div className="absolute top-2 right-2 w-4 h-4 bg-white rounded-full"></div>
                        <div className="absolute bottom-2 left-2 w-4 h-4 bg-white rounded-full"></div>
                        <div className="absolute bottom-2 right-2 w-4 h-4 bg-white rounded-full"></div>
                    </div>
                </div>
                <div className="absolute bottom-0 right-0 w-[40%] h-[40%] bg-yellow-100 border-2 border-gray-800 p-4">
                    <div className="w-full h-full bg-yellow-500 rounded-xl relative">
                        <div className="absolute top-2 left-2 w-4 h-4 bg-white rounded-full"></div>
                        <div className="absolute top-2 right-2 w-4 h-4 bg-white rounded-full"></div>
                        <div className="absolute bottom-2 left-2 w-4 h-4 bg-white rounded-full"></div>
                        <div className="absolute bottom-2 right-2 w-4 h-4 bg-white rounded-full"></div>
                    </div>
                </div>
                <div className="absolute bottom-0 left-0 w-[40%] h-[40%] bg-blue-100 border-2 border-gray-800 p-4">
                    <div className="w-full h-full bg-blue-500 rounded-xl relative">
                        <div className="absolute top-2 left-2 w-4 h-4 bg-white rounded-full"></div>
                        <div className="absolute top-2 right-2 w-4 h-4 bg-white rounded-full"></div>
                        <div className="absolute bottom-2 left-2 w-4 h-4 bg-white rounded-full"></div>
                        <div className="absolute bottom-2 right-2 w-4 h-4 bg-white rounded-full"></div>
                    </div>
                </div>

                {/* Center */}
                <div className="absolute top-[40%] left-[40%] w-[20%] h-[20%] bg-gradient-to-br from-gray-100 to-gray-300 border-2 border-gray-800 flex items-center justify-center z-10">
                    <Trophy className="text-yellow-600 w-8 h-8 drop-shadow-sm" />
                </div>

                {/* Grid Cells */}
                {MAIN_PATH.map((pos, i) => {
                    const isSafe = SAFE_ZONES.includes(i);
                    return (
                        <div
                            key={`path-${i}`}
                            style={{
                                position: 'absolute',
                                left: `${(pos.c / 15) * 100}%`,
                                top: `${(pos.r / 15) * 100}%`,
                                width: `${100 / 15}%`,
                                height: `${100 / 15}%`,
                            }}
                            className={`border-[0.5px] border-black/10 flex items-center justify-center ${isSafe ? 'bg-gray-200' : 'bg-white'}`}
                        >
                            {/* Debug Index: Visible to verify path matches logic */}
                            <span className="text-[6px] text-gray-400 absolute bottom-0 right-0">{i}</span>
                            {isSafe && <span className="text-gray-400 text-[10px]">★</span>}
                        </div>
                    );
                })}

                {/* Home Run Paths */}
                {Object.entries(HOME_RUNS).map(([c, path]) => (
                    path.map((pos, i) => (
                        <div
                            key={`home-${c}-${i}`}
                            style={{
                                position: 'absolute',
                                left: `${(pos.c / 15) * 100}%`,
                                top: `${(pos.r / 15) * 100}%`,
                                width: `${100 / 15}%`,
                                height: `${100 / 15}%`,
                            }}
                            className={`border-[0.5px] border-black/10 ${c === 'red' ? 'bg-red-500' :
                                c === 'green' ? 'bg-green-500' :
                                    c === 'yellow' ? 'bg-yellow-500' : 'bg-blue-500'
                                }`}
                        />
                    ))
                ))}

                {/* Active Tokens */}
                {(['blue', 'yellow'] as PlayerColor[]).map(color => (
                    gameState.players[color].map((pos, i) => {
                        const coords = getCoordinates(color, i, pos);
                        // Stack offset? Simple small random or fixed offset if same pos?
                        // Let's rely on z-index and slight border
                        return (
                            <div
                                key={`${color}-${i}`}
                                onClick={() => handleTokenClick(color, i)}
                                style={{
                                    position: 'absolute',
                                    left: `${(coords.c / 15) * 100}%`,
                                    top: `${(coords.r / 15) * 100}%`,
                                    width: `${100 / 15}%`,
                                    height: `${100 / 15}%`,
                                    padding: '2px',
                                    zIndex: 20 + i,
                                    cursor: (color === 'blue' && isValidMove(pos, gameState.dice) && gameState.waitingForMove && gameState.turn === 'blue') ? 'pointer' : 'default'
                                }}
                            >
                                <div className={`w-full h-full rounded-full border-2 border-white shadow-md flex items-center justify-center text-[8px] text-white font-bold
                                    ${color === 'blue' ? 'bg-blue-600' : 'bg-yellow-500 text-black'}
                                    ${(color === 'blue' && isValidMove(pos, gameState.dice) && gameState.waitingForMove && gameState.turn === 'blue') ? 'animate-bounce ring-2 ring-white' : ''}
                                `}>

                                </div>
                            </div>
                        );
                    })
                ))}

            </div>

            {/* Controls */}
            <div className="mt-8 flex flex-col items-center">
                <button
                    disabled={!gameState.canRoll || winner !== null}
                    onClick={rollDice}
                    className={`
                        w-20 h-20 rounded-2xl flex items-center justify-center text-4xl shadow-xl transition-all
                        ${!gameState.canRoll ? 'bg-gray-700 opacity-50 cursor-not-allowed' : 'bg-gradient-to-br from-blue-500 to-indigo-600 hover:scale-105 active:scale-95 cursor-pointer ring-4 ring-blue-500/30'}
                    `}
                >
                    {rolling ? <Dice5 className="animate-spin" /> : gameState.dice || <Dice5 />}
                </button>
                <div className="mt-2 text-white/50 text-sm font-medium uppercase tracking-widest">
                    {rolling ? 'Rolling...' : gameState.dice ? `Rolled: ${gameState.dice}` : 'Roll Dice'}
                </div>
            </div>

            {winner && (
                <div className="fixed inset-0 bg-black/80 flex items-center justify-center z-50 animate-fadeIn">
                    <div className="bg-[#1e1e1e] p-8 rounded-2xl text-center border border-white/10">
                        <Trophy className="w-20 h-20 text-yellow-400 mx-auto mb-4" />
                        <h2 className="text-3xl font-black text-white mb-2">{winner === 'blue' ? 'YOU WIN!' : 'CPU WINS!'}</h2>
                        <p className="text-white/50 mb-6">Score: {winner === 'blue' ? 2000 : 0}</p>
                        <button onClick={() => router.push('/game')} className="px-8 py-3 bg-blue-600 rounded-full text-white font-bold hover:bg-blue-500 transition-all">
                            Exit to Menu
                        </button>
                    </div>
                </div>
            )}

        </div>
    );
};

export default LudoGame;
