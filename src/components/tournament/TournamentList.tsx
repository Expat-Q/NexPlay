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
        <div className="w-full flex flex-col items-center justify-center py-10 px-4 text-center animate-fadeIn">
            <h2 className="text-4xl font-black mb-8 bg-clip-text text-transparent bg-gradient-to-r from-blue-600 via-purple-600 to-pink-600 tracking-tight">
                Active Tournaments
            </h2>

            <div className="w-full max-w-2xl bg-white dark:bg-[#13152A] rounded-3xl border border-gray-200 dark:border-white/5 overflow-hidden shadow-2xl relative group">
                {/* Banner Image / Gradient */}
                <div className="h-32 bg-gradient-to-r from-blue-900 to-purple-900 relative overflow-hidden">
                    <div className="absolute inset-0 bg-[url('https://images.unsplash.com/photo-1542751371-adc38448a05e?auto=format&fit=crop&q=80')] bg-cover bg-center opacity-30"></div>
                </div>

                <div className="p-8 text-left relative">
                    <div className="absolute -top-10 left-8">
                        <div className="w-20 h-20 bg-white dark:bg-[#0a0b1e] rounded-2xl p-2 shadow-xl rotate-3 group-hover:rotate-0 transition-all">
                            <div className="w-full h-full bg-gradient-to-br from-yellow-400 to-orange-500 rounded-xl flex items-center justify-center text-3xl shadow-inner">🏆</div>
                        </div>
                    </div>

                    <div className="ml-24 mb-6">
                        <h3 className="text-2xl font-black text-gray-900 dark:text-white uppercase tracking-wide">Weekly Championship</h3>
                        <div className="flex items-center gap-3 text-sm font-bold text-gray-500 mt-1">
                            <span className="flex items-center gap-1 text-green-500"><Users className="w-4 h-4" /> 128/256</span>
                            <span className="flex items-center gap-1 text-blue-500"><Calendar className="w-4 h-4" /> Starts in 2d 14h</span>
                        </div>
                    </div>

                    <p className="text-gray-600 dark:text-gray-400 mb-8 leading-relaxed">
                        Compete against the best managers in Base Fantasy. Single elimination bracket. Winner takes 1.5 ETH.
                    </p>

                    {/* Social Gate / Entry Action */}
                    <div className="bg-gray-50 dark:bg-black/20 rounded-2xl p-6 border border-gray-100 dark:border-white/5">
                        {!hasCompletedTask ? (
                            <div className="flex flex-col md:flex-row items-center justify-between gap-4">
                                <div>
                                    <h4 className="font-bold text-gray-900 dark:text-white flex items-center gap-2">
                                        <span className="w-2 h-2 rounded-full bg-red-500 animate-pulse"></span> ENTRY LOCKED
                                    </h4>
                                    <p className="text-xs text-gray-500 mt-1">Complete social task to unlock registration</p>
                                </div>
                                <button
                                    onClick={handleSocialTask}
                                    className="px-6 py-3 bg-[#1DA1F2] hover:bg-[#1a91da] text-white rounded-xl font-bold text-sm transition-all shadow-lg hover:shadow-[#1DA1F2]/30 flex items-center gap-2 w-full md:w-auto justify-center"
                                >
                                    Follow @BaseFantasy
                                </button>
                            </div>
                        ) : (
                            <div className="flex flex-col md:flex-row items-center justify-between gap-4 animate-fadeIn">
                                <div>
                                    <h4 className="font-bold text-green-500 flex items-center gap-2">
                                        <span className="text-xl">🔓</span> REGISTRATION OPEN
                                    </h4>
                                    <p className="text-xs text-gray-500 mt-1">Entry Fee: <span className="text-yellow-600 dark:text-yellow-500 font-bold">50 XP</span></p>
                                </div>
                                <button className="px-8 py-3 bg-gradient-to-r from-green-500 to-emerald-600 text-white rounded-xl font-black uppercase tracking-widest shadow-lg hover:shadow-green-500/30 hover:scale-105 transition-all w-full md:w-auto">
                                    Register Now
                                </button>
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
}
