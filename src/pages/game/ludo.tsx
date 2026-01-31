import React, { useState, useEffect, useRef } from 'react';
import Head from 'next/head';
import { useRouter } from 'next/router';
import { useAccount } from 'wagmi';
import { Trophy, Volume2, VolumeX, Star } from 'lucide-react';
import { Toaster, toast } from 'react-hot-toast';
import { submitGameScore } from '@/lib/backendApi';
import { playSound } from '@/utils/sound';
import { useBoardDimensions } from '@/hooks/useBoardDimensions';
import { GamePageLayout } from '@/components/GamePageLayout';
import { ViewportManager } from '@/utils/ViewportManager';
import { TouchManager } from '@/utils/TouchManager';
import GameRulesModal from '@/components/game/GameRulesModal';
import { BookOpen, AlertCircle, Home, ArrowLeft } from 'lucide-react';

// --- CONFIGURATION ---
type PlayerColor = 'blue' | 'red' | 'green' | 'yellow';
type TokenState = number; // -1: Base, 0-51: Main Path, 52-57: Home Stretch, 99: Finished

// 1v1 Mode: Blue (Player) vs Red (CPU)
const COLORS: PlayerColor[] = ['blue', 'red'];
const SAFE_SPOTS = [0, 8, 13, 21, 26, 34, 39, 47];
const START_OFFSETS: Record<PlayerColor, number> = {
    blue: 0,
    red: 13,
    green: 26,
    yellow: 39
};

// Coordinate Mappings (15x15 Grid) [Row, Col]
const BASE_COORDS: Record<PlayerColor, [number, number][]> = {
    blue: [[2, 2], [2, 3], [3, 2], [3, 3]],
    red: [[2, 11], [2, 12], [3, 11], [3, 12]],
    green: [[11, 11], [11, 12], [12, 11], [12, 12]],
    yellow: [[11, 2], [11, 3], [12, 2], [12, 3]]
};

const PATH_COORDS = [
    [6, 1], [6, 2], [6, 3], [6, 4], [6, 5],
    [5, 6], [4, 6], [3, 6], [2, 6], [1, 6], [0, 6],
    [0, 7], [0, 8],
    [1, 8], [2, 8], [3, 8], [4, 8], [5, 8],
    [6, 9], [6, 10], [6, 11], [6, 12], [6, 13], [6, 14],
    [7, 14], [8, 14],
    [8, 13], [8, 12], [8, 11], [8, 10], [8, 9],
    [9, 8], [10, 8], [11, 8], [12, 8], [13, 8], [14, 8],
    [14, 7], [14, 6],
    [13, 6], [12, 6], [11, 6], [10, 6], [9, 6],
    [8, 5], [8, 4], [8, 3], [8, 2], [8, 1], [8, 0],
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
        red: [-1, -1, -1, -1],
        green: [-1, -1, -1, -1],
        yellow: [-1, -1, -1, -1]
    });

    // Game State
    const [turn, setTurn] = useState<PlayerColor>('blue');
    const [dice, setDice] = useState<number>(0);
    const [rolling, setRolling] = useState(false);
    const [canRoll, setCanRoll] = useState(true);
    const [winner, setWinner] = useState<PlayerColor | null>(null);
    const [soundEnabled, setSoundEnabled] = useState(true);
    const [gameLog, setGameLog] = useState<string[]>([]);

    const [blueCaptures, setBlueCaptures] = useState(0);
    const [showRules, setShowRules] = useState(false);

    // Responsive grid dimensions
    // Reserve ~200px for Header + Footer
    const { width: boardWidth, height: boardHeight, size: boardSize } = useBoardDimensions(200, 24);

    // Derived Scale & Cell Size (15x15 Grid)
    const cellSize = Math.floor(boardSize / 15);

    const spacing = { small: 8, medium: 16 };
    const fontSizes = { small: 12, medium: 16 };
    const touchTarget = { minimumSize: 44 };
    const borderRadius = 12;

    // Refs
    const stateRef = useRef({ players, turn, dice, canRoll, winner });
    const isProcessingMove = useRef(false);

    useEffect(() => {
        stateRef.current = { players, turn, dice, canRoll, winner };
    }, [players, turn, dice, canRoll, winner]);

    // Initialize viewport
    // Initialize viewport
    useEffect(() => {
        ViewportManager.setViewportMeta(ViewportManager.getGameViewportConfig());
        if (!localStorage.getItem('has_seen_ludo_rules')) {
            setShowRules(true);
            localStorage.setItem('has_seen_ludo_rules', 'true');
        }
        return () => ViewportManager.cleanup();
    }, []);

    // Setup touch targets
    useEffect(() => {
        const buttons = document.querySelectorAll('[data-ludo-button]');
        const tokens = document.querySelectorAll('[data-ludo-token]');

        TouchManager.setupTouchTargets([
            ...Array.from(buttons) as HTMLElement[],
            ...Array.from(tokens) as HTMLElement[]
        ]);

        return () => {
            TouchManager.clearTouchTargets();
        };
    }, [players]);

    const playFx = (key: 'move' | 'capture' | 'dice' | 'win') => {
        if (soundEnabled) playSound(key);
    };

    // --- GAME LOGIC ---
    const getPosition = (color: PlayerColor, tokenIdx: number) => {
        const state = players[color][tokenIdx];
        if (state === -1) return BASE_COORDS[color][tokenIdx];
        if (state === 99) return CENTER_COORD;
        if (state >= 52) {
            const homeIdx = state - 52;
            if (homeIdx < 6) return HOME_COORDS[color][homeIdx];
            return CENTER_COORD;
        }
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

        let rolls = 0;
        const interval = setInterval(() => {
            setDice(Math.floor(Math.random() * 6) + 1);
            rolls++;
            if (rolls > 10) {
                clearInterval(interval);
                const finalRoll = Math.floor(Math.random() * 6) + 1;
                setDice(finalRoll);
                setRolling(false);
                setCanRoll(false);
                checkMoves(finalRoll);
            }
        }, 60);
    };

    // AI Auto-Roll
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

        const possibleMoves = myTokens.map((pos, idx) => canMove(pos, roll));
        const hasMove = possibleMoves.includes(true);

        if (!hasMove) {
            if (roll === 6) {
                toast("No moves, but rolled 6! Roll again.");
                setDice(0);
                setCanRoll(true);
            } else {
                toast(`No moves for ${turn}!`, { icon: '🚫' });
                setTimeout(nextTurn, 1000);
            }
        } else {
            if (turn !== 'blue') {
                setTimeout(() => aiMove(roll, possibleMoves), 800);
            }
        }
    };

    const canMove = (currentPos: number, roll: number): boolean => {
        if (currentPos === 99) return false;
        if (currentPos === -1) return roll === 6;
        if (currentPos >= 52) {
            return (currentPos + roll) <= 57;
        }
        if (currentPos + roll > 57) return false;
        return true;
    };

    const moveToken = (color: PlayerColor, tokenIdx: number) => {
        if (isProcessingMove.current) return;

        const { dice, canRoll } = stateRef.current;
        if (color !== stateRef.current.turn) return;
        if (canRoll) return;
        if (!canMove(stateRef.current.players[color][tokenIdx], dice)) return;

        TouchManager.provideFeedback('tap');
        isProcessingMove.current = true;

        setPlayers(prev => {
            const newPlayers = { ...prev };
            const myTokens = [...newPlayers[color]];
            newPlayers[color] = myTokens;

            const currentPos = myTokens[tokenIdx];
            let newPos = currentPos;

            if (currentPos === -1) {
                newPos = 0;
            } else if (currentPos >= 52 && currentPos < 57) {
                newPos = currentPos + dice;
            } else if (currentPos + dice >= 52) {
                newPos = 52 + ((currentPos + dice) - 52);
            } else {
                newPos = currentPos + dice;
            }

            if (newPos > 57) {
                toast("Need exact roll to finish!");
                isProcessingMove.current = false;
                return prev;
            }

            if (newPos === 57) {
                newPos = 99;
                playFx('win');
            }

            // Capture Logic
            if (newPos >= 0 && newPos < 52) {
                const myGlobal = (newPos + START_OFFSETS[color]) % 52;

                if (!SAFE_SPOTS.includes(myGlobal)) {
                    const captures: Record<string, number[]> = {};

                    Object.entries(newPlayers).forEach(([pColor, tokens]) => {
                        if (pColor === color) return;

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

                    Object.entries(captures).forEach(([pColor, indices]) => {
                        const capturedTokens = [...newPlayers[pColor as PlayerColor]];
                        indices.forEach(idx => {
                            capturedTokens[idx] = -1;
                        });
                        newPlayers[pColor as PlayerColor] = capturedTokens;
                        playFx('capture');
                        setGameLog(l => [`${color} captured ${indices.length} ${pColor} token(s)!`, ...l.slice(0, 4)]);

                        if (color === 'blue') {
                            setBlueCaptures(prev => prev + indices.length);
                        }
                    });
                }
            } else if (newPos !== 99) {
                playFx('move');
            }

            myTokens[tokenIdx] = newPos;

            // Check Win
            if (myTokens.every(p => p === 99)) {
                setWinner(color);
                playFx('win');

                if (address && router.query.battleId) {
                    if (color === 'blue') {
                        submitGameScore({
                            player_wallet: address,
                            score: 5000 + (blueCaptures * 200),
                            sport: "ludo",
                            game_type: "ludo",
                            battleId: router.query.battleId as string
                        });
                    } else {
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

        setTimeout(() => { isProcessingMove.current = false; }, 500);

        if (dice === 6) {
            setDice(0);
            setCanRoll(true);
        } else {
            setTimeout(nextTurn, 600);
        }
    };

    // AI Logic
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

        validIndices.forEach(idx => {
            let score = 0;
            const currentPos = myTokens[idx];

            if (currentPos === -1) {
                score = 100;
            } else {
                let newPos = currentPos;

                if (currentPos >= 52) {
                    newPos = currentPos + roll;
                } else if (currentPos + roll >= 52) {
                    newPos = 52 + ((currentPos + roll) - 52);
                } else {
                    newPos = currentPos + roll;
                }

                if (newPos >= 0 && newPos < 52) {
                    const myGlobal = (newPos + START_OFFSETS[turn]) % 52;
                    COLORS.forEach(otherColor => {
                        if (otherColor === turn) return;
                        players[otherColor].forEach(tPos => {
                            if (tPos >= 0 && tPos < 52) {
                                const oppGlobal = (tPos + START_OFFSETS[otherColor]) % 52;
                                if (oppGlobal === myGlobal && !SAFE_SPOTS.includes(myGlobal)) {
                                    score += 200;
                                }
                            }
                        });
                    });
                }

                score += newPos;
                if (newPos >= 52) score += 50;
                if (newPos === 57) score += 300;
            }

            if (score > bestScore) {
                bestScore = score;
                bestIdx = idx;
            }
        });

        moveToken(turn, bestIdx);
    };

    // --- COMPONENTS ---
    const resetGame = () => {
        setPlayers({
            blue: [-1, -1, -1, -1],
            red: [-1, -1, -1, -1],
            green: [-1, -1, -1, -1],
            yellow: [-1, -1, -1, -1]
        });
        setTurn('blue');
        setDice(0);
        setRolling(false);
        setCanRoll(true);
        setWinner(null);
        setGameLog([]);
        setBlueCaptures(0);
        toast.success("Game reset!");
    };

    const GameHeader = (
        <div className="w-full flex justify-between items-center">
            <div className="flex items-center gap-3">
                <button
                    onClick={() => router.back()}
                    className="w-8 h-8 bg-white/5 rounded-lg flex items-center justify-center text-white/50 active:scale-95 transition-all"
                >
                    <ArrowLeft size={18} />
                </button>
                <div className="font-bold tracking-[0.2em] text-white/30 text-sm md:text-base">LUDO</div>
            </div>
            <div className="flex gap-2">
                <button
                    onClick={() => setSoundEnabled(!soundEnabled)}
                    className="w-10 h-10 bg-white/5 rounded-lg flex items-center justify-center text-white/50 active:scale-95 transition-all"
                    data-ludo-button="sound"
                >
                    {soundEnabled ? <Volume2 size={20} /> : <VolumeX size={20} className="text-red-400" />}
                </button>
                <button
                    onClick={resetGame}
                    className="w-10 h-10 bg-white/5 rounded-lg flex items-center justify-center text-white/50 active:scale-95 transition-all"
                    data-ludo-button="reset"
                >
                    <Trophy size={20} />
                </button>
                <button
                    onClick={() => setShowRules(true)}
                    className="w-10 h-10 bg-white/5 rounded-lg flex items-center justify-center text-white/50 active:scale-95 transition-all"
                    data-ludo-button="rules"
                >
                    <BookOpen size={20} />
                </button>
            </div>
        </div>
    );

    const GameFooter = (
        <div className="w-full flex items-center justify-between">
            {/* Turn Indicator */}
            <div className="flex items-center gap-3 w-full justify-center">
                <div
                    className={`w-12 h-12 rounded-xl flex items-center justify-center shadow-lg transition-colors duration-300
                         ${turn === 'blue' ? 'bg-blue-600' :
                            turn === 'red' ? 'bg-red-600' :
                                turn === 'green' ? 'bg-green-600' : 'bg-yellow-500'}
                    `}
                >
                    <span className="text-white font-bold">{turn === 'blue' ? 'You' : 'CPU'}</span>
                </div>
                <div>
                    <div className="text-white font-bold leading-tight">{turn === 'blue' ? 'Your Turn' : `${turn.charAt(0).toUpperCase() + turn.slice(1)}'s Turn`}</div>
                    <div className="text-xs text-white/50 font-bold uppercase tracking-wider">
                        {rolling ? 'Rolling...' : dice > 0 ? `Rolled ${dice}` : turn === 'blue' ? 'Tap Center' : 'Thinking...'}
                    </div>
                </div>
            </div>
        </div>
    );

    return (
        <GamePageLayout
            title="Ludo"
            header={GameHeader}
            footer={GameFooter}
            className="bg-[#1e1b4b]" // Dark indigo background
        >
            <div className="absolute inset-0 opacity-5 pointer-events-none"
                style={{
                    backgroundImage: 'radial-gradient(#ffffff 2px, transparent 2px)',
                    backgroundSize: '24px 24px'
                }}
            />
            <div
                className="relative bg-white shadow-2xl border border-white/5 mx-auto shrink-0 touch-action-none"
                style={{
                    width: cellSize * 15,
                    height: cellSize * 15,
                    borderRadius: '8px',
                    boxShadow: '0 20px 50px rgba(0,0,0,0.5)'
                }}
            >
                {/* Board Background Frame */}
                <div className="absolute inset-0 bg-white border-[12px] border-[#eab308] shadow-2xl rounded-lg overflow-hidden box-border pointer-events-none"></div>

                {/* Bases (Classic Squared Style - Background Only) */}
                {[
                    { color: 'blue', position: 'top-0 left-0', bg: 'bg-[#3b82f6]', border: 'border-[#3b82f6]' },
                    { color: 'red', position: 'top-0 right-0', bg: 'bg-[#ef4444]', border: 'border-[#ef4444]' },
                    { color: 'green', position: 'bottom-0 right-0', bg: 'bg-[#22c55e]', border: 'border-[#22c55e]' },
                    { color: 'yellow', position: 'bottom-0 left-0', bg: 'bg-[#eab308]', border: 'border-[#eab308]' }
                ].map(({ color, position, bg, border }) => (
                    <div
                        key={color}
                        className={`absolute ${position} p-[3%] z-10 pointer-events-none`}
                        style={{ width: '40%', height: '40%' }}
                    >
                        <div className={`w-full h-full ${bg} p-[15%] shadow-inner flex items-center justify-center`}>
                            <div className="w-full h-full bg-white rounded-2xl shadow-inner relative">
                                {/* Inner white box - placeholders are now rendered via Grid logic below */}
                            </div>
                        </div>
                    </div>
                ))}

                {/* Base Token Placeholders (Rendered on Grid for Alignment) */}
                {Object.entries(BASE_COORDS).map(([color, coords]) => (
                    coords.map(([r, c], i) => (
                        <div
                            key={`base-slot-${color}-${i}`}
                            className="absolute flex items-center justify-center opacity-30 z-10 pointer-events-none"
                            style={{
                                top: `${(r / 15) * 100}%`,
                                left: `${(c / 15) * 100}%`,
                                width: `${100 / 15}%`,
                                height: `${100 / 15}%`
                            }}
                        >
                            <div
                                className={`rounded-full shadow-inner ${color === 'blue' ? 'bg-blue-600' :
                                    color === 'red' ? 'bg-red-500' :
                                        color === 'green' ? 'bg-green-500' : 'bg-yellow-500'
                                    }`}
                                style={{
                                    width: cellSize * 0.7, // Slightly smaller than token
                                    height: cellSize * 0.7
                                }}
                            ></div>
                        </div>
                    ))
                ))}

                {/* Center / Home (Classic Triangles & Roll Button) */}
                <div
                    className="absolute z-10 bg-white overflow-hidden"
                    style={{
                        top: '40%',
                        left: '40%',
                        width: '20%',
                        height: '20%'
                    }}
                >
                    <div className="w-full h-full relative">
                        {/* Triangles */}
                        <div className="absolute top-0 left-0 w-full h-full bg-[#3b82f6]" style={{ clipPath: 'polygon(0 0, 0 100%, 50% 50%)' }}></div>
                        <div className="absolute top-0 left-0 w-full h-full bg-[#ef4444]" style={{ clipPath: 'polygon(0 0, 100% 0, 50% 50%)' }}></div>
                        <div className="absolute top-0 left-0 w-full h-full bg-[#22c55e]" style={{ clipPath: 'polygon(100% 0, 100% 100%, 50% 50%)' }}></div>
                        <div className="absolute top-0 left-0 w-full h-full bg-[#eab308]" style={{ clipPath: 'polygon(0 100%, 100% 100%, 50% 50%)' }}></div>

                        {/* Center Action Button (Roll / Dice) */}
                        <div
                            className="absolute inset-0 flex items-center justify-center z-20"
                            onClick={handleRoll}
                        >
                            <div
                                className={`
                                    bg-white rounded-xl shadow-lg flex items-center justify-center
                                    ${turn === 'blue' && canRoll ? 'animate-pulse cursor-pointer hover:scale-105 active:scale-95 ring-4 ring-yellow-400' : 'opacity-90'}
                                    transition-all duration-200
                                `}
                                style={{
                                    width: '50%',
                                    height: '50%'
                                }}
                            >
                                {rolling ? (
                                    <div className="animate-spin text-2xl">🎲</div>
                                ) : dice > 0 ? (
                                    <span className="font-black text-2xl text-black">{dice}</span>
                                ) : (
                                    turn === 'blue' ? (
                                        <div className="flex flex-col items-center leading-none">
                                            <span className="font-bold text-[10px] text-blue-600">TAP</span>
                                            <span className="font-black text-sm text-blue-600">ROLL</span>
                                        </div>
                                    ) : (
                                        <Trophy className="text-gray-400" size={20} />
                                    )
                                )}
                            </div>
                        </div>
                    </div>
                </div>

                {/* Grid Cells - Added relative positioning context for tiles */}
                <div
                    className="absolute inset-0 w-full h-full pointer-events-none"
                    style={{
                        display: 'grid',
                        gridTemplateColumns: 'repeat(15, 1fr)',
                        gridTemplateRows: 'repeat(15, 1fr)',
                        position: 'relative'
                    }}
                >
                    {Array.from({ length: 225 }).map((_, i) => {
                        const r = Math.floor(i / 15);
                        const c = i % 15;

                        const isBase = (r < 6 && c < 6) || (r < 6 && c > 8) || (r > 8 && c > 8) || (r > 8 && c < 6);
                        const isCenter = r >= 6 && r <= 8 && c >= 6 && c <= 8;
                        if (isBase || isCenter) return <div key={i} />;

                        let bgColor = 'white';
                        let symbol: React.ReactNode = null;
                        let borderColor = '#000'; // Dark border for classic look
                        let borderWidth = '1px';

                        // Logic verification:
                        // Blue Path: Row 7, Cols 1-5 (Home Run), Col 1, Row 6 (Start)

                        // --- HOME RUNS ---
                        if (c === 7 && r > 0 && r < 6) bgColor = '#ef4444'; // Red Home Run
                        if (r === 7 && c > 8 && c < 14) bgColor = '#22c55e'; // Green Home Run (Right)
                        if (c === 7 && r > 8 && r < 14) bgColor = '#eab308'; // Yellow Home Run (Bottom)
                        if (r === 7 && c > 0 && c < 6) bgColor = '#3b82f6'; // Blue Home Run (Left) -> Note: Code says [7,1]...[7,6]. 7,6 is entrance? No, 7,0 is normal path. 

                        // --- COLORED START SQUARES ---
                        if (r === 6 && c === 1) { bgColor = '#3b82f6'; symbol = <ArrowLeft className="text-white rotate-0" size={cellSize * 0.6} />; } // Blue Start
                        if (r === 1 && c === 8) { bgColor = '#ef4444'; symbol = <ArrowLeft className="text-white -rotate-90" size={cellSize * 0.6} />; } // Red Start
                        if (r === 8 && c === 13) { bgColor = '#22c55e'; symbol = <ArrowLeft className="text-white rotate-180" size={cellSize * 0.6} />; } // Green Start
                        if (r === 13 && c === 6) { bgColor = '#eab308'; symbol = <ArrowLeft className="text-white rotate-90" size={cellSize * 0.6} />; } // Yellow Start

                        // Additional Colored Spots (Entry to Home Run) - Usually these have arrows or colored background?
                        // In classic Ludo, the spot BEFORE the home run is often white, but the home run itself is colored.

                        const safeIndex = SAFE_SPOTS.find(idx => {
                            const [pr, pc] = PATH_COORDS[idx];
                            return pr === r && pc === c;
                        });

                        if (safeIndex !== undefined) {
                            symbol = <Star
                                className="text-gray-300"
                                size={Math.max(10, cellSize * 0.5)}
                                fill="currentColor"
                            />;
                            // Make safe spots subtly different? Maybe a cross pattern? 
                            // For now, Star is good.
                        }

                        return (
                            <div
                                key={i}
                                className="flex items-center justify-center font-bold shadow-sm"
                                style={{
                                    backgroundColor: bgColor,
                                    gridColumnStart: c + 1,
                                    gridRowStart: r + 1,
                                    border: `0.5px solid rgba(0,0,0,0.2)`, // Thin borders for grid
                                    color: (bgColor !== 'white') ? 'white' : 'gray',
                                    fontSize: `${Math.max(8, cellSize * 0.25)}px`
                                }}
                            >
                                {symbol}
                            </div>
                        )
                                className={`
                                    border-[0.5px] border-black/10 flex items-center justify-center
                                    ${cellColor}
                                `}
                                style={{ width: '100%', height: '100%' }}
                            >
                                {isSafe && (
                                    <div className="text-black/20">
                                        <Star size={cellSize * 0.4} fill="currentColor" />
                                    </div>
                                )}
                                {direction && (
                                    <div className={`text-black/20 ${
                                        direction === 'right' ? 'rotate-0' :
                                        direction === 'down' ? 'rotate-90' :
                                        direction === 'left' ? 'rotate-180' : '-rotate-90'
                                    }`}>
                                        <ArrowRight size={cellSize * 0.4} strokeWidth={4} />
                                    </div>
                                )}
                            </div>
                        );
                    })}
                </div>


                {/* TOKENS - Improved positioning and sizing */}
                <div
                    className="absolute inset-0 w-full h-full pointer-events-none"
                    style={{
                        display: 'grid',
                        gridTemplateColumns: 'repeat(15, 1fr)',
                        gridTemplateRows: 'repeat(15, 1fr)',
                        zIndex: 40
                    }}
                >
                    {COLORS.map(color => (
                        players[color].map((pos, idx) => {
                            const [r, c] = getPosition(color, idx);

                            const isBase = pos === -1;
                            let stackIndex = 0;
                            let stackSize = 0;

                            if (!isBase) {
                                COLORS.forEach(col => {
                                    players[col].forEach((p, i) => {
                                        const [pr, pc] = getPosition(col, i);
                                        if (pr === r && pc === c) {
                                            stackSize++;
                                        }
                                    });
                                });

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
                            }

                            // Improved scaling logic for better stacking
                            const scale = stackSize > 1 ? (stackSize > 2 ? 0.65 : 0.8) : 1.0;
                            const offsets = [
                                { x: -15, y: -15 },
                                { x: 15, y: 15 },
                                { x: 15, y: -15 },
                                { x: -15, y: 15 }
                            ];

                            const isWinner = pos === 99;
                            const finalScale = isWinner ? 0.7 : scale;
                            const off = stackSize > 1 ? offsets[stackIndex % 4] : { x: 0, y: 0 };
                            const tx = off.x || 0;
                            const ty = off.y || 0;

                            // Reduced tile size for better fit (60% of cell size - increased by 20% from 0.5)
                            const tokenSize = cellSize * 0.6;

                            return (
                                <div
                                    key={`${color}-${idx}`}
                                    onClick={() => moveToken(color, idx)}
                                    className="transition-all duration-300 ease-out flex items-center justify-center cursor-pointer"
                                    style={{
                                        // Grid-based positioning for perfect alignment
                                        gridRow: r + 1,
                                        gridColumn: c + 1,
                                        width: '100%',
                                        height: '100%',
                                        display: 'flex',
                                        alignItems: 'center',
                                        justifyContent: 'center',
                                        transform: `scale(${finalScale}) translate(${tx}%, ${ty}%)`,
                                        transformOrigin: 'center',
                                        zIndex: 50 + stackIndex
                                    }}
                                    data-ludo-token={`${color}-${idx}`}
                                >
                                    <div
                                        className={`
                                            rounded-full shadow-lg border-2 border-white
                                            ${color === 'blue' ? 'bg-blue-600 ring-2 ring-blue-900' : ''}
                                            ${color === 'red' ? 'bg-red-500 ring-2 ring-red-900' : ''}
                                            ${color === 'green' ? 'bg-green-500 ring-2 ring-green-900' : ''}
                                            ${color === 'yellow' ? 'bg-yellow-500 ring-2 ring-yellow-700' : ''}
                                            ${(turn === color && canMove(pos, dice) && !canRoll && color === 'blue') ? 'animate-bounce cursor-pointer ring-4 ring-yellow-400' : ''}
                                        `}
                                        style={{
                                            width: `${tokenSize}px`,
                                            height: `${tokenSize}px`
                                        }}
                                    >
                                        <div className="w-full h-full rounded-full bg-gradient-to-t from-black/20 to-transparent"></div>
                                    </div>
                                </div>
                            )
                        })
                    ))}
                </div>
            </div>


            <GameRulesModal
                isOpen={showRules}
                onClose={() => setShowRules(false)}
                rules={[
                    {
                        icon: <BookOpen className="text-blue-400" />,
                        title: "Start",
                        description: "Roll a 6 to move a token out of the base.",
                        color: "blue"
                    },
                    {
                        icon: <AlertCircle className="text-red-400" />,
                        title: "Capture",
                        description: "Land on an opponent to send them back to base. Safe spots (Star) protect you.",
                        color: "red"
                    },
                    {
                        icon: <Home className="text-yellow-400" />,
                        title: "Winning",
                        description: "Get all 4 tokens to the center Home triangle to win.",
                        color: "yellow"
                    }
                ]}
            />
        </GamePageLayout >
    );
}