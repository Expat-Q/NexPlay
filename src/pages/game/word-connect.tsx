import React, { useState, useRef, useEffect } from 'react';
import Head from 'next/head';
import { useRouter } from 'next/router';
import { useAccount } from 'wagmi';
import { ArrowLeft, RefreshCw, Trophy, Zap, SkipForward, HelpCircle, BookOpen } from 'lucide-react';
import { Toaster, toast } from 'react-hot-toast';
import { submitGameScore } from '@/lib/backendApi';
import { WORD_CONNECT_DATA } from '@/data/word-connect';
import { useResponsiveSize } from '@/hooks/useResponsiveSize';
import { ViewportManager } from '@/utils/ViewportManager';
import { TouchManager } from '@/utils/TouchManager';
import { GamePageLayout } from '@/components/GamePageLayout'; // Changed import
import GameRulesModal from '@/components/game/GameRulesModal';

const WordConnectGame = () => {
    const router = useRouter();
    const { address } = useAccount();
    const responsive = useResponsiveSize();

    const [currentLevelIdx, setCurrentLevelIdx] = useState(0);
    const [score, setScore] = useState(0);
    const [selectedLetters, setSelectedLetters] = useState<number[]>([]); // Indices of selected tiles
    const [currentPath, setCurrentPath] = useState<string>(""); // SVG path string
    const [isDragging, setIsDragging] = useState(false);
    const [shuffledLetters, setShuffledLetters] = useState<{ char: string, id: number }[]>([]);
    const [isComplete, setIsComplete] = useState(false);
    const [isFinishing, setIsFinishing] = useState(false);
    const [showRules, setShowRules] = useState(false); // Rules Modal State

    // Randomly selected 10 levels for this session
    const [gameLevels, setGameLevels] = useState<typeof WORD_CONNECT_DATA>([]);

    // Responsive layout dimensions
    const [circleDimensions, setCircleDimensions] = useState({
        radius: 120,
        centerX: 160,
        centerY: 160,
        containerSize: 320
    });

    const containerRef = useRef<HTMLDivElement>(null);
    const tilesRef = useRef<(HTMLDivElement | null)[]>([]);

    const level = gameLevels[currentLevelIdx];
    const targetWord = level?.word || "";

    // Initialize viewport and responsive circle
    useEffect(() => {
        ViewportManager.setViewportMeta(ViewportManager.getGameViewportConfig());

        const updateCircleSize = () => {
            const width = window.innerWidth;
            const height = window.innerHeight;

            // Smarter sizing: Check available vertical space
            // Reserve space for Header (~80px) + Word Display (~150px) + Footer/Buttons (~100px)
            const availableHeight = height - 330;
            const availableWidth = width - 32;

            const size = Math.min(availableWidth, availableHeight, 400); // Cap at 400px
            const finalSize = Math.max(size, 260); // Min size 260px

            setCircleDimensions({
                radius: finalSize * 0.35, // 35% of container for radius
                centerX: finalSize / 2,
                centerY: finalSize / 2,
                containerSize: finalSize
            });
        };

        updateCircleSize();
        // Use ResizeObserver for more robust resizing
        const resizeObserver = new ResizeObserver(() => {
            // Defer slightly to avoid thrashing
            requestAnimationFrame(updateCircleSize);
        });
        resizeObserver.observe(document.body);

        return () => {
            resizeObserver.disconnect();
            ViewportManager.cleanup();
        };
    }, []);

    // Setup touch targets
    useEffect(() => {
        const buttons = document.querySelectorAll('[data-wordconnect-button]');
        const tiles = document.querySelectorAll('[data-wordconnect-tile]');

        TouchManager.setupTouchTargets([
            ...Array.from(buttons) as HTMLElement[],
            ...Array.from(tiles) as HTMLElement[]
        ]);

        return () => {
            TouchManager.clearTouchTargets();
        };
    }, [shuffledLetters]);



    // -- Init Session --
    const startTimeRef = useRef(0);
    const handleSkipRef = useRef<() => void>(); // Ref to access handleSkip inside effect

    useEffect(() => {
        // Shuffle and pick 10 levels on mount
        const shuffled = [...WORD_CONNECT_DATA].sort(() => 0.5 - Math.random());
        setGameLevels(shuffled.slice(0, 10));
        startTimeRef.current = Date.now();

        // Auto-show rules on first visit could be added here
        if (!localStorage.getItem('has_seen_wordconnect_rules')) {
            setShowRules(true);
            localStorage.setItem('has_seen_wordconnect_rules', 'true');
        }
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
            x: rect.left - containerRect.left + rect.width / 2 + 6, // +6 temp fix for offset visual 
            y: rect.top - containerRect.top + rect.height / 2 + 6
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
        TouchManager.provideFeedback('tap');
    };

    const handlePointerEnter = (index: number) => {
        if (!isDragging) return;
        if (selectedLetters.includes(index)) {
            // Backtracking logic 
            if (selectedLetters.length > 1 && selectedLetters[selectedLetters.length - 2] === index) {
                const newSelected = selectedLetters.slice(0, -1);
                setSelectedLetters(newSelected);
                updatePath(newSelected);
                TouchManager.provideFeedback('tap');
            }
            return;
        }
        const newSelected = [...selectedLetters, index];
        setSelectedLetters(newSelected);
        updatePath(newSelected);
        TouchManager.provideFeedback('selection');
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
        TouchManager.provideFeedback('tap');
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
                        battleId: router.query.battleId as string// Pass battleId!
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

    const MIN_TOUCH_TARGET = 44;
    const spacing = responsive.getResponsiveSpacing();
    const fontSizes = responsive.getResponsiveFontSizes();

    // Helper for non-existent keys (XS, XL, etc mappings)
    const spacingXS = Math.round(spacing.small * 0.5);
    const fontSizeXS = Math.round(fontSizes.small * 0.8);
    const fontSizeXL = fontSizes.xlarge;
    const fontSize2XL = Math.round(fontSizes.xlarge * 1.25);

    if (!level) return <div className="h-full flex items-center justify-center">Loading...</div>;

    const GameHeader = (
        <div className="flex w-full items-center justify-between">
            {/* Left: Back & Lvl */}
            <div className="flex items-center gap-2">
                <button
                    onClick={() => router.back()}
                    className="w-8 h-8 rounded-full bg-white/5 flex items-center justify-center active:scale-95 transition-transform"
                >
                    <ArrowLeft className="text-white/70" size={20} />
                </button>
                <div className="bg-blue-500/20 text-blue-400 rounded-full font-bold uppercase"
                    style={{
                        padding: `${spacingXS}px ${spacing.small}px`,
                        fontSize: fontSizeXS
                    }}>
                    Lvl {currentLevelIdx + 1}
                </div>
            </div>

            {/* Score & Timer */}
            <div className="flex items-center gap-3">
                <div className="flex items-center gap-2 bg-black/20 rounded-full border border-white/5"
                    style={{
                        padding: `${spacingXS}px ${spacing.small}px`,
                        fontSize: fontSizeXS
                    }}>
                    <Trophy className="text-yellow-400" size={16} />
                    <span className="font-bold font-mono">{score}</span>
                </div>

                <div className={`flex items-center gap-1 rounded-full border font-mono font-bold ${timeLeft <= 5 ? 'bg-red-500/20 border-red-500 text-red-500 animate-pulse' : 'bg-white/10 border-white/10 text-blue-300'}`}
                    style={{
                        padding: `${spacingXS}px ${spacing.small}px`,
                        fontSize: fontSizeXS
                    }}>
                    ⏰ {timeLeft}
                </div>
            </div>

            {/* Rules Button */}
            <button
                onClick={() => setShowRules(true)}
                className="w-8 h-8 rounded-full bg-white/5 flex items-center justify-center active:scale-95 transition-transform"
            >
                <HelpCircle className="text-white/50" size={20} />
            </button>
        </div>
    );

    return (
        <GamePageLayout
            title="Word Link"
            header={GameHeader}
            className="bg-[#0a0b1e]"
        >
            <Head>
                <title>Word Link</title>
            </Head>

            {/* Main Content Flex Column - No Scroll */}
            <div className="flex flex-col w-full h-full max-w-md mx-auto relative">

                {/* 1. Word Display Area (Flexible) */}
                <div className="flex-1 flex flex-col items-center justify-start w-full pt-2" style={{ minHeight: '120px' }}>

                    {/* Word Slots */}
                    <div className="flex gap-1.5 origin-center justify-center flex-wrap px-4"
                        style={{ maxWidth: '100%' }}>
                        {targetWord.split('').map((_, i) => (
                            <div
                                key={i}
                                className={`rounded-lg flex items-center justify-center font-black border-2 transition-all duration-300 ${isComplete
                                    ? 'bg-green-500 border-green-400 text-white animate-bounce'
                                    : 'bg-white/5 border-white/10 text-white'
                                    }`}
                                style={{
                                    width: Math.max(36, responsive.width * 0.08),
                                    height: Math.max(42, responsive.width * 0.1),
                                    fontSize: fontSizeXL,
                                    animationDelay: `${i * 100}ms`
                                }}
                            >
                                {isComplete ? targetWord[i] : ''}
                            </div>
                        ))}
                    </div>

                    {/* Hint (Moved Below Slots) */}
                    <div className="text-gray-500 uppercase tracking-widest font-bold text-center mt-6 mb-2"
                        style={{
                            fontSize: fontSizeXS,
                            paddingLeft: spacing.small,
                            paddingRight: spacing.small
                        }}>
                        {level.hint}
                    </div>

                    {/* Selection Preview */}
                    <div className="h-8 mt-2 flex items-center justify-center">
                        {selectedLetters.length > 0 && (
                            <div className="font-bold tracking-widest text-blue-400 animate-pulse bg-blue-500/10 px-4 py-1 rounded-full border border-blue-500/20"
                                style={{ fontSize: fontSizes.medium }}>
                                {selectedLetters.map(idx => shuffledLetters[idx].char).join('')}
                            </div>
                        )}
                    </div>
                </div>

                {/* 2. Interaction Wheel Area (Fixed / Flexible) */}
                <div className="shrink-0 flex flex-col items-center justify-end w-full pb-safe"
                    style={{
                        paddingBottom: spacing.xlarge, // INCREASED padding to lift wheel up
                        paddingTop: spacing.small
                    }}>

                    <div className="relative flex items-center justify-center"
                        style={{
                            width: circleDimensions.containerSize,
                            height: circleDimensions.containerSize,
                        }}>

                        {/* Controls positioned relative to wheel */}
                        {/* Shuffle (Left) */}
                        <button
                            onClick={handleShuffle}
                            className="absolute bottom-2 left-0 flex flex-col items-center justify-center rounded-full bg-black/80 hover:bg-black active:scale-95 transition-all border border-white/10 shadow-xl z-30 group"
                            style={{
                                width: 64, // INCREASED SIZE
                                height: 64, // INCREASED SIZE
                                transform: 'translateX(-25%)'
                            }}
                            data-wordconnect-button="shuffle"
                        >
                            <RefreshCw className="text-blue-400 group-hover:rotate-180 transition-transform duration-500"
                                size={28} />
                        </button>

                        {/* Skip (Right) */}
                        <button
                            onClick={handleSkip}
                            className="absolute bottom-2 right-0 flex flex-col items-center justify-center rounded-full bg-black/80 hover:bg-black active:scale-95 transition-all border border-white/10 shadow-xl z-30 group"
                            style={{
                                width: 64, // INCREASED SIZE
                                height: 64, // INCREASED SIZE
                                transform: 'translateX(25%)'
                            }}
                            data-wordconnect-button="skip"
                        >
                            <SkipForward className="text-pink-400 group-hover:translate-x-1 transition-transform"
                                size={28} />
                        </button>

                        {/* Wheel */}
                        <div
                            ref={containerRef}
                            className="relative touch-none select-none w-full h-full bg-[#1e2030]/50 rounded-full border border-white/5 shadow-2xl backdrop-blur-sm"
                            onPointerMove={handlePointerMove}
                            onPointerUp={handlePointerUp}
                            onPointerLeave={handlePointerUp}
                        >
                            {/* Connecting Line (SVG) */}
                            <svg className="absolute inset-0 w-full h-full pointer-events-none drop-shadow-[0_0_15px_rgba(59,130,246,0.5)]" style={{ overflow: 'visible' }}>
                                <path
                                    d={currentPath}
                                    fill="none"
                                    stroke="#3b82f6"
                                    strokeWidth={8}
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                    className="transition-all duration-75"
                                />
                            </svg>

                            {/* Letters */}
                            {shuffledLetters.map((item, i) => {
                                const angle = (2 * Math.PI * i) / shuffledLetters.length - Math.PI / 2;
                                const x = circleDimensions.centerX + circleDimensions.radius * Math.cos(angle);
                                const y = circleDimensions.centerY + circleDimensions.radius * Math.sin(angle);
                                const isSelected = selectedLetters.includes(i);

                                const tileSize = Math.max(MIN_TOUCH_TARGET, circleDimensions.containerSize * 0.16);
                                // Offset by -tileSize/2 to center
                                const left = x - tileSize / 2;
                                const top = y - tileSize / 2;

                                return (
                                    <div
                                        key={i}
                                        ref={el => tilesRef.current[i] = el}
                                        className={`absolute rounded-full flex items-center justify-center font-bold cursor-pointer transition-all duration-200 select-none shadow-lg ${isSelected
                                            ? 'bg-blue-500 text-white scale-110 shadow-blue-500/50 ring-4 ring-blue-400/30'
                                            : 'bg-white text-gray-900 hover:scale-105'
                                            }`}
                                        style={{
                                            left: left,
                                            top: top,
                                            width: tileSize,
                                            height: tileSize,
                                            fontSize: Math.max(16, tileSize * 0.5),
                                            transform: isSelected ? 'scale(1.15)' : 'scale(1)'
                                        }}
                                        onPointerDown={(e) => handlePointerDown(i, e)}
                                        data-wordconnect-tile={i}
                                    >
                                        {item.char}
                                    </div>
                                );
                            })}
                        </div>
                    </div>
                </div>

                <GameRulesModal
                    isOpen={showRules}
                    onClose={() => setShowRules(false)}
                    rules={[
                        {
                            icon: <BookOpen className="text-yellow-400" />,
                            title: "Connect Letters",
                            description: "Swipe to connect letters and form the target word.",
                            color: "yellow"
                        },
                        {
                            icon: <RefreshCw className="text-blue-400" />,
                            title: "Mix It Up",
                            description: "Tap Mix to shuffle the letters if you get stuck.",
                            color: "blue"
                        },
                        {
                            icon: <SkipForward className="text-pink-400" />,
                            title: "Skip",
                            description: "Skip hard words but lose out on the speed bonus.",
                            color: "pink"
                        }
                    ]}
                />

            </div>
        </GamePageLayout>
    );
};

export default WordConnectGame;
