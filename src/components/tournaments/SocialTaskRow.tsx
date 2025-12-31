import React, { useState, useEffect } from 'react';

type SocialTask = {
    id: string;
    type: 'FOLLOW_X' | 'LIKE_X' | 'REPOST_X' | 'JOIN_FC_CHANNEL' | 'FOLLOW_FC' | 'LINK';
    targetId: string;
    targetUrl: string;
    isRequired: boolean;
    description?: string;
    title?: string;
};

interface SocialTaskRowProps {
    task: SocialTask;
    isVerified: boolean;
    onVerify: (taskId: string) => void;
}

export default function SocialTaskRow({ task, isVerified, onVerify }: SocialTaskRowProps) {
    const [loading, setLoading] = useState(false);

    const handleAction = async () => {
        if (isVerified) return;

        setLoading(true);

        // 1. Open the Link (Optimistic)
        window.open(task.targetUrl, '_blank');

        // 2. Simulate "Checking..." delay for UX
        setTimeout(() => {
            setLoading(false);
            onVerify(task.id);
        }, 1500);
    };

    const getIcon = () => {
        if (task.type.includes('_X')) return '🐦'; // Replace with SVG later
        if (task.type.includes('_FC')) return '🟣'; // Replace with SVG later
        return '📋';
    };

    const getLabel = () => {
        if (task.description) return task.description;
        if (task.title) return task.title;

        switch (task.type) {
            case 'FOLLOW_X': return `Follow on X`;
            case 'LIKE_X': return `Like Tweet`;
            case 'REPOST_X': return `Repost`;
            case 'JOIN_FC_CHANNEL': return `Join /${task.targetId}`;
            case 'FOLLOW_FC': return `Follow on Farcaster`;
            default: return 'Complete Task';
        }
    };

    return (
        <div
            onClick={handleAction}
            className={`flex items-center justify-between p-3 rounded-xl border transition-all cursor-pointer ${isVerified
                ? 'bg-green-500/10 border-green-500/20'
                : 'bg-white/5 border-white/10 hover:bg-white/10'
                }`}
        >
            <div className="flex items-center gap-3">
                <div className="text-xl">{getIcon()}</div>
                <div>
                    <div className="text-sm font-bold text-gray-900 dark:text-white">
                        {getLabel()}
                    </div>
                    {task.isRequired && (
                        <div className="text-[10px] text-red-400 font-bold uppercase">Required</div>
                    )}
                </div>
            </div>

            <div className="flex items-center">
                {loading ? (
                    <div className="w-5 h-5 border-2 border-blue-500 border-t-transparent rounded-full animate-spin"></div>
                ) : isVerified ? (
                    <div className="w-6 h-6 bg-green-500 rounded-full flex items-center justify-center text-white text-xs">✓</div>
                ) : (
                    <div className="w-6 h-6 rounded-full border-2 border-white/20"></div>
                )}
            </div>
        </div>
    );
}
