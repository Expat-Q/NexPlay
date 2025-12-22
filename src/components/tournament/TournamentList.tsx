import { Trophy, Calendar, users, Clock } from "lucide-react";

export default function TournamentList() {
    return (
        <div className="w-full flex flex-col items-center justify-center py-20 px-4 text-center animate-fadeIn">
            <div className="relative mb-8 group">
                {/* Glowing Background Effect */}
                <div className="absolute -inset-1 bg-gradient-to-r from-blue-600 to-purple-600 rounded-full blur opacity-25 group-hover:opacity-75 transition duration-1000 group-hover:duration-200"></div>

                {/* Icon Container */}
                <div className="relative w-32 h-32 bg-white dark:bg-[#13152A] rounded-full flex items-center justify-center border-4 border-gray-100 dark:border-white/5 shadow-2xl">
                    <Trophy className="w-16 h-16 text-yellow-500 drop-shadow-md" />
                </div>

                {/* Floating Elements */}
                <div className="absolute top-0 right-0 animate-bounce delay-100">
                    <span className="text-2xl">⚡</span>
                </div>
                <div className="absolute bottom-0 left-0 animate-bounce delay-300">
                    <span className="text-2xl">🎮</span>
                </div>
            </div>

            <h2 className="text-4xl md:text-5xl font-black mb-4 bg-clip-text text-transparent bg-gradient-to-r from-blue-600 via-purple-600 to-pink-600 tracking-tight">
                Tournaments Coming Soon
            </h2>

            <p className="text-lg text-gray-600 dark:text-gray-400 max-w-lg mb-8 leading-relaxed">
                The ultimate competitive arena is under construction. Get ready for high-stakes brackets, massive prize pools, and glory on the blockchain.
            </p>

            {/* Feature Teasers */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 max-w-4xl w-full">
                {[
                    { icon: "💰", title: "Big Prize Pools", desc: "Compete for ETH & USDC" },
                    { icon: "🏆", title: "Bracket System", desc: "Single Elimination Glory" },
                    { icon: "🌍", title: "Global Rankings", desc: "Prove you're the best" }
                ].map((feature, i) => (
                    <div key={i} className="p-6 rounded-2xl bg-white dark:bg-[#13152A] border border-gray-200 dark:border-white/5 shadow-sm hover:translate-y-[-5px] transition-transform duration-300">
                        <div className="text-4xl mb-3">{feature.icon}</div>
                        <h3 className="font-bold text-gray-900 dark:text-white mb-1">{feature.title}</h3>
                        <p className="text-xs text-gray-500 font-bold uppercase tracking-widest">{feature.desc}</p>
                    </div>
                ))}
            </div>

            {/* Notification Signup (Visual Only) */}
            <div className="mt-12 flex flex-col sm:flex-row gap-3 w-full max-w-md">
                <input
                    type="email"
                    placeholder="Enter your email for updates..."
                    disabled
                    className="flex-1 px-6 py-4 rounded-xl bg-gray-100 dark:bg-white/5 border border-gray-200 dark:border-white/10 text-gray-500 cursor-not-allowed focus:outline-none font-medium"
                />
                <button disabled className="px-8 py-4 bg-gray-900 dark:bg-white/10 text-white dark:text-gray-400 font-bold rounded-xl cursor-not-allowed opacity-70">
                    Notify Me
                </button>
            </div>
        </div>
    );
}
