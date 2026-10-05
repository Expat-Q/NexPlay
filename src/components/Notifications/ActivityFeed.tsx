import React, { useState, useEffect } from 'react';
import { Bell, Trophy, Swords, UserPlus, AlertTriangle, Coins, ShieldCheck, ExternalLink } from 'lucide-react';
import { useAccount } from 'wagmi';
import { useRouter } from 'next/router';
import { toast } from 'react-hot-toast';
import { getUserOnchainActivities, UserOnchainActivity } from '@/lib/userActivity';

interface ActivityItem {
    id: number | string;
    type: 'battle_created' | 'battle_won' | 'rank_up' | 'new_player' | 'challenge' | 'onchain_deposit' | 'onchain_claim' | 'onchain_refund';
    text: string;
    timestamp: string;
    link?: string;
    explorerUrl?: string;
}

export default function ActivityFeed() {
    const { address } = useAccount();
    const router = useRouter();
    const [isExpanded, setIsExpanded] = useState(true);
    const [activities, setActivities] = useState<ActivityItem[]>([]);

    // Helper for relative time
    const formatTimeAgo = (timestampOrDate: number | string) => {
        const date = new Date(timestampOrDate);
        const now = new Date();
        const seconds = Math.floor((now.getTime() - date.getTime()) / 1000);

        if (seconds < 60) return "Just now";
        const minutes = Math.floor(seconds / 60);
        if (minutes < 60) return `${minutes}m ago`;
        const hours = Math.floor(minutes / 60);
        if (hours < 24) return `${hours}h ago`;
        return `${Math.floor(hours / 24)}d ago`;
    };

    // Load Onchain Activities + Listen for Updates
    const loadAllActivities = () => {
        const onchainList = getUserOnchainActivities(address);
        const mappedOnchain: ActivityItem[] = onchainList.map((a: UserOnchainActivity) => ({
            id: a.id,
            type: a.type === 'TOURNAMENT_ESCROW_DEPOSIT' 
                ? 'onchain_deposit' 
                : a.type === 'PRIZE_CLAIM' 
                ? 'onchain_claim' 
                : 'onchain_refund',
            text: `${a.title} (${a.amount ? `${a.amount} ${a.tokenSymbol || ''}` : ''})`,
            timestamp: formatTimeAgo(a.timestamp),
            explorerUrl: a.explorerUrl,
        }));

        fetch('/api/activity')
            .then(r => r.json())
            .then(data => {
                if (data && Array.isArray(data.activities)) {
                    const mappedApi: ActivityItem[] = data.activities.map((item: any) => ({
                        ...item,
                        timestamp: formatTimeAgo(item.timestamp),
                    }));

                    // Combine and deduplicate by text/id
                    const combined = [...mappedOnchain, ...mappedApi];
                    setActivities(combined.slice(0, 30));
                } else {
                    setActivities(mappedOnchain);
                }
            })
            .catch(() => {
                setActivities(mappedOnchain);
            });
    };

    useEffect(() => {
        loadAllActivities();

        const handleUpdate = () => loadAllActivities();
        window.addEventListener('nexplay:activity_updated', handleUpdate);
        const interval = setInterval(loadAllActivities, 15000);

        return () => {
            window.removeEventListener('nexplay:activity_updated', handleUpdate);
            clearInterval(interval);
        };
    }, [address]);

    const getIcon = (type: string) => {
        switch (type) {
            case 'battle_won': 
            case 'onchain_claim': 
                return <Trophy className="w-4 h-4 text-yellow-500" />;
            case 'onchain_deposit': 
                return <Coins className="w-4 h-4 text-blue-400" />;
            case 'onchain_refund': 
                return <ShieldCheck className="w-4 h-4 text-emerald-400" />;
            case 'battle_created': 
                return <Swords className="w-4 h-4 text-red-500" />;
            case 'rank_up': 
                return <div className="text-lg">👑</div>;
            case 'challenge': 
                return <AlertTriangle className="w-4 h-4 text-orange-500 animate-pulse" />;
            default: 
                return <UserPlus className="w-4 h-4 text-blue-500" />;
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
                        <span className="text-xs font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400">Live Activity & Ledger</span>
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
                            onClick={() => {
                                if (item.explorerUrl) {
                                    window.open(item.explorerUrl, '_blank');
                                } else if (item.link) {
                                    router.push(item.link);
                                }
                            }}
                            className={`flex items-start gap-3 animate-fadeIn p-2 rounded-lg transition-colors cursor-pointer hover:bg-blue-50 dark:hover:bg-blue-900/20 ring-1 ring-transparent hover:ring-blue-500/30`}
                        >
                            <div className="mt-0.5 p-1.5 bg-gray-100 dark:bg-white/5 rounded-full shrink-0 text-gray-900 dark:text-white">
                                {getIcon(item.type)}
                            </div>
                            <div className="min-w-0 flex-1">
                                <p className="text-xs font-bold text-gray-900 dark:text-white leading-tight truncate">{item.text}</p>
                                <div className="flex items-center gap-1.5 pt-0.5">
                                    <span className="text-[10px] text-gray-500">{item.timestamp}</span>
                                    {item.explorerUrl && (
                                        <span className="text-[9px] text-[#38BDF8] flex items-center gap-0.5 font-mono">
                                            <span>BaseScan</span>
                                            <ExternalLink className="w-2.5 h-2.5" />
                                        </span>
                                    )}
                                </div>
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
