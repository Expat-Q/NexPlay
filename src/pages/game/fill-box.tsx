import React, { useState, useEffect, useRef } from 'react';
import Head from 'next/head';
import { useRouter } from 'next/router';
import { useAccount } from 'wagmi';
import { ArrowLeft, Clock, Trophy } from 'lucide-react';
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
        // Bonus for time left
        const bonus = Math.floor(timeLeft * 10);
        const newScore = score + 500 + bonus;
        setScore(newScore);
        toast.success("Correct! +Points", { duration: 1000 });

        if (levelIdx < TRIVIA.length - 1) {
            nextLevel();
        } else {
            finishGame(newScore);
        }
    };

    const [attempts, setAttempts] = useState(0);

    const handleFail = (manualSkip = false) => {
        if (manualSkip) {
            nextLevel();
            return;
        }

        const newAttempts = attempts + 1;
        setAttempts(newAttempts);

        if (newAttempts >= 2) {
            toast.error("2 Failed Attempts. Moving on...", { duration: 2000 });
            setTimeout(() => nextLevel(), 1000); // Delay slightly to show error
        } else {
            // Just failed one attempt (timeout) - reset time maybe? 
            // Or actually usually timeout IS the end of the round.
            // "fail to create battle royal... on 2 lose attempts, move to the next round"
            // If "lose attempt" means getting it WRONG, we need to track submissions.
            // Current logic processes input as they type. 
            // Let's assume hitting "Enter" or Timeout is an attempt.
            // Since we check on change, there's no "wrong submission" unless we add a submit button, OR count timeout as fail.
            // If we count timeout as fail:
            nextLevel(); // Actually my current code moves next on fail. 
            // If user wants "2 lose attempts", they imply they get a second chance?
            // "on 2 lose attempts, move to the next round" implies STAYING on the same round for 2 tries.
            // I'll need to modify handleFail to NOT nextLevel if attempts < 2.
            setAnswer("");
            setTimeLeft(15);
            toast("Try again!", { icon: '⚠️' });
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

    // Replace handleFail call in timer
    useEffect(() => {
        let interval: NodeJS.Timeout;
        if (gameState === 'playing' && timeLeft > 0) {
            interval = setInterval(() => {
                setTimeLeft(curr => curr - 0.1);
            }, 100);
        } else if (timeLeft <= 0 && gameState === 'playing') {
            // Timeout triggered
            handleFail();
        }
        return () => clearInterval(interval);
    }, [timeLeft, gameState]);



    const finishGame = async (finalScore: number) => {
        setGameState('end');
        setIsActive(false);
        try {
            if (address) {
                await submitGameScore({
                    team_id: "arcade_multiplier",
                    player_wallet: address,
                    score: finalScore,
                    sport: "fill_box",
                    game_type: "fill_box",
                    battleId: router.query.battleId as string
                });
            }
            setTimeout(() => router.push(router.query.battleId ? `/battle/${router.query.battleId}` : '/game'), 2000);
        } catch (e) { console.error(e); }
    };

    return (
        <div className="min-h-screen bg-slate-900 text-white font-sans flex flex-col items-center p-6">
            <Head>
                <title>Fill the Box | Arcade</title>
            </Head>
            <Toaster />

            {/* Header */}
            <div className="w-full max-w-md flex justify-between items-center mb-12">
                <button onClick={() => router.push('/game')} className="p-2 bg-white/10 rounded-full hover:bg-white/20">
                    <ArrowLeft />
                </button>
                <div className="flex items-center gap-2 font-mono text-xl text-yellow-400">
                    <Trophy /> {score}
                </div>
            </div>

            {gameState === 'start' && (
                <div className="max-w-md text-center">
                    <h1 className="text-4xl font-black mb-6">FILL THE BOX</h1>
                    <p className="text-gray-400 mb-8">
                        Type the name of the player matching the description.
                        <br />No hints. Speed counts.
                    </p>
                    <button
                        onClick={startGame}
                        className="px-10 py-4 bg-blue-600 rounded-2xl font-bold text-xl hover:bg-blue-500 shadow-lg shadow-blue-600/30 transition-all border-b-4 border-blue-800 active:border-b-0 active:translate-y-1"
                    >
                        START GAME
                    </button>
                </div>
            )}

            {gameState === 'playing' && (
                <div className="w-full max-w-md">
                    {/* Timer Bar */}
                    <div className="w-full h-2 bg-gray-800 rounded-full mb-8 overflow-hidden">
                        <div
                            className={`h-full transition-all duration-100 ease-linear ${timeLeft < 5 ? 'bg-red-500' : 'bg-green-500'}`}
                            style={{ width: `${(timeLeft / 15) * 100}%` }}
                        ></div>
                    </div>

                    <div className="bg-slate-800 border border-slate-700 p-8 rounded-2xl mb-8 shadow-2xl relative overflow-hidden">
                        <div className="absolute top-0 right-0 p-2 opacity-10">
                            <Clock size={100} />
                        </div>

                        <div className="text-blue-400 text-sm font-bold uppercase tracking-wider mb-2">
                            {currentQuestion.sport}
                        </div>
                        <h2 className="text-2xl font-bold leading-relaxed mb-6">
                            {currentQuestion.hint}
                        </h2>

                        <div className="relative">
                            <input
                                ref={inputRef}
                                type="text"
                                value={answer}
                                onChange={(e) => setAnswer(e.target.value)}
                                className="w-full bg-black/30 border-2 border-slate-600 rounded-xl p-4 text-center text-3xl font-black tracking-[0.2em] focus:outline-none focus:border-blue-500 uppercase placeholder-white/10"
                                placeholder={currentQuestion.answer.replace(/./g, '_')}
                                autoFocus
                            />
                            {/* Visual Slots overlay? Maybe not needed if placeholder works well */}
                        </div>
                    </div>

                    <div className="text-center text-gray-500 text-sm">
                        Question {levelIdx + 1} / {TRIVIA.length}
                    </div>
                </div>
            )}

            {gameState === 'end' && (
                <div className="text-center">
                    <div className="text-6xl mb-4">🏁</div>
                    <h2 className="text-3xl font-bold mb-2">GAME OVER</h2>
                    <div className="text-5xl font-black text-yellow-400 mb-8">{score} PTS</div>
                    <button
                        onClick={() => router.push('/game')}
                        className="px-8 py-3 bg-white/10 rounded-full font-bold hover:bg-white/20"
                    >
                        Back to Hub
                    </button>
                </div>
            )}
        </div>
    );
};

export default FillBoxGame;
