import { Trophy, Calendar, Users, Clock } from "lucide-react";
import { useState } from "react";
import { toast } from "react-hot-toast";

export default function TournamentList() {
    const [hasCompletedTask, setHasCompletedTask] = useState(false);

    const handleSocialTask = () => {
        window.open('https://twitter.com/BaseFantasy', '_blank');
        setTimeout(() => {
            setHasCompletedTask(true);
            toast.success("Task Verified! Registration Unlocked.");
        }, 2000);
    };

    return (
        <div className="w-full flex flex-col items-center justify-center py-20 px-4 text-center animate-fadeIn">
            <div className="bg-white dark:bg-[#13152A] p-12 rounded-3xl border border-gray-200 dark:border-white/5 shadow-2xl max-w-lg relative overflow-hidden">
                <div className="absolute top-0 right-0 p-8 opacity-10 pointer-events-none">
                    <Trophy className="w-48 h-48 text-blue-500" />
                </div>

                <h2 className="text-4xl font-black mb-4 bg-clip-text text-transparent bg-gradient-to-r from-blue-600 via-purple-600 to-pink-600 tracking-tight relative z-10">
                    Tournaments
                </h2>

                <div className="inline-block px-4 py-2 bg-blue-500/10 text-blue-500 rounded-full font-bold text-sm uppercase tracking-widest mb-6 border border-blue-500/20">
                    Coming Soon
                </div>

                <p className="text-gray-500 dark:text-gray-400 mb-8 leading-relaxed font-medium relative z-10">
                    Get ready for high-stakes bracket tournaments.
                    <br />Compete for massive XP pools and ETH prizes.
                </p>

                <button disabled className="mt-4 px-8 py-3 bg-gray-100 dark:bg-white/5 text-gray-400 rounded-xl font-black uppercase tracking-widest cursor-not-allowed">
                    Notify Me 🔔
                </button>
            </div>
        </div>
    );
}
