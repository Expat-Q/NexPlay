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
            icon: <Brain className="w-8 h-8 text-purple-400" />,
            color: 'from-purple-900/40 to-blue-900/40',
            border: 'border-purple-500/20',
            path: '/game/word-connect'
        },
        {
            id: 'fill-box',
            title: 'Fill the Box',
            description: 'Test your sports knowledge. No hints.',
            icon: <Target className="w-8 h-8 text-blue-400" />,
            color: 'from-blue-900/40 to-cyan-900/40',
            border: 'border-blue-500/20',
            path: '/game/fill-box'
        },
        {
            id: 'obstacle',
            title: 'Obstacle Avoid',
            description: 'Dodge obstacles. Test your reaction speed.',
            icon: <Zap className="w-8 h-8 text-yellow-400" />,
            color: 'from-yellow-900/40 to-orange-900/40',
            border: 'border-yellow-500/20',
            path: '/game/obstacle'
        },
        {
            id: 'battle',
            title: 'Battle Royale 1v1',
            description: 'Challenge a friend. Highest score wins.',
            icon: <div className="text-3xl">⚔️</div>,
            color: 'from-red-900/40 to-orange-900/40',
            border: 'border-red-500/20',
            path: '/battle/create'
        }
    ];

    return (
        <div className="min-h-screen bg-[#0a0b1e] text-white p-6 pb-24">
            <Head>
                <title>Arcade Hub | Base Miniapp</title>
            </Head>

            <div className="max-w-md mx-auto">
                {/* Header */}
                <div className="flex items-center gap-4 mb-8">
                    <button
                        onClick={() => router.push('/leaderboard')}
                        className="p-2 rounded-full bg-white/5 hover:bg-white/10 transition-colors"
                    >
                        <ArrowLeft className="w-6 h-6" />
                    </button>
                    <div>
                        <h1 className="text-2xl font-black">Arcade Arena</h1>
                        <p className="text-gray-400 text-sm">Boost your Squad Rank</p>
                    </div>
                </div>

                {/* Stats Preview (Mock for now) */}
                <div className="p-4 rounded-2xl bg-gradient-to-r from-pink-500/10 to-rose-500/10 border border-pink-500/20 mb-8 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                        <div className="p-2 bg-pink-500/20 rounded-lg">
                            <Trophy className="w-5 h-5 text-pink-400" />
                        </div>
                        <div>
                            <div className="text-xs text-gray-400 uppercase font-bold">Multiplier</div>
                            <div className="text-xl font-black text-white">1.0x</div>
                        </div>
                    </div>
                    <div className="text-right">
                        <div className="text-xs text-gray-400 uppercase font-bold">Best Score</div>
                        <div className="text-xl font-bold text-white">0</div>
                    </div>
                </div>

                {/* Game List */}
                <div className="space-y-4">
                    {games.map((game) => (
                        <button
                            key={game.id}
                            onClick={() => router.push(game.path)}
                            className={`w-full text-left p-6 rounded-2xl bg-gradient-to-r ${game.color} border ${game.border} hover:scale-[1.02] active:scale-[0.98] transition-all group relative overflow-hidden`}
                        >
                            <div className="absolute inset-0 bg-white/5 opacity-0 group-hover:opacity-100 transition-opacity"></div>
                            <div className="flex items-start justify-between relative z-10">
                                <div>
                                    <div className="flex items-center gap-3 mb-2">
                                        {game.icon}
                                        <h3 className="text-xl font-bold">{game.title}</h3>
                                    </div>
                                    <p className="text-gray-400 text-sm leading-relaxed max-w-[85%]">{game.description}</p>
                                </div>
                            </div>
                        </button>
                    ))}
                </div>

                {/* Info */}
                <div className="mt-8 text-center">
                    <p className="text-xs text-gray-500">
                        Scores from these games multiply your squad's voting power.
                    </p>
                </div>
            </div>
        </div>
    );
};

export default GameHub;
