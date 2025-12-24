import React, { useState, useEffect } from 'react';
import { X, Trophy, Zap, Swords, Target } from 'lucide-react';

export default function WelcomeGuide() {
    const [isOpen, setIsOpen] = useState(false);
    const [step, setStep] = useState(0);

    useEffect(() => {
        // Check if user has seen the guide
        const hasSeenGuide = localStorage.getItem('has_seen_welcome_guide_v1');
        if (!hasSeenGuide) {
            // Small delay for better UX
            const timer = setTimeout(() => setIsOpen(true), 1500);
            return () => clearTimeout(timer);
        }
    }, []);

    const handleClose = () => {
        setIsOpen(false);
        localStorage.setItem('has_seen_welcome_guide_v1', 'true');
    };

    const handleNext = () => {
        if (step < steps.length - 1) {
            setStep(step + 1);
        } else {
            handleClose();
        }
    };

    if (!isOpen) return null;

    const steps = [
        {
            icon: <div className="text-5xl">👋</div>,
            title: "Welcome to Base Fantasy",
            desc: "The ultimate on-chain fantasy sports arena. Manage squads, battle players, and earn rewards."
        },
        {
            icon: <Zap className="w-16 h-16 text-yellow-500" />,
            title: "XP Economy",
            desc: "XP is your fuel. Earn it by winning battles and checking in daily. Use it to create battles and enter tournaments."
        },
        {
            icon: <Swords className="w-16 h-16 text-purple-500" />,
            title: "PvP Battles",
            desc: "Challenge others in 1v1 mini-games (Arcade) or Strategy Battles. Winner takes the loot and the glory."
        },
        {
            icon: <Trophy className="w-16 h-16 text-blue-500" />,
            title: "Climb the Ranks",
            desc: "Dominate the leaderboard to win weekly ETH prizes. Your squad strength and arcade skills both count."
        }
    ];

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-fadeIn">
            <div className="bg-white dark:bg-[#13152A] w-full max-w-md rounded-3xl overflow-hidden relative border border-gray-200 dark:border-white/10 shadow-2xl flex flex-col min-h-[400px]">

                {/* Header Image / Pattern */}
                <div className="h-32 bg-gradient-to-r from-blue-600 to-purple-600 relative overflow-hidden shrink-0">
                    <div className="absolute inset-0 bg-[url('https://images.unsplash.com/photo-1550745165-9bc0b252726f?auto=format&fit=crop&q=80')] bg-cover opacity-20 Mix-blend-overlay"></div>
                    <button
                        onClick={handleClose}
                        className="absolute top-4 right-4 p-2 bg-black/20 hover:bg-black/40 rounded-full text-white transition-all backdrop-blur-md"
                    >
                        <X size={20} />
                    </button>
                </div>

                {/* Content */}
                <div className="flex-1 p-8 flex flex-col items-center text-center">
                    <div className="mb-6 p-4 bg-gray-50 dark:bg-white/5 rounded-full shadow-lg border border-gray-100 dark:border-white/10 animate-bounce-short">
                        {steps[step].icon}
                    </div>

                    <h2 className="text-2xl font-black text-gray-900 dark:text-white mb-3 tracking-tight">
                        {steps[step].title}
                    </h2>

                    <p className="text-gray-600 dark:text-gray-400 leading-relaxed mb-8 flex-1">
                        {steps[step].desc}
                    </p>

                    {/* Navigation */}
                    <div className="w-full space-y-4">
                        <div className="flex justify-center gap-2 mb-4">
                            {steps.map((_, i) => (
                                <div
                                    key={i}
                                    className={`h-1.5 rounded-full transition-all duration-300 ${i === step ? 'w-8 bg-blue-600' : 'w-2 bg-gray-200 dark:bg-gray-700'}`}
                                ></div>
                            ))}
                        </div>

                        <button
                            onClick={handleNext}
                            className="w-full py-4 bg-gray-900 dark:bg-white text-white dark:text-black rounded-xl font-bold uppercase tracking-widest shadow-lg hover:transform hover:scale-[1.02] hover:shadow-xl transition-all active:scale-95"
                        >
                            {step === steps.length - 1 ? "Get Started 🚀" : "Next"}
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
}
