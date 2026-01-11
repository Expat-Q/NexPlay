import React, { useState, useEffect, useRef } from 'react';
import Head from 'next/head';
import { useRouter } from 'next/router';
import { useAccount } from 'wagmi';
import { ArrowLeft, Dice5, Trophy, User, Cpu, ShieldAlert, BadgeCheck } from 'lucide-react';
import { Toaster, toast } from 'react-hot-toast';
import { submitGameScore } from '@/lib/backendApi';

// --- COORDINATE MAPPING ---

// Main Path (52 Steps) - Starts from Red's Exit (6,1) and goes clockwise
// Visual Grid is 15x15 (0-14, 0-14)
const MAIN_PATH = [
    // Red Arm Bottom (Rightwards)
    { r: 6, c: 1 }, { r: 6, c: 2 }, { r: 6, c: 3 }, { r: 6, c: 4 }, { r: 6, c: 5 },
    // Top Arm Left (Upwards)
    { r: 5, c: 6 }, { r: 4, c: 6 }, { r: 3, c: 6 }, { r: 2, c: 6 }, { r: 1, c: 6 }, { r: 0, c: 6 },
    // Top Middle (Rightwards)
    { r: 0, c: 7 }, { r: 0, c: 8 },
    // Top Arm Right (Downwards)
    { r: 1, c: 8 }, { r: 2, c: 8 }, { r: 3, c: 8 }, { r: 4, c: 8 }, { r: 5, c: 8 },
    // Green Arm Top (Rightwards)
    { r: 6, c: 9 }, { r: 6, c: 10 }, { r: 6, c: 11 }, { r: 6, c: 12 }, { r: 6, c: 13 }, { r: 6, c: 14 },
    // Right Middle (Downwards)
    { r: 7, c: 14 }, { r: 8, c: 14 },
    // Yellow Arm Top (Leftwards)
    { r: 8, c: 13 }, { r: 8, c: 12 }, { r: 8, c: 11 }, { r: 8, c: 10 }, { r: 8, c: 9 },
    // Bottom Arm Right (Downwards)
    { r: 9, c: 8 }, { r: 10, c: 8 }, { r: 11, c: 8 }, { r: 12, c: 8 }, { r: 13, c: 8 }, { r: 14, c: 8 },
    // Bottom Middle (Leftwards)
    { r: 14, c: 7 }, { r: 14, c: 6 },
    // Bottom Arm Left (Upwards)
    { r: 13, c: 6 }, { r: 12, c: 6 }, { r: 11, c: 6 }, { r: 10, c: 6 }, { r: 9, c: 6 },
    // Blue Arm Bottom (Leftwards)
    { r: 8, c: 5 }, { r: 8, c: 4 }, { r: 8, c: 3 }, { r: 8, c: 2 }, { r: 8, c: 1 }, { r: 8, c: 0 },
    // Left Middle (Upwards)
    { r: 7, c: 0 }, { r: 6, c: 0 }
];

// Home Runs (5 steps leading to center)
const HOME_RUNS = {
    red: [{ r: 7, c: 1 }, { r: 7, c: 2 }, { r: 7, c: 3 }, { r: 7, c: 4 }, { r: 7, c: 5 }],
    green: [{ r: 1, c: 7 }, { r: 2, c: 7 }, { r: 3, c: 7 }, { r: 4, c: 7 }, { r: 5, c: 7 }],
    yellow: [{ r: 7, c: 13 }, { r: 7, c: 12 }, { r: 7, c: 11 }, { r: 7, c: 10 }, { r: 7, c: 9 }],
    blue: [{ r: 13, c: 7 }, { r: 12, c: 7 }, { r: 11, c: 7 }, { r: 10, c: 7 }, { r: 9, c: 7 }]
};

// Base Positions (Where tokens sit initially)
const BASE_POS = {
    red: [{ r: 2, c: 2 }, { r: 2, c: 3 }, { r: 3, c: 2 }, { r: 3, c: 3 }],
    green: [{ r: 2, c: 11 }, { r: 2, c: 12 }, { r: 3, c: 11 }, { r: 3, c: 12 }],
    yellow: [{ r: 11, c: 11 }, { r: 11, c: 12 }, { r: 12, c: 11 }, { r: 12, c: 12 }],
    blue: [{ r: 11, c: 2 }, { r: 11, c: 3 }, { r: 12, c: 2 }, { r: 12, c: 3 }]
};

const SAFE_ZONES = [0, 8, 13, 21, 26, 34, 39, 47]; // Indices on MAIN_PATH that are globes (Safe)

// Offsets for each color on MAIN_PATH
const PATH_OFFSET = {
    red: 0,
    green: 13,
    yellow: 26,
    blue: 39
};

type PlayerColor = 'red' | 'green' | 'yellow' | 'blue';
type TokenState = -1 | number; // -1 = Base, 0-51 = Path, 52-56 = Home, 57 = Goal

interface GameState {
    players: {
        [key in PlayerColor]: TokenState[]; // 4 tokens per player
    };
    turn: PlayerColor;
    dice: number;
    canRoll: boolean;
    waitingForMove: boolean;
}

const LudoGame = () => {
    const router = useRouter();
    const { address } = useAccount();

    const [gameState, setGameState] = useState<GameState>({
        players: {
            red: [-1, -1, -1, -1],
            green: [-1, -1, -1, -1], // Disabled/CPU
            yellow: [-1, -1, -1, -1], // CPU
            blue: [-1, -1, -1, -1] // Player
        },
        turn: 'blue', // Player starts? Let's say Blue is Player.
        dice: 0,
        canRoll: true,
        waitingForMove: false
    });

    const [winner, setWinner] = useState<PlayerColor | null>(null);
    const [rolling, setRolling] = useState(false);
    const [lastRoll, setLastRoll] = useState(0);

    // Helpers
    const getCoordinates = (color: PlayerColor, tokenIdx: number, stateVal: number) => {
        if (stateVal === -1) return BASE_POS[color][tokenIdx];
        if (stateVal === 57) return { r: 7, c: 7 }; // Goal

        if (stateVal >= 52) {
            // Home Run
            const idx = stateVal - 52;
            if (idx < 5) return HOME_RUNS[color][idx];
            return { r: 7, c: 7 };
        }

        // Main Path
        const offset = PATH_OFFSET[color];
        const globalIdx = (stateVal + offset) % 52;
        return MAIN_PATH[globalIdx];
    }

    const handleGameEnd = async (finalScore: number) => {
        try {
            if (address && router.query.battleId) {
                await submitGameScore({
                    player_wallet: address,
                    score: finalScore,
                    sport: "ludo",
                    game_type: "ludo",
                    battleId: router.query.battleId as string
                });
                toast.success("Score Submitted!");
            }
        } catch (e) { console.error(e); }
    };

    const rollDice = () => {
        if (!gameState.canRoll || rolling || winner) return;

        setRolling(true);
        let val = 1;
        const interval = setInterval(() => {
            val = Math.floor(Math.random() * 6) + 1;
            setLastRoll(val);
        }, 100);

        setTimeout(() => {
            clearInterval(interval);
            setRolling(false);
            const final = Math.floor(Math.random() * 6) + 1;
            setLastRoll(final);

            // Logic
            setGameState(prev => ({
                ...prev,
                dice: final,
                canRoll: false,
                waitingForMove: true
            }));

            checkMoves(final);
        }, 800);
    };

    const checkMoves = (roll: number) => {
        /*
            Check if current player has any valid moves.
            - If roll is 6: Can exit base (-1 -> 0).
            - If token on path: Can move (pos + roll).
            - Must not overshoot 57.
        */
        const currentTokens = gameState.players[gameState.turn];
        const hasValidMove = currentTokens.some(t => isValidMove(t, roll));

        if (!hasValidMove) {
            toast('No moves!', { icon: '🚫' });
            setTimeout(nextTurn, 1000);
        } else {
            // If CPU ('yellow'), Auto-Move
            if (gameState.turn === 'yellow') {
                setTimeout(() => cpuMove(roll), 1000);
            }
        }
    };

    const isValidMove = (pos: number, roll: number) => {
        if (pos === -1) return roll === 6;
        if (pos === 57) return false; // Already done
        return (pos + roll) <= 57;
    };

    const handleTokenClick = (color: PlayerColor, tokenIdx: number) => {
        if (gameState.turn !== color || !gameState.waitingForMove || color !== 'blue') return; // Only Blue is human

        const pos = gameState.players[color][tokenIdx];
        if (isValidMove(pos, gameState.dice)) {
            performMove(color, tokenIdx, gameState.dice);
        } else {
            toast.error("Invalid move!");
        }
    };

    const performMove = (color: PlayerColor, tokenIdx: number, roll: number) => {
        setGameState(prev => {
            const newPlayers = { ...prev.players };
            const tokens = [...newPlayers[color]];
            const currentPos = tokens[tokenIdx];

            let newPos = currentPos;
            if (currentPos === -1 && roll === 6) {
                newPos = 0; // Start
            } else {
                newPos = currentPos + roll;
            }

            tokens[tokenIdx] = newPos;
            newPlayers[color] = tokens;

            // Check Capture (Kill)
            if (newPos < 52) {
                const myOffset = PATH_OFFSET[color];
                const myGlobal = (newPos + myOffset) % 52;

                if (!SAFE_ZONES.includes(myGlobal)) {
                    (['red', 'green', 'yellow', 'blue'] as PlayerColor[]).forEach(oppColor => {
                        if (oppColor === color) return;
                        const oppOffset = PATH_OFFSET[oppColor];

                        newPlayers[oppColor] = newPlayers[oppColor].map(oppPos => {
                            if (oppPos >= 0 && oppPos < 52) {
                                const oppGlobal = (oppPos + oppOffset) % 52;
                                if (oppGlobal === myGlobal) {
                                    toast(`Captured ${oppColor}!`, { icon: '⚔️' });
                                    return -1;
                                }
                            }
                            return oppPos;
                        });
                    });
                }
            }

            // Check Win Condition
            if (tokens.every(t => t === 57)) {
                setWinner(color);
                handleGameEnd(color === 'blue' ? 1000 : 100);
            }

            return {
                ...prev,
                players: newPlayers,
                waitingForMove: false
            };
        });

        // Loop turn if 6 rolled
        if (roll === 6 && !winner) {
            toast('Roll again!', { icon: '🎲' });
            setGameState(prev => ({ ...prev, canRoll: true, dice: 0 }));
            if (gameState.turn === 'yellow') setTimeout(rollDice, 1500); // CPU Chain
        } else {
            setTimeout(nextTurn, 1000);
        }
    };

    const cpuMove = (roll: number) => {
        const tokens = gameState.players.yellow;
        let bestMoveIdx = -1;

        const validIndices = tokens.map((t, i) => isValidMove(t, roll) ? i : -1).filter(i => i !== -1);

        if (validIndices.length > 0) {
            bestMoveIdx = validIndices[Math.floor(Math.random() * validIndices.length)];
            performMove('yellow', bestMoveIdx, roll);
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

        // Trigger CPU if needed
        if (gameState.turn === 'blue') {
            // Switched to Yellow in state
        }
    };

    // Effect to trigger CPU roll
    useEffect(() => {
        if (gameState.turn === 'yellow' && gameState.canRoll && !winner && !rolling) {
            setTimeout(rollDice, 1500);
        }
    }, [gameState.turn, gameState.canRoll, winner, rolling]);


    // -- RENDER UTILS --
    const renderBoard = () => {
        return (
            <div className="relative w-full max-w-[500px] aspect-square bg-[#f8f9fa] border-4 border-gray-800 shadow-2xl rounded-xl overflow-hidden">
                {/* Bases with Gradients */}
                <div className="absolute top-0 left-0 w-[40%] h-[40%] bg-gradient-to-br from-red-500 to-red-700 border-2 border-gray-800 flex items-center justify-center p-[8%]">
                    <div className="bg-white/90 w-full h-full rounded-2xl shadow-inner flex items-center justify-center">
                        <div className="grid grid-cols-2 gap-2">
                            <div className="w-4 h-4 rounded-full bg-red-200 border border-red-400"></div>
                            <div className="w-4 h-4 rounded-full bg-red-200 border border-red-400"></div>
                            <div className="w-4 h-4 rounded-full bg-red-200 border border-red-400"></div>
                            <div className="w-4 h-4 rounded-full bg-red-200 border border-red-400"></div>
                        </div>
                    </div>
                </div>
                <div className="absolute top-0 right-0 w-[40%] h-[40%] bg-gradient-to-bl from-green-500 to-green-700 border-2 border-gray-800 flex items-center justify-center p-[8%]">
                    <div className="bg-white/90 w-full h-full rounded-2xl shadow-inner flex items-center justify-center">
                        <div className="grid grid-cols-2 gap-2">
                            <div className="w-4 h-4 rounded-full bg-green-200 border border-green-400"></div>
                            <div className="w-4 h-4 rounded-full bg-green-200 border border-green-400"></div>
                            <div className="w-4 h-4 rounded-full bg-green-200 border border-green-400"></div>
                            <div className="w-4 h-4 rounded-full bg-green-200 border border-green-400"></div>
                        </div>
                    </div>
                </div>
                <div className="absolute bottom-0 left-0 w-[40%] h-[40%] bg-gradient-to-tr from-blue-500 to-blue-700 border-2 border-gray-800 flex items-center justify-center p-[8%]">
                    <div className="bg-white/90 w-full h-full rounded-2xl shadow-inner flex items-center justify-center">
                        <div className="grid grid-cols-2 gap-2">
                            <div className="w-4 h-4 rounded-full bg-blue-200 border border-blue-400"></div>
                            <div className="w-4 h-4 rounded-full bg-blue-200 border border-blue-400"></div>
                            <div className="w-4 h-4 rounded-full bg-blue-200 border border-blue-400"></div>
                            <div className="w-4 h-4 rounded-full bg-blue-200 border border-blue-400"></div>
                        </div>
                    </div>
                </div>
                <div className="absolute bottom-0 right-0 w-[40%] h-[40%] bg-gradient-to-tl from-yellow-400 to-yellow-600 border-2 border-gray-800 flex items-center justify-center p-[8%]">
                    <div className="bg-white/90 w-full h-full rounded-2xl shadow-inner flex items-center justify-center">
                        <div className="grid grid-cols-2 gap-2">
                            <div className="w-4 h-4 rounded-full bg-yellow-200 border border-yellow-400"></div>
                            <div className="w-4 h-4 rounded-full bg-yellow-200 border border-yellow-400"></div>
                            <div className="w-4 h-4 rounded-full bg-yellow-200 border border-yellow-400"></div>
                            <div className="w-4 h-4 rounded-full bg-yellow-200 border border-yellow-400"></div>
                        </div>
                    </div>
                </div>

                {/* Center Home */}
                <div className="absolute top-[40%] left-[40%] w-[20%] h-[20%] bg-gray-100 border-2 border-gray-800 z-10 shadow-lg overflow-hidden">
                    <div className="absolute inset-0 grid grid-cols-2 grid-rows-2">
                        <div className="bg-red-500"></div>
                        <div className="bg-green-500"></div>
                        <div className="bg-blue-500"></div>
                        <div className="bg-yellow-500"></div>
                    </div>
                    <div className="absolute inset-0 flex items-center justify-center z-20">
                        <Trophy className="text-white w-1/2 h-1/2 drop-shadow-md" />
                    </div>
                    {/* Triangles for paths */}
                    <div className="absolute top-0 left-1/2 -translate-x-1/2 w-0 h-0 border-l-[10px] border-l-transparent border-r-[10px] border-r-transparent border-t-[10px] border-t-white/30"></div>
                    <div className="absolute bottom-0 left-1/2 -translate-x-1/2 w-0 h-0 border-l-[10px] border-l-transparent border-r-[10px] border-r-transparent border-b-[10px] border-b-white/30"></div>
                    <div className="absolute left-0 top-1/2 -translate-y-1/2 w-0 h-0 border-t-[10px] border-t-transparent border-b-[10px] border-b-transparent border-l-[10px] border-l-white/30"></div>
                    <div className="absolute right-0 top-1/2 -translate-y-1/2 w-0 h-0 border-t-[10px] border-t-transparent border-b-[10px] border-b-transparent border-r-[10px] border-r-white/30"></div>
                </div>

                {/* Grid Cells Overlay */}
                {MAIN_PATH.map((pos, i) => {
                    const isSafe = SAFE_ZONES.includes(i);
                    return (
                        <div
                            key={`path-${i}`}
                            style={{
                                position: 'absolute',
                                top: `${(pos.r / 15) * 100}%`,
                                left: `${(pos.c / 15) * 100}%`,
                                width: `${100 / 15}%`,
                                height: `${100 / 15}%`
                            }}
                            className={`border-[0.5px] border-gray-800/10 ${isSafe ? 'bg-gray-200' : 'bg-white'} flex items-center justify-center`}
                        >
                            {isSafe && <span className="text-gray-400 text-[8px] md:text-[10px]">★</span>}
                        </div>
                    )
                })}

                {/* Colored Paths */}
                {Object.entries(HOME_RUNS).map(([color, path]) =>
                    path.map((pos, i) => (
                        <div
                            key={`home-${color}-${i}`}
                            style={{
                                position: 'absolute',
                                top: `${(pos.r / 15) * 100}%`,
                                left: `${(pos.c / 15) * 100}%`,
                                width: `${100 / 15}%`,
                                height: `${100 / 15}%`
                            }}
                            className={`border-[0.5px] border-black/10 ${color === 'red' ? 'bg-red-500' :
                                    color === 'green' ? 'bg-green-500' :
                                        color === 'blue' ? 'bg-blue-500' : 'bg-yellow-500'
                                }`}
                        ></div>
                    ))
                )}

                {/* Tokens */}
                {(['blue', 'yellow'] as PlayerColor[]).map(color =>
                    gameState.players[color].map((stateVal: number, i: number) => {
                        const coords = getCoordinates(color, i, stateVal);
                        const isStack = gameState.players[color].filter((v: number) => v === stateVal && v !== -1 && v !== 57).length > 1;
                        const offset = isStack ? i * 2 : 0; // Visual stack offset

                        return (
                            <div
                                key={`${color}-${i}`}
                                onClick={() => handleTokenClick(color, i)}
                                style={{
                                    position: 'absolute',
                                    top: `calc(${(coords.r / 15) * 100}% + 2px - ${offset}px)`,
                                    left: `calc(${(coords.c / 15) * 100}% + 2px + ${offset}px)`,
                                    width: `calc(${100 / 15}% - 4px)`,
                                    height: `calc(${100 / 15}% - 4px)`,
                                    zIndex: 20 + i
                                }}
                                className={`
                                    rounded-full border-2 border-white shadow-md transition-all duration-300 ease-out
                                    ${color === 'blue' ? 'bg-blue-600' : 'bg-yellow-500'}
                                    ${gameState.turn === color && gameState.waitingForMove && isValidMove(stateVal, gameState.dice) && color === 'blue' ? 'animate-bounce ring-2 ring-white cursor-pointer' : ''}
                                `}
                            >
                                <div className="w-full h-full flex items-center justify-center text-[7px] md:text-[9px] font-bold text-white/50">{i + 1}</div>
                            </div>
                        )
                    })
                )}
            </div>
        )
    };

    return (
        <div className="min-h-screen bg-[#1a1c2e] flex flex-col items-center justify-center p-4">
            <Head><title>Ludo Royale</title></Head>
            <Toaster />

            <div className="w-full max-w-md mb-6 flex justify-between items-center text-white">
                <button onClick={() => router.back()} className="p-2 bg-white/10 rounded-full hover:bg-white/20 transition-all"><ArrowLeft /></button>
                <div className="font-black text-2xl tracking-widest text-transparent bg-clip-text bg-gradient-to-r from-blue-400 to-yellow-400">LUDO ROYALE</div>
                <div className="w-8"></div>
            </div>

            {/* Board Container */}
            <div className="mb-8 w-full flex justify-center">
                {renderBoard()}
            </div>

            {/* Controls */}
            <div className="w-full max-w-md bg-white/5 rounded-3xl p-6 border border-white/10 backdrop-blur-md">
                <div className="flex justify-between items-center mb-6">
                    <div className={`flex flex-col items-center ${gameState.turn === 'blue' ? 'opacity-100 scale-110' : 'opacity-50'} transition-all`}>
                        <div className="w-12 h-12 bg-blue-600 rounded-full flex items-center justify-center text-white font-bold mb-1 shadow-lg shadow-blue-500/50">
                            <User />
                        </div>
                        <span className="text-blue-300 text-xs font-bold">YOU</span>
                    </div>

                    {/* Dice Display */}
                    <div className="flex flex-col items-center">
                        <div className="text-gray-400 text-[10px] uppercase font-bold tracking-widest mb-2">
                            {gameState.canRoll ? 'ROLL NOW' : 'MOVING...'}
                        </div>
                        <button
                            onClick={rollDice}
                            disabled={!gameState.canRoll || gameState.turn !== 'blue'}
                            className={`w-20 h-20 bg-gradient-to-b from-gray-100 to-gray-300 rounded-2xl flex items-center justify-center shadow-xl transform active:scale-95 transition-all
                                ${gameState.turn === 'blue' && gameState.canRoll ? 'ring-4 ring-blue-500 animate-pulse' : ''}
                            `}
                        >
                            {rolling ? (
                                <Dice5 className="animate-spin text-gray-600 w-10 h-10" />
                            ) : (
                                <span className="text-4xl font-black text-gray-800">{lastRoll}</span>
                            )}
                        </button>
                    </div>

                    <div className={`flex flex-col items-center ${gameState.turn === 'yellow' ? 'opacity-100 scale-110' : 'opacity-50'} transition-all`}>
                        <div className="w-12 h-12 bg-yellow-500 rounded-full flex items-center justify-center text-white font-bold mb-1 shadow-lg shadow-yellow-500/50">
                            <Cpu />
                        </div>
                        <span className="text-yellow-300 text-xs font-bold">CPU</span>
                    </div>
                </div>

                {winner && (
                    <div className="text-center animate-fadeIn">
                        <h3 className="text-2xl font-black text-white mb-2">{winner === 'blue' ? 'VICTORY!' : 'DEFEAT'}</h3>
                        <button onClick={() => router.query.battleId ? router.push(`/battle/${router.query.battleId}`) : router.reload()} className="px-6 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-full font-bold">
                            Continue
                        </button>
                    </div>
                )}
            </div>
        </div>
    );
};

export default LudoGame;
