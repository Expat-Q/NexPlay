import React, { useState, useRef, useEffect } from 'react';
import Head from 'next/head';
import { useRouter } from 'next/router';
import { useAccount } from 'wagmi';
import { ArrowLeft, RefreshCw, Trophy, Zap, SkipForward, HelpCircle } from 'lucide-react';
import { Toaster, toast } from 'react-hot-toast';
import { submitGameScore } from '@/lib/backendApi';
import { WORD_CONNECT_DATA } from '@/data/word-connect';

const WordConnectGame = () => {
    const router = useRouter();
    const { address } = useAccount();

    const [currentLevelIdx, setCurrentLevelIdx] = useState(0);
    const [score, setScore] = useState(0);
    const [selectedLetters, setSelectedLetters] = useState<number[]>([]); // Indices of selected tiles
    const [currentPath, setCurrentPath] = useState<string>(""); // SVG path string
    const [isDragging, setIsDragging] = useState(false);
    const [shuffledLetters, setShuffledLetters] = useState<{ char: string, id: number }[]>([]);
    const [isComplete, setIsComplete] = useState(false);
    const [isFinishing, setIsFinishing] = useState(false);

    // Randomly selected 10 levels for this session
    const [gameLevels, setGameLevels] = useState<typeof WORD_CONNECT_DATA>([]);

    // Layout Logic
    const CIRCLE_RADIUS = 120; // Slightly larger for better touch
    const CENTER_X = 160;
    const CENTER_Y = 160;

    const containerRef = useRef<HTMLDivElement>(null);
    const tilesRef = useRef<(HTMLDivElement | null)[]>([]);

    const level = gameLevels[currentLevelIdx];
    const targetWord = level?.word || "";

    // -- Init Session --
    useEffect(() => {
        // Shuffle and pick 10 levels on mount
        const shuffled = [...WORD_CONNECT_DATA].sort(() => 0.5 - Math.random());
        setGameLevels(shuffled.slice(0, 10));
    }, []);

    // -- Init Level --
    useEffect(() => {
        if (!targetWord) return;
        const chars = targetWord.split('').map((char, i) => ({ char, id: i }));
        for (let i = chars.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [chars[i], chars[j]] = [chars[j], chars[i]];
        }
        setShuffledLetters(chars);
        setSelectedLetters([]);
        setCurrentPath("");
        setIsComplete(false);
    }, [currentLevelIdx, gameLevels]); // Re-run when level index changes or levels are loaded

    // -- Interaction Loop --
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
        updatePath([index], { x: e.nativeEvent.offsetX, y: e.nativeEvent.offsetY });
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
        const containerRect = containerRef.current.getBoundingClientRect();
        const x = e.clientX - containerRect.left;
        const y = e.clientY - containerRect.top;
        updatePath(selectedLetters, { x, y });

        // Manual Collision Detection
        tilesRef.current.forEach((tile, index) => {
            if (tile) {
                const rect = tile.getBoundingClientRect();
                if (e.clientX >= rect.left && e.clientX <= rect.right && e.clientY >= rect.top && e.clientY <= rect.bottom) {
                    handlePointerEnter(index);
                }
            }
        });
    };

    const handlePointerUp = () => {
        setIsDragging(false);
        setCurrentPath("");

        const word = selectedLetters.map(idx => shuffledLetters[idx].char).join('');
        checkWord(word);
        setSelectedLetters([]);
    };

    const checkWord = async (word: string) => {
        if (word === targetWord) {
            setIsComplete(true);
            toast.success("Correct!", { icon: '🔥', style: { background: '#333', color: '#fff' } });
            const newScore = score + (word.length * 100);
            setScore(newScore);

            if (currentLevelIdx < gameLevels.length - 1) {
                setTimeout(() => setCurrentLevelIdx(prev => prev + 1), 1000);
            } else {
                finishGame(newScore);
            }
        } else {
            // toast.error("Try again", { icon: '❌', style: { background: '#333', color: '#fff' } });
        }
    };

    const finishGame = async (finalScore: number) => {
        if (isFinishing) return;
        setIsFinishing(true);

        toast.success(`Game Finished! Score: ${finalScore}`, { duration: 3000 });
        if (address) {
            try {
                await submitGameScore({
                    // team_id: "arcade_multiplier", // Legacy removed
                    player_wallet: address,
                    score: finalScore,
                    sport: "word-connect",
                    game_type: "word-connect",
                    battleId: router.query.battleId as string
                });
            } catch (e) {
                console.error("Failed to submit score", e);
            }
        }
        setTimeout(() => router.push(router.query.battleId ? `/battle/${router.query.battleId}` : '/game'), 2000);
    };

    // If gameLevels haven't loaded yet
    if (gameLevels.length === 0) {
        return <div className="min-h-screen bg-[#0f1021] flex items-center justify-center text-white">Loading...</div>;
    }

    return (
        <div className="min-h-screen bg-[#0f1021] text-white font-sans overflow-hidden flex flex-col relative">
            <Head>
                <title>Word Connect | Base Fantasy</title>
            </Head>
            <Toaster position="top-center" />

            {/* Background Ambience */}
            <div className="absolute inset-0 pointer-events-none">
                <div className="absolute top-[-20%] left-[-20%] w-[800px] h-[800px] bg-purple-900/20 rounded-full blur-[120px]"></div>
                <div className="absolute bottom-[-20%] right-[-20%] w-[800px] h-[800px] bg-blue-900/20 rounded-full blur-[120px]"></div>
            </div>

            {/* Header */}
            <header className="relative z-10 p-6 flex justify-between items-center bg-white/5 backdrop-blur-sm border-b border-white/5 shadow-sm">
                <button
                    onClick={() => router.push('/game')}
                    className="p-3 bg-white/5 hover:bg-white/10 rounded-xl transition-all border border-white/5 active:scale-95 group"
                >
                    <ArrowLeft className="text-gray-400 group-hover:text-white transition-colors" />
                </button>

                <div className="flex items-center gap-4">
                    <div className="flex flex-col items-end">
                        <span className="text-xs text-blue-400 font-bold tracking-widest uppercase">Score</span>
                        <div className="text-2xl font-black bg-clip-text text-transparent bg-gradient-to-r from-blue-400 to-purple-400 font-mono">
                            {score}
                        </div>
                    </div>
                    <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-blue-600 to-purple-600 flex items-center justify-center shadow-lg shadow-purple-500/20">
                        <Trophy className="text-white w-6 h-6" />
                    </div>
                </div>
            </header>

            <main className="relative z-10 flex-1 flex flex-col items-center justify-start pt-8 pb-12 px-4">

                {/* Level Progress */}
                <div className="mb-8 flex items-center gap-2">
                    {gameLevels.map((_, idx) => (
                        <div key={idx} className={`h-1.5 rounded-full transition-all duration-500 ${idx === currentLevelIdx ? "w-8 bg-blue-500 shadow-[0_0_10px_#3b82f6]" : idx < currentLevelIdx ? "w-4 bg-blue-900" : "w-2 bg-white/10"}`}></div>
                    ))}
                </div>

                {/* Hint Card */}
                <div className="relative w-full max-w-sm mb-12 group">
                    <div className="absolute -inset-0.5 bg-gradient-to-r from-pink-600 to-purple-600 rounded-2xl opacity-50 group-hover:opacity-75 blur transition duration-500"></div>
                    <div className="relative bg-[#131426] rounded-xl p-6 border border-white/10 shadow-2xl">
                        <div className="flex items-center justify-between mb-2">
                            <div className="flex items-center gap-2 text-xs font-bold text-gray-500 uppercase tracking-widest">
                                <Zap className="w-4 h-4 text-yellow-500" />
                                Level {currentLevelIdx + 1}
                            </div>
                            <div className="text-xs font-bold text-purple-400">{level.word.length} Letters</div>
                        </div>
                        <p className="text-lg md:text-xl font-medium text-gray-200 leading-snug">
                            {level.hint}
                        </p>
                    </div>
                </div>

                {/* Word Display Slots */}
                <div className="flex justify-center gap-3 mb-10 min-h-[64px]">
                    {targetWord.split('').map((_, i) => (
                        <div
                            key={i}
                            className={`
                                w-12 h-14 md:w-14 md:h-16 rounded-xl border-2 flex items-center justify-center text-3xl font-black transition-all duration-300
                                ${selectedLetters.length > i
                                    ? "bg-white text-black border-white shadow-[0_0_20px_rgba(255,255,255,0.3)] scale-110"
                                    : "bg-white/5 border-white/10 text-transparent"
                                }
                                ${isComplete ? "bg-green-500 border-green-400 text-white !shadow-[0_0_30px_rgba(34,197,94,0.4)]" : ""}
                            `}
                        >
                            {selectedLetters.length > i ? shuffledLetters[selectedLetters[i]].char : (isComplete ? targetWord[i] : "")}
                        </div>
                    ))}
                </div>

                {/* Circular Interaction Area */}
                <div className="relative mb-8">
                    {/* Controls (Absolute positioned around) */}
                    <button
                        onClick={() => {
                            const shuffled = [...shuffledLetters];
                            for (let i = shuffled.length - 1; i > 0; i--) {
                                const j = Math.floor(Math.random() * (i + 1));
                                [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
                            }
                            setShuffledLetters(shuffled);
                            setSelectedLetters([]);
                            if (navigator.vibrate) navigator.vibrate(5);
                        }}
                        className="absolute left-[-20px] bottom-[20px] p-3 rounded-full bg-white/5 hover:bg-white/10 border border-white/10 text-white/50 hover:text-white transition-all active:scale-95"
                    >
                        <RefreshCw size={20} />
                    </button>

                    <button
                        onClick={() => {
                            if (isFinishing) return;
                            toast("Skipped Level", { icon: '⏭️' });
                            if (currentLevelIdx < gameLevels.length - 1) {
                                setCurrentLevelIdx(prev => prev + 1);
                            } else {
                                finishGame(score);
                            }
                        }}
                        className="absolute right-[-20px] bottom-[20px] p-3 rounded-full bg-white/5 hover:bg-white/10 border border-white/10 text-white/50 hover:text-white transition-all active:scale-95"
                    >
                        <SkipForward size={20} />
                    </button>

                    <div
                        className="relative w-[320px] h-[320px] rounded-full bg-[#1e2038]/50 backdrop-blur-md border border-white/5 shadow-2xl"
                        ref={containerRef}
                        onPointerUp={handlePointerUp}
                        onPointerLeave={handlePointerUp}
                        onPointerMove={handlePointerMove}
                    >
                        {/* SVG Line Layer */}
                        <svg className="absolute inset-0 w-full h-full pointer-events-none z-0">
                            <path
                                d={currentPath}
                                stroke="url(#gradient)"
                                strokeWidth="8"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                fill="none"
                                className="drop-shadow-[0_0_10px_rgba(59,130,246,0.5)]"
                                style={{ stroke: '#60a5fa', opacity: 0.8 }}
                            />
                        </svg>

                        {/* Letter Tiles */}
                        {shuffledLetters.map((item, index) => {
                            const angle = (index / shuffledLetters.length) * 2 * Math.PI - Math.PI / 2;
                            const x = CENTER_X + CIRCLE_RADIUS * Math.cos(angle) - 30; // Half width
                            const y = CENTER_Y + CIRCLE_RADIUS * Math.sin(angle) - 30;
                            const isSelected = selectedLetters.includes(index);

                            return (
                                <div
                                    key={index}
                                    ref={el => tilesRef.current[index] = el}
                                    style={{ left: x, top: y }}
                                    onPointerDown={(e) => handlePointerDown(index, e)}
                                    // onPointerEnter handled by parent move for smooth dragging
                                    className={`
                                        absolute w-[60px] h-[60px] rounded-2xl flex items-center justify-center text-2xl font-black cursor-pointer select-none touch-none transition-all duration-200 z-10
                                        ${isSelected
                                            ? "bg-blue-500 text-white scale-110 shadow-[0_0_20px_#3b82f6] -translate-y-2"
                                            : "bg-white text-gray-900 shadow-lg hover:scale-105 active:scale-95"
                                        }
                                    `}
                                >
                                    {item.char}
                                </div>
                            );
                        })}
                    </div>
                </div>

                <div className="text-center text-white/20 text-xs font-mono tracking-[0.2em]">
                    DRAG TO CONNECT
                </div>

            </main>
        </div>
    );
};

export default WordConnectGame;
