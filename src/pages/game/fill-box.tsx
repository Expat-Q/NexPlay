import React, { useState, useEffect, useRef } from 'react';
import Head from 'next/head';
import { useRouter } from 'next/router';
import { useAccount } from 'wagmi';
import { ArrowLeft, Clock, Trophy, Zap } from 'lucide-react';
import { Toaster, toast } from 'react-hot-toast';
import { submitGameScore } from '@/lib/backendApi';

const TRIVIA = [
    { id: 1, sport: 'Football', hint: "Argentine legend who played for Barcelona and PSG", answer: "MESSI" },
    { id: 2, sport: 'Basketball', hint: "Lakers legend, known as The Black Mamba", answer: "KOBE" },
    { id: 3, sport: 'Tennis', hint: "Swiss maestro with 20 Grand Slams", answer: "FEDERER" },
    { id: 4, sport: 'Football', hint: "Portuguese superstar, CR7", answer: "RONALDO" },
    { id: 5, sport: 'Basketball', hint: "Golden State Warriors sharpshooter", answer: "CURRY" },
    { id: 6, sport: 'Tennis', hint: "King of Clay, Spanish legend", answer: "NADAL" },
    { id: 7, sport: 'Boxing', hint: "The Greatest, floated like a butterfly", answer: "ALI" },
    { id: 8, sport: 'Judo', hint: "French heavyweight legend, Teddy ...", answer: "RINER" },
    { id: 9, sport: 'Golf', hint: "Eldrick Tont, won 15 majors", answer: "TIGER" },
    { id: 10, sport: 'Formula 1', hint: "British driver, 7 world titles", answer: "HAMILTON" },
];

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

    const currentQuestion = TRIVIA[levelIdx];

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
    }, [answer]);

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

        if (levelIdx < TRIVIA.length - 1) {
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
        if (levelIdx < TRIVIA.length - 1) {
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

    return (
        <div className="min-h-screen bg-gray-50 dark:bg-[#0f1021] text-gray-900 dark:text-white font-sans overflow-hidden flex flex-col relative w-full transition-colors duration-300">
            <Head>
                <title>Fill the Box | Base Fantasy</title>
            </Head>
            <Toaster position="top-center" />

            {/* Background Ambience */}
            <div className="absolute inset-0 pointer-events-none">
                <div className="absolute top-[-20%] right-[-20%] w-[800px] h-[800px] bg-blue-100 dark:bg-blue-900/20 rounded-full blur-[120px] transition-colors"></div>
                <div className="absolute bottom-[-20%] left-[-20%] w-[800px] h-[800px] bg-purple-100 dark:bg-purple-900/20 rounded-full blur-[120px] transition-colors"></div>
            </div>

            {/* Header */}
            <div className="relative z-10 p-6 flex justify-between items-center w-full max-w-2xl mx-auto">
                <button onClick={() => router.push('/game')} className="p-3 bg-white hover:bg-gray-100 dark:bg-white/5 dark:hover:bg-white/10 rounded-xl transition-all border border-gray-200 dark:border-white/5 shadow-sm">
                    <ArrowLeft className="text-gray-600 dark:text-gray-400 hover:text-black dark:hover:text-white" />
                </button>
                <div className="flex items-center gap-4">
                    <div className="flex flex-col items-end">
                        <span className="text-xs text-blue-600 dark:text-blue-400 font-bold tracking-widest uppercase">Score</span>
                        <div className="text-2xl font-black bg-clip-text text-transparent bg-gradient-to-r from-blue-600 to-purple-600 dark:from-blue-400 dark:to-purple-400 font-mono">
                            {score}
                        </div>
                    </div>
                </div>
            </div>

            <div className="flex-1 flex flex-col items-center justify-center p-6 relative z-10 w-full max-w-lg mx-auto">

                {gameState === 'start' && (
                    <div className="text-center space-y-8 animate-fadeIn">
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

                {gameState === 'playing' && (
                    <div className="w-full space-y-8 animate-fadeIn">

                        {/* Timer Bar */}
                        <div className="bg-gray-200 dark:bg-white/5 rounded-full h-2 w-full overflow-hidden">
                            <div
                                className={`h-full transition-all duration-100 ease-linear ${timeLeft < 5 ? "bg-red-500 shadow-[0_0_15px_#ef4444]" : "bg-green-500 shadow-[0_0_15px_#22c55e]"}`}
                                style={{ width: `${(timeLeft / 15) * 100}%` }}
                            ></div>
                        </div>

                        {/* Question Card */}
                        <div className="bg-white dark:bg-[#131426] backdrop-blur-xl border border-gray-200 dark:border-white/10 rounded-2xl p-8 shadow-2xl relative overflow-hidden group transition-colors">
                            <div className="absolute top-0 right-0 p-4 opacity-5 pointer-events-none">
                                <Clock size={120} className="text-gray-900 dark:text-white" />
                            </div>

                            <div className="relative z-10">
                                <div className="flex items-center gap-3 mb-4">
                                    <span className="px-3 py-1 bg-blue-100 dark:bg-blue-500/10 text-blue-600 dark:text-blue-400 rounded-lg text-xs font-bold uppercase tracking-wider border border-blue-200 dark:border-blue-500/20">
                                        {currentQuestion.sport}
                                    </span>
                                    <span className="text-gray-400 dark:text-gray-500 text-xs font-bold">
                                        Q{levelIdx + 1}/{TRIVIA.length}
                                    </span>
                                </div>

                                <h2 className="text-2xl md:text-3xl font-medium text-gray-900 dark:text-white leading-relaxed mb-8">
                                    {currentQuestion.hint}
                                </h2>

                                {/* Input Area */}
                                <div className="relative group/input">
                                    <div className="absolute inset-0 bg-blue-500/10 blur-xl rounded-2xl opacity-0 group-focus-within/input:opacity-100 transition-opacity"></div>
                                    <input
                                        ref={inputRef}
                                        type="text"
                                        value={answer}
                                        onChange={(e) => setAnswer(e.target.value)}
                                        className="relative w-full bg-gray-100 dark:bg-black/40 border-2 border-gray-200 dark:border-white/10 rounded-2xl p-6 text-center text-4xl md:text-5xl font-black tracking-[0.2em] focus:outline-none focus:border-blue-500 dark:focus:border-blue-500 focus:bg-white dark:focus:bg-black/60 uppercase text-gray-900 dark:text-white placeholder-gray-300 dark:placeholder-white/5 transition-all"
                                        placeholder={currentQuestion.answer.replace(/./g, '_')}
                                        autoFocus
                                    />
                                    <div className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-400 dark:text-white/10 pointer-events-none">
                                        <Zap size={24} />
                                    </div>
                                </div>
                            </div>
                        </div>

                        <div className="flex justify-center">
                            <button
                                onClick={() => handleFail(true)}
                                className="text-xs font-bold text-gray-400 hover:text-gray-600 dark:text-gray-500 dark:hover:text-white transition-colors uppercase tracking-widest"
                            >
                                Skip Question
                            </button>
                        </div>
                    </div>
                )}

                {gameState === 'end' && (
                    <div className="text-center space-y-6 animate-fadeIn">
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
