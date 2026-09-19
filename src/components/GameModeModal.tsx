import { X, User, Zap, Share2, Bot, Link as LinkIcon, Swords, Copy, Loader2 } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { useState, useEffect } from 'react';
import { toast } from 'react-hot-toast';

interface GameModeModalProps {
    isOpen: boolean;
    onClose: () => void;
    onSelectMode: (mode: 'solo' | 'live') => void;
    gameTitle: string;
    onCreateInvite: (opponent: string) => Promise<string | null>;
}

export const GameModeModal = ({ isOpen, onClose, onSelectMode, gameTitle, onCreateInvite }: GameModeModalProps) => {
    const [step, setStep] = useState<'select' | 'input' | 'share'>('select');
    const [opponent, setOpponent] = useState('');
    const [loading, setLoading] = useState(false);
    const [inviteLink, setInviteLink] = useState('');

    useEffect(() => {
        if (!isOpen) {
            setStep('select');
            setOpponent('');
            setInviteLink('');
            setLoading(false);
        }
    }, [isOpen]);

    if (!isOpen) return null;

    const handleInviteClick = () => {
        setStep('input');
    };

    const handleCreateInviteInternal = async () => {
        setLoading(true);
        try {
            const link = await onCreateInvite(opponent);
            if (link) {
                setInviteLink(link);
                setStep('share');
            }
        } catch (e) {
            console.error(e);
        } finally {
            setLoading(false);
        }
    };

    const copyLink = () => {
        navigator.clipboard.writeText(inviteLink);
        toast.success("Link Copied!");
    };

    const shareOnX = () => {
        const text = `I challenge you to a game of ${gameTitle} on Base Sport! 🏟️⚔️ \n\nAccept now: ${inviteLink}`;
        window.open(`https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}`, '_blank');
    };

    const modes = [
        {
            id: 'solo',
            title: 'VS CPU',
            description: 'Practice against the bot.',
            icon: <img src="/assets/cartoon_ui/blue/gamepad.png" alt="Bot" className="w-9 h-9 object-contain drop-shadow-md" />,
            color: 'from-blue-500/10 to-blue-600/10',
            border: 'hover:border-blue-500/50',
            onClick: () => onSelectMode('solo')
        },
        {
            id: 'live',
            title: 'Live Match',
            description: 'Find a random opponent.',
            icon: <img src="/assets/cartoon_ui/yellow/play.png" alt="Live Match" className="w-9 h-9 object-contain drop-shadow-md" />,
            color: 'from-yellow-500/10 to-orange-500/10',
            border: 'hover:border-yellow-500/50',
            onClick: () => onSelectMode('live')
        },
        {
            id: 'invite',
            title: 'Invite Friend',
            description: 'Send a challenge link.',
            icon: <img src="/assets/cartoon_ui/purple/mail.png" alt="Invite Friend" className="w-9 h-9 object-contain drop-shadow-md" />,
            color: 'from-purple-500/10 to-pink-500/10',
            border: 'hover:border-purple-500/50',
            onClick: handleInviteClick
        }
    ];

    return (
        <AnimatePresence>
            <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
                <motion.div
                    initial={{ opacity: 0, scale: 0.95 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.95 }}
                    className="bg-[#13152A] p-8 rounded-[2.5rem] w-full max-w-md border border-white/10 shadow-2xl relative overflow-hidden"
                >
                    <button
                        onClick={onClose}
                        className="absolute top-6 right-6 w-8 h-8 rounded-full flex items-center justify-center hover:scale-110 active:scale-95 transition-transform z-10 drop-shadow-md"
                    >
                        <img src="/assets/cartoon_ui/red/close.png" alt="Close" className="w-full h-full object-contain" />
                    </button>

                    {/* Step 1: Select Mode */}
                    {step === 'select' && (
                        <div className="animate-in fade-in slide-in-from-bottom-4 duration-300">
                            <div className="text-center mb-8">
                                <h2 className="text-3xl font-black text-white italic uppercase tracking-tighter italic">
                                    {gameTitle}
                                </h2>
                                <p className="text-gray-400 font-medium">Choose your game mode</p>
                            </div>

                            <div className="grid grid-cols-1 gap-4">
                                {modes.map((mode) => (
                                    <button
                                        key={mode.id}
                                        onClick={mode.onClick}
                                        className={`group flex items-center gap-6 p-6 rounded-3xl bg-gradient-to-br ${mode.color} border-2 border-white/5 ${mode.border} transition-all duration-300 text-left hover:scale-[1.02] active:scale-95`}
                                    >
                                        <div className="p-4 rounded-2xl bg-white/5 border border-white/5 group-hover:scale-110 transition-transform">
                                            {mode.icon}
                                        </div>
                                        <div>
                                            <h4 className="text-xl font-bold text-white uppercase tracking-wider">{mode.title}</h4>
                                            <p className="text-gray-400 text-sm">{mode.description}</p>
                                        </div>
                                    </button>
                                ))}
                            </div>
                        </div>
                    )}

                    {/* Step 2: Input Username */}
                    {step === 'input' && (
                        <div className="animate-in fade-in slide-in-from-right-4 duration-300">
                            <div className="text-center mb-8">
                                <h2 className="text-2xl font-black text-white italic uppercase tracking-tighter">
                                    Invite Friend
                                </h2>
                                <p className="text-gray-400 font-medium">Enter opponent&apos;s username</p>
                            </div>

                            <div className="space-y-6">
                                <div className="relative">
                                    <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                                        <User className="text-gray-500 w-5 h-5" />
                                    </div>
                                    <input
                                        type="text"
                                        value={opponent}
                                        onChange={(e) => setOpponent(e.target.value)}
                                        placeholder="Username (Optional)"
                                        className="w-full bg-white/5 border border-white/10 rounded-2xl py-4 pl-12 pr-4 text-white font-bold outline-none focus:border-purple-500/50 transition-colors"
                                        autoFocus
                                    />
                                </div>

                                <button
                                    onClick={handleCreateInviteInternal}
                                    disabled={loading}
                                    className="w-full py-4 bg-gradient-to-r from-purple-600 to-pink-600 rounded-2xl font-black text-xl text-white shadow-lg hover:shadow-purple-500/20 hover:scale-[1.02] active:scale-[0.98] transition-all disabled:opacity-50 flex items-center justify-center gap-2"
                                >
                                    {loading ? (
                                        <Loader2 className="animate-spin" />
                                    ) : (
                                        <>CREATE BATTLE (5 $NEX) <Swords size={20} /></>
                                    )}
                                </button>

                                <button
                                    onClick={() => setStep('select')}
                                    className="w-full py-2 text-gray-500 hover:text-white transition-colors text-sm font-bold uppercase tracking-wider"
                                >
                                    Back
                                </button>
                            </div>
                        </div>
                    )}

                    {/* Step 3: Share Link */}
                    {step === 'share' && (
                        <div className="animate-in fade-in slide-in-from-right-4 duration-300">
                            <div className="text-center mb-8">
                                <div className="w-16 h-16 bg-green-500/20 rounded-full flex items-center justify-center mx-auto mb-4 border border-green-500/30">
                                    <LinkIcon className="text-green-500 w-8 h-8" />
                                </div>
                                <h2 className="text-2xl font-black text-white italic uppercase tracking-tighter">
                                    Challenge Ready
                                </h2>
                                <p className="text-gray-400 font-medium text-sm px-4">
                                    Share this link with {opponent || 'your friend'} to start the game.
                                </p>
                            </div>

                            <div className="space-y-4">
                                <div className="bg-black/40 border border-white/10 rounded-2xl p-4 flex items-center justify-between gap-4 group">
                                    <code className="text-purple-400 text-sm truncate flex-1 font-mono">
                                        {inviteLink}
                                    </code>
                                    <button
                                        onClick={copyLink}
                                        className="p-2 bg-purple-600 rounded-lg hover:bg-purple-500 transition-colors shrink-0"
                                    >
                                        <Copy size={18} className="text-white" />
                                    </button>
                                </div>

                                <button
                                    onClick={shareOnX}
                                    className="w-full py-4 bg-white text-black rounded-2xl font-black text-lg flex items-center justify-center gap-2 hover:bg-gray-200 transition-all hover:scale-[1.02] active:scale-[0.98]"
                                >
                                    <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24"><path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" /></svg>
                                    CHALLENGE ON X
                                </button>

                                <div className="bg-purple-500/10 border border-purple-500/20 rounded-2xl p-4 flex items-center gap-4">
                                    <div className="w-2 h-2 bg-purple-500 rounded-full animate-pulse shadow-[0_0_8px_rgba(168,85,247,0.5)]"></div>
                                    <p className="text-purple-400 text-xs font-bold uppercase tracking-widest">
                                        Waiting for opponent to join...
                                    </p>
                                </div>
                            </div>
                        </div>
                    )}
                </motion.div>
            </div>
        </AnimatePresence>
    );
};
