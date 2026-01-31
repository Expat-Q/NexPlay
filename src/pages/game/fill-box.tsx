import React, { useState, useEffect, useRef } from 'react';
import Head from 'next/head';
import { useRouter } from 'next/router';
import { useAccount } from 'wagmi';
import { Clock, Trophy, Zap, BookOpen, AlertTriangle, FastForward, HelpCircle, ArrowLeft } from 'lucide-react';
import { Toaster, toast } from 'react-hot-toast';
import { submitGameScore } from '@/lib/backendApi';
import { FILL_BOX_DATA } from '@/data/fill-box';
import { useResponsiveSize } from '@/hooks/useResponsiveSize';
import { ViewportManager } from '@/utils/ViewportManager';
import { TouchManager } from '@/utils/TouchManager';
import { GamePageLayout } from '@/components/GamePageLayout';
import GameRulesModal from '@/components/game/GameRulesModal';

const FillBoxGame = () => {
    const router = useRouter();
    const { address } = useAccount();
    const inputRef = useRef<HTMLInputElement>(null);
    const containerRef = useRef<HTMLDivElement>(null);
    const responsive = useResponsiveSize();

    const [levelIdx, setLevelIdx] = useState(0);
    const [score, setScore] = useState(0);
    const [answer, setAnswer] = useState("");
    const [timeLeft, setTimeLeft] = useState(15);
    const [isActive, setIsActive] = useState(false);
    const [gameState, setGameState] = useState<'start' | 'playing' | 'end'>('start');
    const [attempts, setAttempts] = useState(0);
    const [keyboardHeight, setKeyboardHeight] = useState(0);
    const [showRules, setShowRules] = useState(false);

    // Randomly selected 10 questions for this session
    const [gameQuestions, setGameQuestions] = useState<typeof FILL_BOX_DATA>([]);

    // Initialize viewport and keyboard handling
    useEffect(() => {
        ViewportManager.setViewportMeta(ViewportManager.getGameViewportConfig());

        // Keyboard height detection for mobile
        const handleResize = () => {
            // Note: GamePageLayout handles the main 100dvh, but we need to adjust for keyboard
            // specifically for the input field visibility if needed.
            if (window.visualViewport) {
                const viewportHeight = window.visualViewport.height;
                const windowHeight = window.innerHeight;
                const heightDiff = windowHeight - viewportHeight;

                if (heightDiff > 150) {
                    setKeyboardHeight(heightDiff);
                    // Scroll input into view when keyboard opens
                    setTimeout(() => {
                        inputRef.current?.scrollIntoView({
                            behavior: 'smooth',
                            block: 'center'
                        });
                    }, 100);
                } else {
                    setKeyboardHeight(0);
                }
            }
        };

        // Listen for viewport changes (keyboard open/close)
        if (window.visualViewport) {
            window.visualViewport.addEventListener('resize', handleResize);
        } else {
            window.addEventListener('resize', handleResize);
        }

        return () => {
            if (window.visualViewport) {
                window.visualViewport.removeEventListener('resize', handleResize);
            } else {
                window.removeEventListener('resize', handleResize);
            }
            ViewportManager.cleanup();
        };
    }, []);

    // Setup touch targets
    useEffect(() => {
        const buttons = document.querySelectorAll('[data-fillbox-button]');
        TouchManager.setupTouchTargets(Array.from(buttons) as HTMLElement[]);

        return () => {
            TouchManager.clearTouchTargets();
        };
    }, [gameState]);

    useEffect(() => {
        // Shuffle and pick 10 questions on mount
        const shuffled = [...FILL_BOX_DATA].sort(() => 0.5 - Math.random());
        setGameQuestions(shuffled.slice(0, 10));

        // Auto-show rules
        if (!localStorage.getItem('has_seen_fillbox_rules')) {
            setShowRules(true);
            localStorage.setItem('has_seen_fillbox_rules', 'true');
        }
    }, []);

    const currentQuestion = gameQuestions[levelIdx];

    const finishGame = React.useCallback(async (finalScore: number) => {
        setGameState('end');
        setIsActive(false);
        try {
            if (address) {
                await submitGameScore({
                    // team_id: "arcade_multiplier", 
                    player_wallet: address,
                    score: finalScore,
                    sport: "fill-box",
                    game_type: "fill-box",
                    battleId: router.query.battleId as string
                });
            }
            setTimeout(() => router.push(router.query.battleId ? `/battle/${router.query.battleId}` : '/game'), 2000);
        } catch (e) { console.error(e); }
    }, [address, router]);

    const nextLevel = React.useCallback(() => {
        if (levelIdx < gameQuestions.length - 1) {
            setLevelIdx(prev => prev + 1);
            setAnswer("");
            setTimeLeft(15);
            setAttempts(0);
        } else {
            finishGame(score);
        }
    }, [levelIdx, gameQuestions.length, finishGame, score]);

    const handleFail = React.useCallback((manualSkip = false) => {
        if (manualSkip) {
            nextLevel();
            return;
        }
        const newAttempts = attempts + 1;
        setAttempts(newAttempts);

        if (newAttempts >= 2) {
            toast.error("2 Failed Attempts. Moving on...", { duration: 2000 });
            setTimeout(() => nextLevel(), 1000);
        } else {
            toast("Try again!", { icon: '⚠️' });
            setAnswer("");
            setTimeLeft(15);
        }
    }, [attempts, nextLevel]);

    const handleSuccess = React.useCallback(() => {
        const bonus = Math.floor(timeLeft * 10);
        const newScore = score + 500 + bonus;
        setScore(newScore);
        toast.success("Correct! +Points", { duration: 1000, icon: '⚡' });

        if (levelIdx < gameQuestions.length - 1) {
            nextLevel();
        } else {
            finishGame(newScore);
        }
    }, [timeLeft, score, levelIdx, gameQuestions.length, nextLevel, finishGame]);


    // Timer
    useEffect(() => {
        let interval: NodeJS.Timeout;
        if (gameState === 'playing' && timeLeft > 0) {
            interval = setInterval(() => {
                setTimeLeft(curr => curr - 0.1);
            }, 100);
        } else if (timeLeft <= 0 && gameState === 'playing') {
            handleFail();
        }
        return () => clearInterval(interval);
    }, [timeLeft, gameState, handleFail]);

    // Check Answer
    useEffect(() => {
        if (!currentQuestion) return;
        const normalizedInput = answer.toUpperCase();
        if (normalizedInput === currentQuestion.answer) {
            handleSuccess();
        }
    }, [answer, currentQuestion, handleSuccess]);

    // Auto-focus input
    useEffect(() => {
        if (gameState === 'playing') {
            inputRef.current?.focus();
        }
    }, [gameState, levelIdx]);

    const startGame = () => {
        setGameState('playing');
        setIsActive(true);
        setTimeLeft(15);
        setAnswer("");
    };

    // Loading state if needed
    if (gameState !== 'start' && gameQuestions.length === 0) {
        return <div className="h-full flex items-center justify-center text-gray-500">Loading trivia...</div>;
    }

    const MIN_TOUCH_TARGET = 44;
    const spacing = responsive.getResponsiveSpacing();
    const fontSizes = responsive.getResponsiveFontSizes();

    // Helper for non-existent keys (XS, XL, etc mappings)
    const spacingXS = Math.round(spacing.small * 0.5);
    const fontSizeXS = Math.round(fontSizes.small * 0.8);
    const fontSizeXL = fontSizes.xlarge;
    const fontSize2XL = Math.round(fontSizes.xlarge * 1.25);
    const fontSize4XL = Math.round(fontSizes.xlarge * 2);
    const iconSize = Math.max(24, fontSizes.large);

    const GameHeader = (
        <div className="flex w-full items-center justify-between">
            <div className="flex items-center gap-2">
                <button
                    onClick={() => router.back()}
                    className="w-8 h-8 rounded-full bg-white/5 flex items-center justify-center active:scale-95 transition-transform mr-2"
                >
                    <ArrowLeft className="text-white/70" size={20} />
                </button>
                <span className="text-blue-400 font-bold uppercase tracking-wider"
                    style={{ fontSize: fontSizeXS }}>Score</span>
                <span className="font-mono font-bold text-white"
                    style={{ fontSize: fontSizes.large }}>{score}</span>
            </div>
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
            title="Trivia Rush"
            header={GameHeader}
            className="bg-[#0a0b1e]"
            style={{
                height: keyboardHeight > 0 ? `calc(100dvh - ${keyboardHeight}px)` : '100dvh',
                transition: 'height 0.3s ease-in-out'
            }}
        >
            <Head>
                <title>Trivia Rush</title>
            </Head>

            {/* Background Ambience */}
            <div className="absolute inset-0 pointer-events-none overflow-hidden">
                <div className="absolute top-[-20%] right-[-20%] bg-blue-900/10 rounded-full blur-[80px] transition-colors"
                    style={{
                        width: Math.max(200, responsive.width * 0.6),
                        height: Math.max(200, responsive.width * 0.6)
                    }}></div>
                <div className="absolute bottom-[-20%] left-[-20%] bg-purple-900/10 rounded-full blur-[80px] transition-colors"
                    style={{
                        width: Math.max(200, responsive.width * 0.6),
                        height: Math.max(200, responsive.width * 0.6)
                    }}></div>
            </div>


            {/* Main Content Area */}
            <div className="flex-1 w-full flex flex-col items-center justify-center relative"
                style={{
                    paddingBottom: keyboardHeight > 0 ? spacing.small : spacing.large,
                }}>

                <div className="w-full mx-auto space-y-8 px-4"
                    style={{
                        maxWidth: Math.min(responsive.width - 32, 500),
                    }}>

                    {gameState === 'start' && (
                        <div className="text-center space-y-8 animate-fadeIn">
                            <div className="space-y-2">
                                <div className="text-blue-500 font-bold uppercase tracking-[0.3em]"
                                    style={{ fontSize: fontSizes.small }}>Knowledge Challenge</div>
                                <h1 className="font-black text-transparent bg-clip-text bg-gradient-to-b from-white to-gray-500"
                                    style={{ fontSize: fontSize4XL }}>
                                    TRIVIA RUSH
                                </h1>
                            </div>

                            <div className="bg-white/5 rounded-2xl border border-white/10 shadow-xl"
                                style={{ padding: spacing.medium }}>
                                <p className="text-gray-400"
                                    style={{ fontSize: fontSizes.large }}>
                                    Type the answer before time runs out.<br />
                                    <span className="text-white font-bold">Speed = Maximum Points.</span>
                                </p>
                            </div>

                            <button
                                onClick={startGame}
                                className="bg-blue-600 hover:bg-blue-500 text-white rounded-2xl font-black shadow-lg transition-all transform hover:scale-105 w-full md:w-auto"
                                style={{
                                    padding: `${spacing.medium}px ${spacing.large}px`,
                                    fontSize: fontSizeXL,
                                    minHeight: MIN_TOUCH_TARGET
                                }}
                                data-fillbox-button="start"
                            >
                                START MISSION
                            </button>
                        </div>
                    )}

                    {gameState === 'playing' && currentQuestion && (
                        <div className="w-full space-y-6 animate-fadeIn">

                            {/* Timer Bar */}
                            <div className="bg-white/5 rounded-full overflow-hidden"
                                style={{ height: Math.max(6, spacingXS) }}>
                                <div
                                    className={`h-full transition-all duration-100 ease-linear ${timeLeft < 5 ? "bg-red-500 shadow-[0_0_15px_#ef4444]" : "bg-green-500 shadow-[0_0_15px_#22c55e]"}`}
                                    style={{ width: `${(timeLeft / 15) * 100}%` }}
                                ></div>
                            </div>

                            {/* Question Card */}
                            <div className="bg-[#131426] border border-white/10 rounded-2xl shadow-2xl relative overflow-hidden group transition-colors"
                                style={{
                                    padding: spacing.medium,
                                }}>

                                <div className="relative z-10">
                                    <div className="flex items-center gap-3"
                                        style={{ marginBottom: spacing.small }}>
                                        <span className="bg-blue-500/10 text-blue-400 rounded-lg font-bold uppercase tracking-wider border border-blue-500/20"
                                            style={{
                                                padding: `${spacingXS}px ${spacing.small}px`,
                                                fontSize: fontSizeXS
                                            }}>
                                            {currentQuestion.sport}
                                        </span>
                                        <span className="text-gray-500 font-bold"
                                            style={{ fontSize: fontSizeXS }}>
                                            Q{levelIdx + 1}/{gameQuestions.length}
                                        </span>
                                    </div>

                                    <h2 className="font-bold text-white leading-relaxed"
                                        style={{
                                            fontSize: fontSizeXL,
                                            marginBottom: spacing.medium
                                        }}>
                                        {currentQuestion.hint}
                                    </h2>

                                    {/* Input Area */}
                                    <div className="relative group/input">
                                        <div className="absolute inset-0 bg-blue-500/10 blur-xl rounded-2xl opacity-0 group-focus-within/input:opacity-100 transition-opacity"></div>
                                        <h3 className="font-bold text-gray-400 uppercase tracking-wider"
                                            style={{
                                                fontSize: fontSizeXS,
                                                marginBottom: spacingXS
                                            }}>Your Answer</h3>
                                        <div className="relative">
                                            <input
                                                ref={inputRef}
                                                type="text"
                                                inputMode="text"
                                                autoComplete="off"
                                                autoCorrect="off"
                                                spellCheck="false"
                                                autoCapitalize="characters"
                                                enterKeyHint="done"
                                                value={answer}
                                                onChange={(e) => setAnswer(e.target.value)}
                                                className="relative w-full bg-black/40 border-2 border-white/10 rounded-xl text-center font-black tracking-[0.2em] focus:outline-none focus:border-blue-500 dark:focus:border-blue-500 focus:bg-black/60 uppercase text-white placeholder-white/5 transition-all"
                                                style={{
                                                    padding: spacing.medium,
                                                    fontSize: Math.min(fontSize2XL, responsive.width * 0.08),
                                                    minHeight: MIN_TOUCH_TARGET
                                                }}
                                                placeholder={currentQuestion.answer.replace(/./g, '_')}
                                                autoFocus
                                                aria-label={`Answer for: ${currentQuestion.hint}`}
                                                aria-describedby="question-hint"
                                            />
                                            <div className="absolute right-4 top-1/2 -translate-y-1/2 text-white/10 pointer-events-none hidden md:block">
                                                <Zap size={iconSize} />
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </div>

                            <div className="flex justify-center">
                                <button
                                    onClick={() => handleFail(true)}
                                    className="bg-white/5 rounded-full font-bold text-gray-400 hover:text-white hover:bg-white/10 transition-colors uppercase tracking-widest border border-white/5"
                                    style={{
                                        padding: `${spacing.small}px ${spacing.medium}px`,
                                        fontSize: fontSizeXS,
                                        minWidth: MIN_TOUCH_TARGET,
                                        minHeight: MIN_TOUCH_TARGET
                                    }}
                                    data-fillbox-button="skip"
                                >
                                    Skip Question
                                </button>
                            </div>
                        </div>
                    )}

                    {gameState === 'end' && (
                        <div className="text-center space-y-6 animate-fadeIn"
                            style={{ marginTop: spacing.large * 2 }}>
                            <div className="mx-auto rounded-full bg-gradient-to-br from-yellow-400 to-orange-500 flex items-center justify-center shadow-[0_0_40px_rgba(251,191,36,0.4)]"
                                style={{
                                    width: Math.max(80, responsive.width * 0.2),
                                    height: Math.max(80, responsive.width * 0.2),
                                    fontSize: Math.max(32, responsive.width * 0.1)
                                }}>
                                🏆
                            </div>
                            <div>
                                <h2 className="text-white font-black"
                                    style={{
                                        fontSize: fontSize2XL,
                                        marginBottom: spacingXS
                                    }}>MISSION COMPLETE</h2>
                                <p className="text-blue-400 font-bold uppercase tracking-widest"
                                    style={{ fontSize: fontSizes.small }}>Final Score</p>
                            </div>
                            <div className="font-black text-transparent bg-clip-text bg-gradient-to-b from-white to-gray-400"
                                style={{ fontSize: fontSize4XL }}>
                                {score}
                            </div>
                            <div style={{ paddingTop: spacing.large }}>
                                <button
                                    onClick={() => router.push('/game')}
                                    className="rounded-xl bg-white/10 hover:bg-white/20 font-bold text-white transition-all w-full md:w-auto"
                                    style={{
                                        padding: `${spacing.medium}px ${spacing.large}px`,
                                        minWidth: MIN_TOUCH_TARGET * 2,
                                        minHeight: MIN_TOUCH_TARGET
                                    }}
                                    data-fillbox-button="return"
                                >
                                    Return to Base
                                </button>
                            </div>
                        </div>
                    )}
                </div>
            </div>

            <GameRulesModal
                isOpen={showRules}
                onClose={() => setShowRules(false)}
                rules={[
                    {
                        icon: <BookOpen className="text-blue-400" />,
                        title: "Guess the Name",
                        description: "Fill in the blanks to guess the player or term from the hint.",
                        color: "blue"
                    },
                    {
                        icon: <Clock className="text-yellow-400" />,
                        title: "Be Fast",
                        description: "The faster you answer, the higher your score multiplier.",
                        color: "yellow"
                    },
                    {
                        icon: <AlertTriangle className="text-red-400" />,
                        title: "Strict Spelling",
                        description: "Spelling must be exact! You have 2 attempts per question.",
                        color: "red"
                    }
                ]}
            />
        </GamePageLayout>
    );
};

export default FillBoxGame;
