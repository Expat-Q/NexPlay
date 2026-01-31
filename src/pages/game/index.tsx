import React from 'react';
import Head from 'next/head';
import { useRouter } from 'next/router';
import { Trophy, Brain, Target, Zap, ArrowLeft } from 'lucide-react';
import { useResponsiveSize } from '@/hooks/useResponsiveSize';
import { ViewportManager } from '@/utils/ViewportManager';
import { TouchManager } from '@/utils/TouchManager';
import SafeAreaManager from '@/components/SafeAreaManager';

const GameHub = () => {
    const router = useRouter();
    const responsive = useResponsiveSize();

    // Initialize viewport management
    React.useEffect(() => {
        ViewportManager.setViewportMeta(ViewportManager.getGameViewportConfig());

        return () => {
            ViewportManager.cleanup();
        };
    }, []);

    // Setup touch targets for game cards
    React.useEffect(() => {
        const gameCards = document.querySelectorAll('[data-game-card]');
        const buttons = document.querySelectorAll('[data-gamehub-button]');

        TouchManager.setupTouchTargets([
            ...Array.from(gameCards) as HTMLElement[],
            ...Array.from(buttons) as HTMLElement[]
        ]);

        return () => {
            TouchManager.clearTouchTargets();
        };
    }, []);

    const games = [
        {
            id: 'word-connect',
            title: 'Word Link',
            description: 'Connect letters to form the correct sports term.',
            icon: <Brain className="w-8 h-8 text-purple-600 dark:text-purple-400" />,
            color: 'bg-gradient-to-br from-purple-500/10 to-blue-500/10 dark:from-purple-900/20 dark:to-blue-900/20',
            border: 'border-purple-200 dark:border-purple-500/30',
            hover: 'hover:border-purple-400 dark:hover:border-purple-400',
            path: '/game/word-connect'
        },
        {
            id: 'fill-box',
            title: 'Trivia Rush',
            description: 'Test your sports knowledge. No hints.',
            icon: <Target className="w-8 h-8 text-blue-600 dark:text-blue-400" />,
            color: 'bg-gradient-to-br from-blue-500/10 to-cyan-500/10 dark:from-blue-900/20 dark:to-cyan-900/20',
            border: 'border-blue-200 dark:border-blue-500/30',
            hover: 'hover:border-blue-400 dark:hover:border-blue-400',
            path: '/game/fill-box'
        },
        {
            id: 'obstacle',
            title: 'Hyper Dodge',
            description: 'High-speed reflex challenge.',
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
        <SafeAreaManager>
            <div className="min-h-screen bg-gray-50 dark:bg-[#0a0b1e] text-gray-900 dark:text-white transition-colors duration-300 touch-none p-responsive">
                <Head>
                    <title>Arcade Hub | Base Miniapp</title>
                </Head>

                <div className="mx-auto w-full" style={{ maxWidth: Math.min(responsive.width, 1200) }}>
                    {/* Header */}
                    <div className="flex flex-col items-center space-mobile my-responsive">
                        <div className="w-full flex items-center justify-between">
                            <button
                                onClick={() => router.push('/leaderboard')}
                                className="btn-touch rounded-full bg-white hover:bg-gray-100 dark:bg-white/5 dark:hover:bg-white/10 border border-gray-200 dark:border-white/5 shadow-sm group"
                                data-gamehub-button="back"
                            >
                                <ArrowLeft className="text-gray-600 dark:text-gray-400 group-hover:text-black dark:group-hover:text-white transition-responsive"
                                    size={responsive.getResponsiveIconSize()} />
                            </button>

                            {/* Stats Widget - Responsive */}
                            <div className="rounded-2xl bg-gradient-to-r from-pink-500 to-rose-500 p-[1px] transition-responsive"
                                style={{ minWidth: Math.min(250, responsive.width * 0.6) }}>
                                <div className="bg-white dark:bg-[#0f1021] rounded-2xl flex items-center justify-between p-responsive">
                                    <div className="flex items-center space-mobile">
                                        <div className="bg-pink-50 dark:bg-pink-500/10 rounded-xl p-responsive">
                                            <Trophy className="text-pink-500" size={responsive.getResponsiveIconSize()} />
                                        </div>
                                        <div>
                                            <div className="text-gray-500 uppercase font-bold tracking-wider text-responsive-xs">Multiplier</div>
                                            <div className="font-black text-transparent bg-clip-text bg-gradient-to-r from-pink-600 to-rose-600 text-responsive-xl">1.0x</div>
                                        </div>
                                    </div>
                                    <div className="text-right border-l border-gray-100 dark:border-white/5 px-responsive">
                                        <div className="text-gray-400 dark:text-gray-500 uppercase font-bold tracking-wider text-responsive-xs">Best Score</div>
                                        <div className="font-bold text-gray-900 dark:text-white text-responsive-xl">0</div>
                                    </div>
                                </div>
                            </div>
                        </div>

                        <div className="text-center">
                            <h1 className="font-black text-gray-900 dark:text-white tracking-tight text-responsive-3xl my-responsive">
                                Arcade Arena
                            </h1>
                            <p className="text-gray-500 dark:text-gray-400 text-responsive-lg">
                                Boost your Squad Rank with daily challenges.
                            </p>
                        </div>
                    </div>

                    {/* Game Grid */}
                    <div className="card-grid-responsive">
                        {games.map((game) => (
                            <button
                                key={game.id}
                                onClick={() => router.push(game.path)}
                                className={`group relative w-full text-left rounded-3xl ${game.color} border-2 ${game.border} ${game.hover} hover:-translate-y-1 transition-responsive duration-300 overflow-hidden shadow-sm dark:shadow-none bg-white dark:bg-transparent touch-target`}
                                style={{
                                    padding: responsive.getResponsiveSpacing().medium,
                                    minHeight: TouchManager.MIN_TOUCH_TARGET * 3
                                }}
                                data-game-card={game.id}
                            >
                                <div className="absolute inset-0 bg-white/60 dark:bg-white/5 opacity-0 group-hover:opacity-100 transition-opacity duration-300"></div>

                                <div className="relative z-10 flex flex-col h-full">
                                    <div className="flex items-center justify-between"
                                        style={{ marginBottom: responsive.getResponsiveSpacing().medium }}>
                                        <div className="bg-white/80 dark:bg-white/10 rounded-2xl backdrop-blur-sm shadow-sm ring-1 ring-black/5 transition-responsive"
                                            style={{ padding: responsive.getResponsiveSpacing().small }}>
                                            {game.icon}
                                        </div>
                                    </div>

                                    <h3 className="font-bold text-gray-900 dark:text-white bg-clip-text text-responsive-xl transition-responsive"
                                        style={{ marginBottom: responsive.getResponsiveSpacing().small }}>
                                        {game.title}
                                    </h3>
                                    <p className="text-gray-600 dark:text-gray-400 leading-relaxed font-medium opacity-90 text-responsive-sm">
                                        {game.description}
                                    </p>

                                    <div className="mt-auto pt-6 border-t border-black/5 dark:border-white/5 flex items-center font-bold text-gray-400 dark:text-gray-500 group-hover:text-gray-900 dark:group-hover:text-white transition-responsive text-responsive-sm">
                                        <span>PLAY NOW</span>
                                        <div className="ml-auto rounded-full bg-black/5 dark:bg-white/10 flex items-center justify-center group-hover:scale-110 transition-responsive"
                                            style={{
                                                width: responsive.getResponsiveSpacing().large,
                                                height: responsive.getResponsiveSpacing().large
                                            }}>
                                            <ArrowLeft className="rotate-180" size={responsive.getResponsiveIconSize('sm')} />
                                        </div>
                                    </div>
                                </div>
                            </button>
                        ))}
                    </div>

                    {/* Footer Info */}
                    <div className="text-center my-responsive">
                        <div className="inline-flex items-center rounded-full bg-gray-100 dark:bg-white/5 border border-gray-200 dark:border-white/5 space-mobile p-responsive font-bold text-gray-500 dark:text-gray-400 text-responsive-xs">
                            <Zap size={responsive.getResponsiveIconSize('sm')} />
                            Playing games increases your global ranking margin
                        </div>
                    </div>
                </div>
            </div>
        </SafeAreaManager>
    );
};

export default GameHub;
