import React, { useState, useEffect, useRef } from 'react';
import Head from 'next/head';
import { useRouter } from 'next/router';
import { useAccount } from 'wagmi';
import { ArrowLeft, Clock, Trophy, Zap } from 'lucide-react';
import { Toaster, toast } from 'react-hot-toast';
import { submitGameScore } from '@/lib/backendApi';
import { FILL_BOX_DATA } from '@/data/fill-box';

const FillBoxGame = () => {
    const router = useRouter();
    const { address } = useAccount();
    const inputRef = useRef<HTMLInputElement>(null);

    const [levelIdx, setLevelIdx] = useState(0);
    const [score, setScore] = useState(0);
    const [answer, setAnswer] = useState("");
    const [timeLeft, setTimeLeft] = useState(15);
    const [isActive, setIsActive] = useState(false);
    const [gameState, setGameState] = useState<'start' | 'playing' | 'end'>('start');
    const [attempts, setAttempts] = useState(0);

    // Randomly selected 10 questions for this session
    const [gameQuestions, setGameQuestions] = useState<typeof FILL_BOX_DATA>([]);

    useEffect(() => {
        // Shuffle and pick 10 questions on mount
        const shuffled = [...FILL_BOX_DATA].sort(() => 0.5 - Math.random());
        setGameQuestions(shuffled.slice(0, 10));
    }, []);

    const currentQuestion = gameQuestions[levelIdx];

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
    }, [timeLeft, gameState]);

    // Check Answer
    useEffect(() => {
        if (!currentQuestion) return;
        const normalizedInput = answer.toUpperCase();
        if (normalizedInput === currentQuestion.answer) {
            handleSuccess();
        }
    }, [answer, currentQuestion]);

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

    const handleSuccess = () => {
        const bonus = Math.floor(timeLeft * 10);
        const newScore = score + 500 + bonus;
        setScore(newScore);
        toast.success("Correct! +Points", { duration: 1000, icon: '⚡' });

        if (levelIdx < gameQuestions.length - 1) {
            nextLevel();
        } else {
            finishGame(newScore);
        }
    };

    const handleFail = (manualSkip = false) => {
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
    };

    const nextLevel = () => {
        if (levelIdx < gameQuestions.length - 1) {
            setLevelIdx(prev => prev + 1);
            setAnswer("");
            setTimeLeft(15);
            setAttempts(0);
        } else {
            finishGame(score);
        }
    };

    const finishGame = async (finalScore: number) => {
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
    };

    // Loading state if needed
    if (gameState !== 'start' && gameQuestions.length === 0) {
        return <div className="h-full flex items-center justify-center text-gray-500">Loading trivia...</div>;
    }

    return (
        <div className="fixed inset-0 z-50 bg-gray-50 dark:bg-[#0f1021] text-gray-900 dark:text-white font-sans flex flex-col w-full h-[100dvh] overflow-hidden">
            <Head>
                <title>Fill the Box</title>
                <meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=0, viewport-fit=cover" />
            </Head>
            <Toaster position="top-center" />

            {/* Background Ambience */}
            <div className="absolute inset-0 pointer-events-none overflow-hidden">
                <div className="absolute top-[-20%] right-[-20%] w-[300px] h-[300px] bg-blue-100 dark:bg-blue-900/20 rounded-full blur-[80px] transition-colors"></div>
                <div className="absolute bottom-[-20%] left-[-20%] w-[300px] h-[300px] bg-purple-100 dark:bg-purple-900/20 rounded-full blur-[80px] transition-colors"></div>
            </div>

            {/* Compact Header */}
            <div className="sticky top-0 z-50 px-4 py-2 flex justify-between items-center w-full border-b border-gray-200 dark:border-white/5 bg-white/80 dark:bg-[#0f1021]/80 backdrop-blur-md">
                <button onClick={() => router.push('/game')} className="p-2 bg-white hover:bg-gray-100 dark:bg-white/5 dark:hover:bg-white/10 rounded-lg transition-all border border-gray-200 dark:border-white/5 shadow-sm">
                    <ArrowLeft className="w-5 h-5 text-gray-600 dark:text-gray-400 hover:text-black dark:hover:text-white" />
                </button>
                <div className="flex items-center gap-4">
                    <div className="flex flex-col items-end">
                        <span className="text-[10px] text-blue-600 dark:text-blue-400 font-bold tracking-widest uppercase">Score</span>
                        <div className="text-xl font-black bg-clip-text text-transparent bg-gradient-to-r from-blue-600 to-purple-600 dark:from-blue-400 dark:to-purple-400 font-mono">
                            {score}
                        </div>
                    </div>
                </div>
            </div>

            <div className="flex-1 overflow-y-auto w-full px-4 pt-4 pb-safe flex flex-col items-center">
                <div className="w-full max-w-lg mx-auto space-y-8 pb-32">

                    {gameState === 'start' && (
                        <div className="text-center space-y-8 animate-fadeIn mt-10">
                            <div className="space-y-2">
                                <div className="text-sm font-bold text-blue-600 dark:text-blue-500 uppercase tracking-[0.3em]">Knowledge Challenge</div>
                                <h1 className="text-5xl md:text-7xl font-black text-transparent bg-clip-text bg-gradient-to-b from-gray-900 to-gray-500 dark:from-white dark:to-gray-500">
                                    FILL BOX
                                </h1>
                            </div>

                            <div className="bg-white/50 dark:bg-white/5 backdrop-blur-md rounded-2xl p-6 border border-gray-200 dark:border-white/10 shadow-xl">
                                <p className="text-gray-600 dark:text-gray-400 text-lg">
                                    Type the answer before time runs out.<br />
                                    <span className="text-gray-900 dark:text-white font-bold">Speed = Maximum Points.</span>
                                </p>
                            </div>

                            <button
                                onClick={startGame}
                                className="bg-blue-600 hover:bg-blue-500 text-white px-12 py-5 rounded-2xl font-black text-xl shadow-[0_0_40px_rgba(37,99,235,0.3)] hover:shadow-[0_0_60px_rgba(37,99,235,0.5)] transition-all transform hover:scale-105"
                            >
                                START MISSION
                            </button>
                        </div>
                    )}

                    {gameState === 'playing' && currentQuestion && (
                        <div className="w-full space-y-6 animate-fadeIn">

                            {/* Timer Bar */}
                            <div className="bg-gray-200 dark:bg-white/5 rounded-full h-2 w-full overflow-hidden">
                                <div
                                    className={`h-full transition-all duration-100 ease-linear ${timeLeft < 5 ? "bg-red-500 shadow-[0_0_15px_#ef4444]" : "bg-green-500 shadow-[0_0_15px_#22c55e]"}`}
                                    style={{ width: `${(timeLeft / 15) * 100}%` }}
                                ></div>
                            </div>

                            {/* Question Card */}
                            <div className="bg-white dark:bg-[#131426] backdrop-blur-xl border border-gray-200 dark:border-white/10 rounded-2xl p-5 md:p-8 shadow-2xl relative overflow-hidden group transition-colors">
                                <div className="absolute top-0 right-0 p-4 opacity-5 pointer-events-none">
                                    <Clock size={120} className="text-gray-900 dark:text-white" />
                                </div>

                                <div className="relative z-10">
                                    <div className="flex items-center gap-3 mb-4">
                                        <span className="px-3 py-1 bg-blue-100 dark:bg-blue-500/10 text-blue-600 dark:text-blue-400 rounded-lg text-xs font-bold uppercase tracking-wider border border-blue-200 dark:border-blue-500/20">
                                            {currentQuestion.sport}
                                        </span>
                                        <span className="text-gray-400 dark:text-gray-500 text-xs font-bold">
                                            Q{levelIdx + 1}/{gameQuestions.length}
                                        </span>
                                    </div>

                                    <h2 className="text-xl md:text-3xl font-bold text-gray-900 dark:text-white leading-relaxed mb-6">
                                        {currentQuestion.hint}
                                    </h2>

                                    {/* Input Area */}
                                    <div className="relative group/input">
                                        <div className="absolute inset-0 bg-blue-500/10 blur-xl rounded-2xl opacity-0 group-focus-within/input:opacity-100 transition-opacity"></div>
                                        <h3 className="text-xs font-bold text-gray-400 mb-2 uppercase tracking-wider">Your Answer</h3>
                                        <input
                                            ref={inputRef}
                                            type="text"
                                            inputMode="text"
                                            autoComplete="off"
                                            autoCorrect="off"
                                            spellCheck="false"
                                            value={answer}
                                            onChange={(e) => setAnswer(e.target.value)}
                                            className="relative w-full bg-gray-100 dark:bg-black/40 border-2 border-gray-200 dark:border-white/10 rounded-xl p-4 md:p-6 text-center text-2xl md:text-5xl font-black tracking-[0.2em] focus:outline-none focus:border-blue-500 dark:focus:border-blue-500 focus:bg-white dark:focus:bg-black/60 uppercase text-gray-900 dark:text-white placeholder-gray-300 dark:placeholder-white/5 transition-all"
                                            placeholder={currentQuestion.answer.replace(/./g, '_')}
                                            autoFocus
                                        />
                                        <div className="absolute right-4 top-[65%] -translate-y-1/2 text-gray-400 dark:text-white/10 pointer-events-none hidden md:block">
                                            <Zap size={24} />
                                        </div>
                                    </div>
                                </div>
                            </div>

                            <div className="flex justify-center pb-10">
                                <button
                                    onClick={() => handleFail(true)}
                                    className="px-6 py-3 bg-white/5 rounded-full text-xs font-bold text-gray-400 hover:text-white hover:bg-white/10 transition-colors uppercase tracking-widest border border-white/5"
                                >
                                    Skip Question
                                </button>
                            </div>
                        </div>
                    )}

                    {gameState === 'end' && (
                        <div className="text-center space-y-6 animate-fadeIn mt-10">
                            <div className="w-24 h-24 mx-auto rounded-full bg-gradient-to-br from-yellow-400 to-orange-500 flex items-center justify-center text-5xl shadow-[0_0_40px_rgba(251,191,36,0.4)]">
                                🏆
                            </div>
                            <div>
                                <h2 className="text-4xl font-black text-gray-900 dark:text-white mb-2">MISSION COMPLETE</h2>
                                <p className="text-blue-500 dark:text-blue-400 font-bold uppercase tracking-widest">Final Score</p>
                            </div>
                            <div className="text-7xl font-black text-transparent bg-clip-text bg-gradient-to-b from-gray-900 to-gray-400 dark:from-white dark:to-gray-400">
                                {score}
                            </div>
                            <div className="pt-8">
                                <button
                                    onClick={() => router.push('/game')}
                                    className="px-8 py-4 rounded-xl bg-gray-200 hover:bg-gray-300 dark:bg-white/10 dark:hover:bg-white/20 font-bold text-gray-900 dark:text-white transition-all w-full md:w-auto"
                                >
                                    Return to Base
                                </button>
                            </div>
                        </div>
                    )}
                </div>
            </div>
            );
};

            export default FillBoxGame;
