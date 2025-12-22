import Link from "next/link";
import Navbar from "@/components/Navbar";

export default function Guide() {
    return (
        <main className="min-h-screen bg-gray-50 dark:bg-[#0a0b1e] text-gray-900 dark:text-white selection:bg-purple-500/30 pb-24 transition-colors duration-300">
            {/* Background Ambience */}
            <div className="fixed inset-0 pointer-events-none overflow-hidden">
                <div className="absolute top-0 left-1/4 w-96 h-96 bg-purple-600/20 rounded-full blur-[128px]"></div>
                <div className="absolute bottom-0 right-1/4 w-96 h-96 bg-blue-600/20 rounded-full blur-[128px]"></div>
            </div>

            <div className="relative max-w-4xl mx-auto p-6 md:p-8 pt-24">

                <div className="flex items-center gap-3 mb-8 animate-slideInLeft">
                    <Link href="/">
                        <div className="w-10 h-10 rounded-full bg-gray-100 dark:bg-white/5 border border-gray-200 dark:border-white/10 flex items-center justify-center hover:bg-gray-200 dark:hover:bg-white/10 transition-all cursor-pointer">
                            <span className="text-xl text-gray-900 dark:text-white">←</span>
                        </div>
                    </Link>
                    <h1 className="text-3xl md:text-5xl font-black text-gray-900 dark:text-white tracking-tight">
                        How to Play
                    </h1>
                </div>

                <div className="grid gap-8">

                    {/* Section 1: Create Squad */}
                    <div className="bg-white dark:bg-[#13152A] rounded-3xl p-8 border border-gray-200 dark:border-white/10 relative overflow-hidden group hover:border-blue-500/30 transition-all shadow-xl dark:shadow-none">
                        <div className="absolute top-0 right-0 p-4 opacity-10 font-black text-9xl">1</div>
                        <div className="relative z-10">
                            <div className="w-16 h-16 rounded-2xl bg-blue-500/20 flex items-center justify-center text-3xl mb-4">
                                🏟️
                            </div>
                            <h2 className="text-2xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-blue-600 to-indigo-600 dark:from-blue-400 dark:to-indigo-400 mb-3">
                                Create Your Squad
                            </h2>
                            <p className="text-gray-600 dark:text-gray-400 leading-relaxed mb-4">
                                Choose your sport (Football, Basketball, Volleyball, etc.) and select your dream team formation.
                                Pick players to build the ultimate lineup.
                            </p>
                            <ul className="text-sm text-gray-500 space-y-2">
                                <li className="flex items-center gap-2">
                                    <span className="w-1.5 h-1.5 rounded-full bg-blue-500"></span>
                                    Select Formation (4-3-3, 4-4-2, etc.)
                                </li>
                                <li className="flex items-center gap-2">
                                    <span className="w-1.5 h-1.5 rounded-full bg-blue-500"></span>
                                    Assign Players to Positions
                                </li>
                                <li className="flex items-center gap-2">
                                    <span className="w-1.5 h-1.5 rounded-full bg-blue-500"></span>
                                    Publish to the Blockchain
                                </li>
                            </ul>
                        </div>
                    </div>

                    {/* Section 2: Compete & Earn */}
                    <div className="bg-white dark:bg-[#13152A] rounded-3xl p-8 border border-gray-200 dark:border-white/10 relative overflow-hidden group hover:border-purple-500/30 transition-all shadow-xl dark:shadow-none">
                        <div className="absolute top-0 right-0 p-4 opacity-10 font-black text-9xl">2</div>
                        <div className="relative z-10">
                            <div className="w-16 h-16 rounded-2xl bg-purple-500/20 flex items-center justify-center text-3xl mb-4">
                                🏆
                            </div>
                            <h2 className="text-2xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-purple-600 to-pink-600 dark:from-purple-400 dark:to-pink-400 mb-3">
                                Compete & Earn
                            </h2>
                            <p className="text-gray-600 dark:text-gray-400 leading-relaxed mb-4">
                                Enter your squad into Battle Royale or climb the Leaderboard.
                                The top squads are determined by community votes and squad strength.
                            </p>
                            <div className="bg-gray-100 dark:bg-white/5 rounded-xl p-4 border border-gray-200 dark:border-white/5">
                                <h3 className="font-bold text-gray-900 dark:text-white text-sm mb-2">Weekly Prize Pool</h3>
                                <div className="flex gap-4 text-xs font-mono text-gray-400">
                                    <span>1st: <span className="text-yellow-500 dark:text-yellow-400 font-bold">0.1 ETH</span></span>
                                    <span>2nd: <span className="text-gray-500 dark:text-gray-300 font-bold">0.075 ETH</span></span>
                                    <span>3rd: <span className="text-orange-500 dark:text-orange-400 font-bold">0.05 ETH</span></span>
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Section 3: Daily Activity */}
                    <div className="bg-white dark:bg-[#13152A] rounded-3xl p-8 border border-gray-200 dark:border-white/10 relative overflow-hidden group hover:border-green-500/30 transition-all shadow-xl dark:shadow-none">
                        <div className="absolute top-0 right-0 p-4 opacity-10 font-black text-9xl">3</div>
                        <div className="relative z-10">
                            <div className="w-16 h-16 rounded-2xl bg-green-500/20 flex items-center justify-center text-3xl mb-4">
                                🔥
                            </div>
                            <h2 className="text-2xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-green-600 to-emerald-600 dark:from-green-400 dark:to-emerald-400 mb-3">
                                Daily Check-ins & Badges
                            </h2>
                            <p className="text-gray-600 dark:text-gray-400 leading-relaxed mb-4">
                                Log in every day to keep your streak alive and unlock exclusive badges.
                                Higher streaks show your dedication to the sport.
                            </p>
                            <ul className="text-sm text-gray-500 space-y-2">
                                <li className="flex items-center gap-2">
                                    <span className="w-1.5 h-1.5 rounded-full bg-green-500"></span>
                                    7 Day Streak Badge
                                </li>
                                <li className="flex items-center gap-2">
                                    <span className="w-1.5 h-1.5 rounded-full bg-green-500"></span>
                                    30 Day Legend Badge
                                </li>
                            </ul>
                        </div>
                    </div>

                </div>

                <div className="mt-12 text-center">
                    <Link href="/create/landing">
                        <button className="px-8 py-4 bg-gradient-to-r from-blue-600 to-purple-600 rounded-xl font-bold text-white shadow-lg hover:shadow-blue-500/40 transition-all transform hover:-translate-y-1">
                            Start Your Career
                        </button>
                    </Link>
                </div>

            </div>
        </main>
    );
}
