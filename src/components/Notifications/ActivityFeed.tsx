import React, { useState, useEffect } from 'react';
import { Bell, Trophy, Swords, UserPlus, AlertTriangle } from 'lucide-react';
import { useAccount } from 'wagmi';
import { useRouter } from 'next/router';
import { toast } from 'react-hot-toast';

import { fetchJson } from '@/lib/api';

interface ActivityItem {
    id: number | string;
    type: 'battle_created' | 'battle_won' | 'rank_up' | 'new_player' | 'challenge';
    text: string;
    timestamp: string;
    link?: string;
}

export default function ActivityFeed() {
    const { address } = useAccount();
    const router = useRouter();
    const [isExpanded, setIsExpanded] = useState(true);
    const [activities, setActivities] = useState<ActivityItem[]>([]);

    // Challenge Polling
    useEffect(() => {
        if (!address) return;

        const checkChallenges = async () => {
            try {
                // Dynamic import
                const { getBattles } = await import('@/lib/backendApi');
                const pendingBattles = await getBattles('PENDING');

                // Find ALL challenges for me
                const myChallenges = pendingBattles.filter((b: any) =>
                    b.player2?.wallet?.toLowerCase() === address.toLowerCase() ||
                    b.player2?.address?.toLowerCase() === address.toLowerCase()
                );

                if (myChallenges.length > 0) {
                    setActivities(prev => {
                        const newItems: ActivityItem[] = [];
                        const notified = JSON.parse(localStorage.getItem('notified_battles') || '[]');

                        myChallenges.forEach((challenge: any) => {
                            const link = `/battle/${challenge.id}`;
                            // Check local state AND persistent storage
                            const alreadyInFeed = prev.some(a => a.type === 'challenge' && a.link === link);
                            const alreadyNotified = notified.includes(challenge.id);

                            if (!alreadyInFeed) {
                                const newActivity: ActivityItem = {
                                    id: Date.now() + Math.random(),
                                    type: 'challenge',
                                    text: `⚔️ You have been challenged by @${challenge.player1.username || 'Unknown'}!`,
                                    timestamp: 'Action Required',
                                    link: link
                                };
                                newItems.push(newActivity);

                                // Only toast if not previously notified in this browser session
                                if (!alreadyNotified) {
                                    toast(`${newActivity.text}`, { icon: '⚔️', duration: 5000 });
                                    notified.push(challenge.id);
                                }
                            }
                        });

                        if (newItems.length > 0) {
                            localStorage.setItem('notified_battles', JSON.stringify(notified));
                            setIsExpanded(true);
                            return [...newItems, ...prev];
                        }
                        return prev;
                    });
                }

            } catch (err) {
                // Silent error
            }
        };

        const interval = setInterval(checkChallenges, 10000); // Check every 10s
        checkChallenges(); // Initial check
        return () => clearInterval(interval);
    }, [address]);

    // Poll for real activity
    useEffect(() => {
        const fetchActivity = async () => {
            try {
                const data = await fetchJson<any>('/api/activity');
                if (data && Array.isArray(data.activities)) {
                    // Format timestamps relative to now (simple helper)
                    const formatted = data.activities.map((item: any) => ({
                        ...item,
                        timestamp: formatTimeAgo(item.timestamp)
                    }));

                    setActivities(formatted);
                }
            } catch (e) {
                // Silently fallback on network error
            }
        };

        fetchActivity();
        const interval = setInterval(fetchActivity, 10000);
        return () => clearInterval(interval);
    }, []);

    // Helper for relative time
    const formatTimeAgo = (dateString: string) => {
        const date = new Date(dateString);
        const now = new Date();
        const seconds = Math.floor((now.getTime() - date.getTime()) / 1000);

        if (seconds < 60) return "Just now";
        const minutes = Math.floor(seconds / 60);
        if (minutes < 60) return `${minutes}m ago`;
        const hours = Math.floor(minutes / 60);
        if (hours < 24) return `${hours}h ago`;
        return `${Math.floor(hours / 24)}d ago`;
    };

    const getIcon = (type: string) => {
        switch (type) {
            case 'battle_won': return <Trophy className="w-4 h-4 text-yellow-500" />;
            case 'battle_created': return <Swords className="w-4 h-4 text-red-500" />;
            case 'rank_up': return <div className="text-lg">👑</div>;
            case 'challenge': return <AlertTriangle className="w-4 h-4 text-orange-500 animate-pulse" />;
            default: return <UserPlus className="w-4 h-4 text-blue-500" />;
        }
    };

    return (
        <div className="fixed bottom-4 right-4 z-40 hidden md:block transition-all duration-300">
            <div className={`bg-white/90 dark:bg-[#13152A]/90 backdrop-blur-md border border-gray-200 dark:border-white/10 rounded-2xl shadow-2xl w-80 overflow-hidden transition-all duration-300 ${isExpanded ? 'max-h-96' : 'max-h-14'}`}>

                {/* Header Toggle */}
                <div
                    onClick={() => setIsExpanded(!isExpanded)}
                    className="p-4 flex items-center justify-between cursor-pointer hover:bg-gray-50 dark:hover:bg-white/5 transition-colors"
                >
                    <div className="flex items-center gap-2">
                        <Bell className={`w-4 h-4 text-blue-500 ${isExpanded ? '' : 'animate-pulse'}`} />
                        <span className="text-xs font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400">Live Activity</span>
                    </div>
                    <div className={`transition-transform duration-300 ${isExpanded ? 'rotate-180' : ''}`}>
                        <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-gray-400"><polyline points="6 9 12 15 18 9"></polyline></svg>
                    </div>
                </div>

                {/* List */}
                <div className="px-4 pb-4 space-y-3 overflow-y-auto max-h-80 relative">
                    {/* Fade mask at bottom */}
                    {isExpanded && <div className="sticky bottom-0 left-0 right-0 h-4 bg-gradient-to-t from-white dark:from-[#13152A] to-transparent pointer-events-none z-10"></div>}

                    {activities.map((item) => (
                        <div
                            key={item.id}
                            onClick={() => item.link && router.push(item.link)}
                            className={`flex items-start gap-3 animate-fadeIn p-2 rounded-lg transition-colors ${item.link ? 'cursor-pointer hover:bg-blue-50 dark:hover:bg-blue-900/20 ring-1 ring-transparent hover:ring-blue-500/30' : ''}`}
                        >
                            <div className="mt-0.5 p-1.5 bg-gray-100 dark:bg-white/5 rounded-full shrink-0 text-gray-900 dark:text-white">
                                {getIcon(item.type)}
                            </div>
                            <div>
                                <p className="text-xs font-bold text-gray-900 dark:text-white leading-tight">{item.text}</p>
                                <span className="text-[10px] text-gray-500">{item.timestamp}</span>
                            </div>
                        </div>
                    ))}

                    {activities.length === 0 && (
                        <div className="text-center text-xs text-gray-400 py-4">No recent activity</div>
                    )}
                </div>
            </div>
        </div>
    );
}
