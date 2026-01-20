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
    const startTimeRef = useRef(0);
    const handleSkipRef = useRef<() => void>(); // Ref to access handleSkip inside effect

    useEffect(() => {
        // Shuffle and pick 10 levels on mount
        const shuffled = [...WORD_CONNECT_DATA].sort(() => 0.5 - Math.random());
        setGameLevels(shuffled.slice(0, 10));
        startTimeRef.current = Date.now();
    }, []);

    const [timeLeft, setTimeLeft] = useState(15); // 15 seconds per word (Blitz Mode)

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
        setTimeLeft(15); // Reset timer for new level
    }, [currentLevelIdx, gameLevels]); // Re-run when level index changes or levels are loaded

    // -- Handlers --
    const handleSkip = () => {
        toast("Level Skipped", { icon: '⏩' });
        if (currentLevelIdx < gameLevels.length - 1) {
            setCurrentLevelIdx(prev => prev + 1);
        } else {
            finishGame(false); // No bonus for skipping last?
        }
    };
    handleSkipRef.current = handleSkip;

    // -- Timer Logic --
    useEffect(() => {
        if (isFinishing || isComplete) return;

        if (timeLeft <= 0) {
            // Time Invalid - Skip Level automatically
            toast("Times Up!", { icon: '⏰' });
            handleSkip(); // Trigger skip logic
            return;
        }

        const timer = setInterval(() => {
            setTimeLeft((prev) => prev - 1);
        }, 1000);

        return () => clearInterval(timer);
    }, [timeLeft, isFinishing, isComplete]);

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

    const handleShuffle = () => {
        const shuffled = [...shuffledLetters].sort(() => 0.5 - Math.random());
        setShuffledLetters(shuffled);
        if (navigator.vibrate) navigator.vibrate(10);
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
                finishGame(true); // All levels completed successfully
            }
        } else {
            // toast.error("Try again", { icon: '❌', style: { background: '#333', color: '#fff' } });
        }
    };

    const finishGame = async (isWin: boolean) => {
        if (isFinishing) return;
        setIsFinishing(true);

        // DEBUG LOGGING - Using console.log to debug query params
        console.log("Finishing Game. Router Query:", router.query);
        console.log("Mode:", router.query.mode);
        console.log("BattleId:", router.query.battleId);

        const durationSeconds = Math.floor((Date.now() - startTimeRef.current) / 1000); // Use startTimeRef.current
        const finalScore = score; // Use current score

        toast.success(`Game Finished! Score: ${finalScore} (${durationSeconds}s)`, { duration: 3000 });
        if (address) {
            try {
                if (router.query.mode === 'practice') {
                    // Practice Mode - No Submission
                    toast("Practice Run Complete! No score saved.", { icon: '🎯', style: { borderRadius: '10px', background: '#333', color: '#fff' } });
                    setTimeout(() => router.back(), 2500);
                } else if (router.query.mode === 'tournament') {
                    // Tournament Submission
                    const res = await fetch('/api/tournaments/submit_score', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({
                            tournamentId: router.query.tournamentId,
                            matchId: router.query.matchId,
                            score: finalScore,
                            timeTaken: durationSeconds,
                            userWallet: address
                        })
                    });
                    const data = await res.json();
                    if (data.success) {
                        toast.success("Tournament Score Submitted! 🏆");
                        setTimeout(() => router.push('/tournaments'), 2000);
                    } else {
                        toast.error(data.error || "Submission failed");
                        setIsFinishing(false);
                    }
                } else if (router.query.mode === 'battle' || router.query.mode === 'pvp') {
                    // 1v1 Battle Submission
                    console.log("Submitting Battle Score:", { battleId: router.query.battleId, score: finalScore });
                    await submitGameScore({
                        player_wallet: address,
                        game_type: 'word-connect',
                        score: finalScore,
                        battleId: router.query.battleId // Pass battleId!
                    });
                    toast.success("Battle Score Submitted! ⚔️");
                    setTimeout(() => router.push(`/battle/${router.query.battleId}`), 2000);
                } else {
                    // Standard Arcade Log
                    await submitGameScore({
                        player_wallet: address,
                        game_type: 'word-connect',
                        score: finalScore
                    });
                    toast.success("Score Saved! +5 XP 🚀", { duration: 2000 });
                    setTimeout(() => router.push('/game'), 2000);
                }
            } catch (e) {
                console.error(e);
                toast.error("Failed to save score");
                setIsFinishing(false);
            }
        } else {
            toast('Connect wallet to save score!', { icon: '👛' });
        }
    };

    if (!level) return <div className="h-full flex items-center justify-center">Loading...</div>;

    return (
        <div className="bg-[#0f1021] text-white flex flex-col h-[calc(100dvh-130px)] w-full rounded-2xl overflow-hidden shadow-2xl border border-white/5">
            <Head>
                <title>Word Connect</title>
                <meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=0" />
            </Head>
            <Toaster position="top-center" />

            {/* Compact Header */}
            <div className="px-4 py-2 flex items-center justify-between bg-[#1e2030] border-b border-white/5 z-10">
                <button onClick={() => router.back()} className="p-1.5 hover:bg-white/10 rounded-lg transition-colors">
                    <ArrowLeft className="w-5 h-5" />
                </button>
                <div className="flex items-center gap-3">
                    <div className={`flex items-center gap-1 px-2 py-1 rounded-full border text-xs font-mono font-bold ${timeLeft <= 5 ? 'bg-red-500/20 border-red-500 text-red-500 animate-pulse' : 'bg-white/10 border-white/10 text-blue-300'}`}>
                        ⏰ {timeLeft}
                    </div>
                    <div className="flex items-center gap-2 bg-black/20 px-2 py-1 rounded-full border border-white/5 text-xs">
                        <Trophy className="w-3 h-3 text-yellow-400" />
                        <span className="font-bold font-mono">{score}</span>
                    </div>
                    <div className="bg-blue-500/20 text-blue-400 px-2 py-1 rounded-full text-[10px] font-bold uppercase">
                        Lvl {currentLevelIdx + 1}
                    </div>
                </div>
            </div>

            {/* Game Area */}
            <div className="flex-1 flex flex-col relative overflow-hidden">
                {/* Hint/Word Display - Reduced Spacing */}
                <div className="flex-col items-center justify-center p-2 space-y-4 mt-8 mb-4">
                    <div className="text-gray-500 uppercase tracking-widest text-[10px] font-bold text-center px-4">
                        {level.hint}
                    </div>

                    {/* Word Slots - Scale down slightly */}
                    <div className="flex gap-1.5 scale-90 origin-center">
                        {targetWord.split('').map((_, i) => (
                            <div
                                key={i}
                                className={`w-12 h-14 rounded-lg flex items-center justify-center text-2xl font-black border-2 transition-all ${isComplete
                                    ? 'bg-green-500 border-green-400 text-white animate-bounce'
                                    : 'bg-white/5 border-white/10 text-white'
                                    }`}
                                style={{ animationDelay: `${i * 100}ms` }}
                            >
                                {isComplete ? targetWord[i] : ''}
                            </div>
                        ))}
                    </div>

                    {/* Current Selection Preview */}
                    <div className="h-8">
                        {selectedLetters.length > 0 && (
                            <div className="text-2xl font-bold tracking-widest text-blue-400 animate-pulse">
                                {selectedLetters.map(idx => shuffledLetters[idx].char).join('')}
                            </div>
                        )}
                    </div>
                </div>

                {/* Interaction Wheel */}
                <div className="flex-1 min-h-[300px] relative flex items-start justify-center bg-gradient-to-t from-black/50 to-transparent pb-4 pt-4">

                    <div
                        ref={containerRef}
                        className="relative w-[300px] h-[300px] touch-none select-none scale-90 md:scale-100 transition-transform origin-center"
                        onPointerMove={handlePointerMove}
                        onPointerUp={handlePointerUp}
                        onPointerLeave={handlePointerUp}
                    >
                        {/* Connecting Line (SVG) */}
                        <svg className="absolute inset-0 w-full h-full pointer-events-none drop-shadow-[0_0_15px_rgba(59,130,246,0.5)]">
                            <path
                                d={currentPath}
                                fill="none"
                                stroke="#3b82f6"
                                strokeWidth="8"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                className="transition-all duration-75"
                            />
                        </svg>

                        {/* Letters */}
                        {shuffledLetters.map((item, i) => {
                            const angle = (2 * Math.PI * i) / shuffledLetters.length - Math.PI / 2;
                            const x = CENTER_X + CIRCLE_RADIUS * Math.cos(angle);
                            const y = CENTER_Y + CIRCLE_RADIUS * Math.sin(angle);
                            const isSelected = selectedLetters.includes(i);

                            return (
                                <div
                                    key={i}
                                    ref={el => tilesRef.current[i] = el}
                                    className={`absolute w-14 h-14 md:w-16 md:h-16 rounded-full flex items-center justify-center text-xl md:text-2xl font-bold cursor-pointer transition-all duration-200 select-none shadow-lg ${isSelected
                                        ? 'bg-blue-500 text-white scale-110 shadow-blue-500/50 ring-4 ring-blue-400/30'
                                        : 'bg-white text-gray-900 hover:scale-105'
                                        }`}
                                    style={{
                                        left: x - 32,
                                        top: y - 32,
                                        transform: isSelected ? 'scale(1.15)' : 'scale(1)'
                                    }}
                                    onPointerDown={(e) => handlePointerDown(i, e)}
                                >
                                    {item.char}
                                </div>
                            );
                        })}
                    </div>

                    {/* Floating Controls Bar */}
                    {/* Shuffle (Bottom Left) */}
                    <button
                        onClick={handleShuffle}
                        className="absolute bottom-4 left-4 flex flex-col items-center justify-center w-12 h-12 rounded-full bg-black/40 hover:bg-black/60 active:scale-95 transition-all border border-white/10 backdrop-blur-md shadow-xl z-30 group"
                    >
                        <RefreshCw className="w-4 h-4 text-blue-400 group-hover:rotate-180 transition-transform duration-500" />
                        <span className="text-[8px] font-bold text-gray-400 mt-0.5 tracking-wider">MIX</span>
                    </button>

                    {/* Skip (Bottom Right) */}
                    <button
                        onClick={handleSkip}
                        className="absolute bottom-4 right-4 flex flex-col items-center justify-center w-12 h-12 rounded-full bg-black/40 hover:bg-black/60 active:scale-95 transition-all border border-white/10 backdrop-blur-md shadow-xl z-30 group"
                    >
                        <SkipForward className="w-4 h-4 text-pink-400 group-hover:translate-x-1 transition-transform" />
                        <span className="text-[8px] font-bold text-gray-400 mt-0.5 tracking-wider">SKIP</span>
                    </button>
                </div>
            </div>
        </div>
    );
};

export default WordConnectGame;
