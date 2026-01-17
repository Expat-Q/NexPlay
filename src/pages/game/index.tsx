import React from 'react';
import Head from 'next/head';
import { useRouter } from 'next/router';
import { Trophy, Brain, Target, Zap, ArrowLeft } from 'lucide-react';

const GameHub = () => {
    const router = useRouter();

    const games = [
        {
            id: 'word-connect',
            title: 'Word Connect',
            description: 'Connect letters to form the correct sports term.',
            icon: <Brain className="w-8 h-8 text-purple-600 dark:text-purple-400" />,
            color: 'bg-gradient-to-br from-purple-500/10 to-blue-500/10 dark:from-purple-900/20 dark:to-blue-900/20',
            border: 'border-purple-200 dark:border-purple-500/30',
            hover: 'hover:border-purple-400 dark:hover:border-purple-400',
            path: '/game/word-connect'
        },
        {
            id: 'fill-box',
            title: 'Fill the Box',
            description: 'Test your sports knowledge. No hints.',
            icon: <Target className="w-8 h-8 text-blue-600 dark:text-blue-400" />,
            color: 'bg-gradient-to-br from-blue-500/10 to-cyan-500/10 dark:from-blue-900/20 dark:to-cyan-900/20',
            border: 'border-blue-200 dark:border-blue-500/30',
            hover: 'hover:border-blue-400 dark:hover:border-blue-400',
            path: '/game/fill-box'
        },
        {
            id: 'obstacle',
            title: 'Obstacle Avoid',
            description: 'Dodge obstacles. Test your reaction speed.',
            icon: <Zap className="w-8 h-8 text-yellow-600 dark:text-yellow-400" />,
            color: 'bg-gradient-to-br from-yellow-500/10 to-orange-500/10 dark:from-yellow-900/20 dark:to-orange-900/20',
            border: 'border-yellow-200 dark:border-yellow-500/30',
            hover: 'hover:border-yellow-400 dark:hover:border-yellow-400',
            path: '/game/obstacle'
        },
        {
            id: 'checkers',
            title: 'Checkers Royale',
            description: 'Classic strategy. Jump to capture.',
            icon: <div className="text-3xl">◎</div>,
            color: 'bg-gradient-to-br from-stone-500/10 to-orange-500/10 dark:from-stone-900/20 dark:to-orange-900/20',
            border: 'border-stone-200 dark:border-stone-500/30',
            hover: 'hover:border-orange-400 dark:hover:border-orange-400',
            path: '/game/checkers'
        },
        {
            id: 'ludo',
            title: 'Ludo Dash',
            description: 'Race to the finish. Roll the dice!',
            icon: <div className="text-3xl">🎲</div>,
            color: 'bg-gradient-to-br from-green-500/10 to-emerald-500/10 dark:from-green-900/20 dark:to-emerald-900/20',
            border: 'border-green-200 dark:border-green-500/30',
            hover: 'hover:border-green-400 dark:hover:border-green-400',
            path: '/game/ludo'
        },
        {
            id: 'chess',
            title: 'Chess Master',
            description: 'Checkmate the king. Strategic warfare.',
            icon: <div className="text-3xl">♟️</div>,
            color: 'bg-gradient-to-br from-gray-500/10 to-black/10 dark:from-gray-900/20 dark:to-black/20',
            border: 'border-gray-200 dark:border-gray-500/30',
            hover: 'hover:border-gray-400 dark:hover:border-gray-400',
            path: '/game/chess'
        },
        {
            id: 'battle',
            title: 'Battle Royale 1v1',
            description: 'Challenge a friend. Highest score wins.',
            icon: <div className="text-3xl">⚔️</div>,
            color: 'bg-gradient-to-br from-red-500/10 to-orange-500/10 dark:from-red-900/20 dark:to-orange-900/20',
            border: 'border-red-200 dark:border-red-500/30',
            hover: 'hover:border-red-400 dark:hover:border-red-400',
            path: '/battle/create'
        }
    ];

    return (
        <div className="min-h-screen bg-gray-50 dark:bg-[#0a0b1e] text-gray-900 dark:text-white p-4 md:p-8 pb-32 transition-colors duration-300">
            <Head>
                <title>Arcade Hub | Base Miniapp</title>
            </Head>

            <div className="max-w-7xl mx-auto w-full">
                {/* Header */}
                <div className="flex flex-col md:flex-row items-center gap-6 mb-12">
                    <button
                        onClick={() => router.push('/leaderboard')}
                        className="p-3 rounded-full bg-white hover:bg-gray-100 dark:bg-white/5 dark:hover:bg-white/10 border border-gray-200 dark:border-white/5 transition-all shadow-sm group"
                    >
                        <ArrowLeft className="w-6 h-6 text-gray-600 dark:text-gray-400 group-hover:text-black dark:group-hover:text-white" />
                    </button>
                    <div className="text-center md:text-left">
                        <h1 className="text-4xl font-black text-gray-900 dark:text-white tracking-tight mb-2">Arcade Arena</h1>
                        <p className="text-gray-500 dark:text-gray-400 text-lg">Boost your Squad Rank with daily challenges.</p>
                    </div>

                    {/* Stats Widget (Responsive Placement) */}
                    <div className="md:ml-auto w-full md:w-auto min-w-[300px] p-1 rounded-2xl bg-gradient-to-r from-pink-500 to-rose-500 p-[1px]">
                        <div className="bg-white dark:bg-[#0f1021] rounded-2xl p-4 flex items-center justify-between">
                            <div className="flex items-center gap-3">
                                <div className="p-3 bg-pink-50 dark:bg-pink-500/10 rounded-xl">
                                    <Trophy className="w-6 h-6 text-pink-500" />
                                </div>
                                <div>
                                    <div className="text-xs text-gray-500 uppercase font-bold tracking-wider">Multiplier</div>
                                    <div className="text-2xl font-black text-transparent bg-clip-text bg-gradient-to-r from-pink-600 to-rose-600">1.0x</div>
                                </div>
                            </div>
                            <div className="text-right pl-6 border-l border-gray-100 dark:border-white/5">
                                <div className="text-xs text-gray-400 uppercase font-bold tracking-wider">Best Score</div>
                                <div className="text-2xl font-bold text-gray-900 dark:text-white">0</div>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Game Grid */}
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {games.map((game) => (
                        <button
                            key={game.id}
                            onClick={() => router.push(game.path)}
                            className={`group relative w-full text-left p-8 rounded-3xl ${game.color} border-2 ${game.border} ${game.hover} hover:-translate-y-1 transition-all duration-300 overflow-hidden shadow-sm dark:shadow-none bg-white dark:bg-transparent`}
                        >
                            <div className="absolute inset-0 bg-white/60 dark:bg-white/5 opacity-0 group-hover:opacity-100 transition-opacity duration-300"></div>

                            <div className="relative z-10 flex flex-col h-full">
                                <div className="flex items-center justify-between mb-6">
                                    <div className="p-4 bg-white/80 dark:bg-white/10 rounded-2xl backdrop-blur-sm shadow-sm ring-1 ring-black/5">
                                        {game.icon}
                                    </div>
                                </div>

                                <h3 className="text-2xl font-bold text-gray-900 dark:text-white mb-3 bg-clip-text">{game.title}</h3>
                                <p className="text-gray-600 dark:text-gray-400 text-sm leading-relaxed font-medium opacity-90">{game.description}</p>

                                <div className="mt-8 pt-6 border-t border-black/5 dark:border-white/5 flex items-center text-sm font-bold text-gray-400 dark:text-gray-500 group-hover:text-gray-900 dark:group-hover:text-white transition-colors">
                                    <span>PLAY NOW</span>
                                    <div className="ml-auto w-8 h-8 rounded-full bg-black/5 dark:bg-white/10 flex items-center justify-center group-hover:scale-110 transition-transform">
                                        <ArrowLeft className="w-4 h-4 rotate-180" />
                                    </div>
                                </div>
                            </div>
                        </button>
                    ))}
                </div>

                {/* Footer Info */}
                <div className="mt-12 text-center">
                    <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-gray-100 dark:bg-white/5 text-xs font-bold text-gray-500 dark:text-gray-400 border border-gray-200 dark:border-white/5">
                        <Zap className="w-3 h-3" />
                        Playing games increases your global ranking margin
                    </div>
                </div>
            </div>
        </div>
    );
};

export default GameHub;
