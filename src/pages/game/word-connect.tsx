import React, { useState, useRef, useEffect } from 'react';
import Head from 'next/head';
import { useRouter } from 'next/router';
import { useAccount } from 'wagmi';
import { ArrowLeft, RefreshCw, Trophy } from 'lucide-react';
import { Toaster, toast } from 'react-hot-toast';
import { submitGameScore } from '@/lib/backendApi';

// -- Game Data --
const LEVELS = [
    { id: 1, hint: "Football: The device used to hit the ball in tennis", word: "RACKET" },
    { id: 2, hint: "Basketball: A shot worth 3 points", word: "TRIPLE" },
    { id: 3, hint: "Football: This player guards the goal", word: "KEEPER" },
    { id: 4, hint: "General: The highest award for a team", word: "TROPHY" },
    { id: 5, hint: "Tennis: A serve that isn't touched", word: "ACE" },
    { id: 6, hint: "General: A player who leads the team", word: "CAPTAIN" },
    { id: 7, hint: "Football: A play paused by the referee", word: "TIMEOUT" },
    { id: 8, hint: "Basketball: Catching a missed shot", word: "REBOUND" },
    { id: 9, hint: "Tennis: A score of 40-40", word: "DEUCE" },
    { id: 10, hint: "General: The final match of a tournament", word: "FINAL" },
];

const WordConnectGame = () => {
    const router = useRouter();
    const { address } = useAccount();

    const [currentLevelIdx, setCurrentLevelIdx] = useState(0);
    const [score, setScore] = useState(0);
    const [selectedLetters, setSelectedLetters] = useState<number[]>([]); // Indices of selected tiles
    const [currentPath, setCurrentPath] = useState<string>(""); // SVG path string
    const [isDragging, setIsDragging] = useState(false);
    const [shuffledLetters, setShuffledLetters] = useState<{ char: string, id: number }[]>([]);

    // Layout Logic
    const CIRCLE_RADIUS = 110;
    const CENTER_X = 160; // Half of container width (approx)
    const CENTER_Y = 160;

    const containerRef = useRef<HTMLDivElement>(null);
    const tilesRef = useRef<(HTMLDivElement | null)[]>([]);

    const level = LEVELS[currentLevelIdx];
    const targetWord = level.word;

    // -- Init Level --
    useEffect(() => {
        // Shuffle the letters of the target word
        const chars = targetWord.split('').map((char, i) => ({ char, id: i }));
        // Simple shuffle
        for (let i = chars.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [chars[i], chars[j]] = [chars[j], chars[i]];
        }
        setShuffledLetters(chars);
        setSelectedLetters([]);
        setCurrentPath("");
    }, [currentLevelIdx]);

    // -- Interaction Handlers --

    const getTileCenter = (index: number) => {
        const tile = tilesRef.current[index];
        if (!tile || !containerRef.current) return { x: 0, y: 0 };
        const rect = tile.getBoundingClientRect();
        const containerRect = containerRef.current.getBoundingClientRect();
        return {
            x: rect.left - containerRect.left + rect.width / 2,
            y: rect.top - containerRect.top + rect.height / 2
        };
    };

    const updatePath = (currentIndices: number[], currentPos?: { x: number, y: number }) => {
        if (currentIndices.length === 0) {
            setCurrentPath("");
            return;
        }

        let path = "";
        const first = getTileCenter(currentIndices[0]);
        path += `M ${first.x} ${first.y}`;

        for (let i = 1; i < currentIndices.length; i++) {
            const pos = getTileCenter(currentIndices[i]);
            path += ` L ${pos.x} ${pos.y}`;
        }

        if (currentPos) {
            path += ` L ${currentPos.x} ${currentPos.y}`;
        }

        setCurrentPath(path);
    };

    const handlePointerDown = (index: number, e: React.PointerEvent) => {
        setIsDragging(true);
        setSelectedLetters([index]);
        updatePath([index], {
            x: e.nativeEvent.offsetX,
            y: e.nativeEvent.offsetY
        });

        if (navigator.vibrate) navigator.vibrate(5);
    };

    const handlePointerEnter = (index: number) => {
        if (!isDragging) return;
        if (selectedLetters.includes(index)) {
            // Backtracking logic 
            if (selectedLetters.length > 1 && selectedLetters[selectedLetters.length - 2] === index) {
                const newSelected = selectedLetters.slice(0, -1);
                setSelectedLetters(newSelected);
                updatePath(newSelected);
                if (navigator.vibrate) navigator.vibrate(5);
            }
            return;
        }

        const newSelected = [...selectedLetters, index];
        setSelectedLetters(newSelected);
        updatePath(newSelected);
        if (navigator.vibrate) navigator.vibrate(10);
    };

    const handlePointerMove = (e: React.PointerEvent) => {
        if (!isDragging || !containerRef.current) return;

        // 1. Update visual line
        const containerRect = containerRef.current.getBoundingClientRect();
        const x = e.clientX - containerRect.left;
        const y = e.clientY - containerRect.top;
        updatePath(selectedLetters, { x, y });

        // 2. Manual Collision Detection
        // Because default pointer capture blocks onPointerEnter on other elements
        tilesRef.current.forEach((tile, index) => {
            if (tile && !selectedLetters.includes(index)) {
                const rect = tile.getBoundingClientRect();
                if (
                    e.clientX >= rect.left &&
                    e.clientX <= rect.right &&
                    e.clientY >= rect.top &&
                    e.clientY <= rect.bottom
                ) {
                    // Pointer is over this tile
                    handleLetterHover(index);
                }
            } else if (tile && selectedLetters.length > 1 && selectedLetters[selectedLetters.length - 2] === index) {
                // Backtracking check
                const rect = tile.getBoundingClientRect();
                if (
                    e.clientX >= rect.left &&
                    e.clientX <= rect.right &&
                    e.clientY >= rect.top &&
                    e.clientY <= rect.bottom
                ) {
                    handleLetterHover(index);
                }
            }
        });
    };

    const handleLetterHover = (index: number) => {
        if (selectedLetters.includes(index)) {
            // Backtracking
            if (selectedLetters.length > 1 && selectedLetters[selectedLetters.length - 2] === index) {
                const newSelected = selectedLetters.slice(0, -1);
                setSelectedLetters(newSelected);
                // Force update path immediately without dangling line to center
                // Actually updatePath handles it
                if (navigator.vibrate) navigator.vibrate(5);
            }
            return;
        }

        const newSelected = [...selectedLetters, index];
        setSelectedLetters(newSelected);
        if (navigator.vibrate) navigator.vibrate(10);
    };

    const handlePointerUp = () => {
        setIsDragging(false);
        setCurrentPath(""); // Clear line

        const word = selectedLetters.map(idx => shuffledLetters[idx].char).join('');
        checkWord(word);
        setSelectedLetters([]);
    };

    const checkWord = async (word: string) => {
        if (word === targetWord) {
            toast.success("Correct!", { icon: '🎉' });
            const newScore = score + (word.length * 100);
            setScore(newScore);

            if (currentLevelIdx < LEVELS.length - 1) {
                setTimeout(() => setCurrentLevelIdx(prev => prev + 1), 1000);
            } else {
                finishGame(newScore);
            }
        } else {
            toast.error("Try again");
        }
    };

    const finishGame = async (finalScore: number) => {
        toast.success(`Game Finished! Score: ${finalScore}`);
        if (address) {
            try {
                await submitGameScore({
                    team_id: "arcade_multiplier",
                    player_wallet: address,
                    score: finalScore,
                    sport: "word_connect",
                    game_type: "word_connect",
                    battleId: router.query.battleId as string
                });
            } catch (e) {
                console.error("Failed to submit score", e);
            }
        }
        setTimeout(() => router.push(router.query.battleId ? `/battle/${router.query.battleId}` : '/game'), 2000);
    };

    return (
        <div className="min-h-screen bg-[url('/assets/bg-jungle.jpg')] bg-cover bg-center font-sans select-none relative overflow-hidden flex flex-col items-center">
            {/* Dark Green Overlay for table feel */}
            <div className="absolute inset-0 bg-green-900/90 backdrop-blur-sm"></div>

            <Head>
                <title>Word Connect | Arcade</title>
            </Head>
            <Toaster position="top-center" />

            <div className="relative z-10 flex flex-col h-full w-full max-w-md mx-auto p-4 flex-1">

                {/* Header */}
                <div className="flex justify-between items-center mb-6">
                    <button onClick={() => router.push('/game')} className="p-2 bg-white/20 rounded-full text-white hover:bg-white/30 transition-colors">
                        <ArrowLeft />
                    </button>
                    <div className="bg-amber-600 px-4 py-1 rounded-full border-2 border-amber-300 text-white font-bold shadow-lg flex items-center gap-2">
                        <Trophy size={16} />
                        {score}
                    </div>
                </div>

                {/* Level Hint */}
                <div className="flex justify-center mb-12">
                    <div className="bg-[#4e342e] text-[#ffe0b2] px-6 py-4 rounded-xl border-2 border-[#8d6e63] shadow-2xl text-center max-w-xs">
                        <div className="text-xs uppercase text-[#bcaaa4] font-bold tracking-widest mb-1">Level {currentLevelIdx + 1}/{LEVELS.length}</div>
                        <div className="font-bold text-lg leading-tight">{level.hint}</div>
                    </div>
                </div>



                {/* Controls */}
                <div className="flex justify-between w-full max-w-[320px] mb-8 z-20">
                    <button
                        onClick={() => {
                            // Shuffle logic
                            const shuffled = [...shuffledLetters];
                            for (let i = shuffled.length - 1; i > 0; i--) {
                                const j = Math.floor(Math.random() * (i + 1));
                                [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
                            }
                            setShuffledLetters(shuffled);
                            setSelectedLetters([]);
                            if (navigator.vibrate) navigator.vibrate(5);
                        }}
                        className="p-3 bg-white/10 rounded-full hover:bg-white/20 active:scale-95 transition-all text-white/80 hover:text-white"
                        title="Reshuffle Letters"
                    >
                        <RefreshCw size={24} />
                    </button>

                    <button
                        onClick={() => {
                            // Skip logic
                            toast("Skipped Level", { icon: '⏭️' });
                            if (currentLevelIdx < LEVELS.length - 1) {
                                setCurrentLevelIdx(prev => prev + 1);
                            } else {
                                finishGame(score);
                            }
                        }}
                        className="px-4 py-2 bg-white/10 rounded-full text-xs font-bold hover:bg-white/20 text-white/60 hover:text-white transition-all uppercase tracking-wider"
                    >
                        Skip
                    </button>

                    <button
                        onClick={() => {
                            // Hint logic could go here
                            toast("Hint: " + level.hint);
                        }}
                        className="p-3 bg-white/10 rounded-full hover:bg-white/20 active:scale-95 transition-all text-white/80 hover:text-white"
                        title="Hint"
                    >
                        <div className="w-6 h-6 flex items-center justify-center font-bold">?</div>
                    </button>
                </div>

                {/* Word Slots */}
                <div className="flex justify-center mb-16">
                    <div className="flex gap-3">
                        {targetWord.split('').map((_, i) => (
                            <div key={i} className="w-12 h-14 bg-[#3e2723] rounded-lg shadow-[inset_0_2px_4px_rgba(0,0,0,0.5)] border-b-2 border-white/10 flex items-center justify-center">
                                {selectedLetters.length > i && (
                                    <span className="text-3xl font-black text-amber-400 animate-pop">
                                        {shuffledLetters[selectedLetters[i]].char}
                                    </span>
                                )}
                            </div>
                        ))}
                    </div>
                </div>

                {/* Circular Interaction Area */}
                <div className="flex-1 flex items-center justify-center relative">
                    <div
                        className="relative w-[320px] h-[320px] rounded-full bg-[#3e2723]/30 border-4 border-[#5d4037]/50 shadow-2xl"
                        ref={containerRef}
                        onPointerUp={handlePointerUp}
                        onPointerLeave={handlePointerUp}
                        onPointerMove={handlePointerMove}
                    >
                        {/* SVG Line Layer */}
                        <svg className="absolute inset-0 w-full h-full pointer-events-none z-0">
                            <path
                                d={currentPath}
                                stroke="#ffca28"
                                strokeWidth="12"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                fill="none"
                                className="drop-shadow-[0_0_10px_rgba(255,160,0,0.6)]"
                            />
                        </svg>

                        {/* Letter Tiles in Circle */}
                        {shuffledLetters.map((item, index) => {
                            const angle = (index / shuffledLetters.length) * 2 * Math.PI - Math.PI / 2;
                            const x = CENTER_X + CIRCLE_RADIUS * Math.cos(angle) - 32; // -32 is half width (64/2)
                            const y = CENTER_Y + CIRCLE_RADIUS * Math.sin(angle) - 32;

                            const isSelected = selectedLetters.includes(index);

                            return (
                                <div
                                    key={index}
                                    ref={el => tilesRef.current[index] = el}
                                    style={{
                                        position: 'absolute',
                                        left: x,
                                        top: y,
                                        transform: isSelected ? 'scale(1.15) translateY(-4px)' : 'scale(1)',
                                    }}
                                    onPointerDown={(e) => handlePointerDown(index, e)}
                                    onPointerEnter={() => handlePointerEnter(index)}
                                    className={`
                                        w-16 h-16 rounded-xl flex items-center justify-center text-3xl font-black shadow-[0_6px_0_rgba(0,0,0,0.4)] cursor-pointer transition-all select-none touch-none z-10
                                        ${isSelected
                                            ? "bg-amber-500 text-white border-2 border-white shadow-[0_8px_0_#e65100]"
                                            : "bg-[#ffcc80] text-[#5d4037] hover:brightness-110 active:scale-95 border-b-4 border-[#ef6c00]"
                                        }
                                    `}
                                >
                                    {item.char}
                                </div>
                            );
                        })}
                    </div>
                </div>

                <div className="text-center text-white/40 text-xs py-4 font-mono">
                    CONNECT THE LETTERS
                </div>
            </div>
        </div>
    );
};

export default WordConnectGame;
