import { Fragment, useState, useEffect, useRef } from 'react';
import { getPfpUrl } from '@/utils/pfp';

// ... inside component ...
// const getPfp = ... (removed)
const getProxyUrl = (url: string) => `/api/image-proxy?url=${encodeURIComponent(url)}`;
import { Dialog, Transition } from '@headlessui/react';
import Confetti from 'react-confetti';
import { useWindowSize } from 'react-use';
import { Battle } from '@/types/battle';
import { useRouter } from 'next/router';
import html2canvas from 'html2canvas';

interface WinnerModalProps {
    isOpen: boolean;
    onClose: () => void;
    battle: Battle;
    currentUserId?: string;
}

export default function WinnerModal({ isOpen, onClose, battle, currentUserId }: WinnerModalProps) {
    const router = useRouter();
    const { width, height } = useWindowSize();
    const [showConfetti, setShowConfetti] = useState(false);
    const cardRef = useRef<HTMLDivElement>(null);

    const winner = battle.player1.score > (battle.player2?.score || 0) ? battle.player1 : battle.player2;
    const isTie = battle.player1.score === (battle.player2?.score || 0);
    const isWinner = winner?.address === currentUserId;

    useEffect(() => {
        if (isOpen && !isTie) {
            setShowConfetti(true);
            const timer = setTimeout(() => setShowConfetti(false), 8000);
            return () => clearTimeout(timer);
        }
    }, [isOpen, isTie]);

    const getPfp = (username: string) => {
        if (!username) return 'https://unavatar.io/placeholder';
        // If it looks like a URL, return it
        if (username.startsWith('http')) return username;
        // Try generic unavatar which supports Twitter, Farcaster, etc.
        return `https://unavatar.io/${username}`;
    };
    const getProxyUrl = (url: string) => `/api/image-proxy?url=${encodeURIComponent(url)}`;

    const handleDownload = async () => {
        if (!cardRef.current) return;
        try {
            // Wait for images to load if needed, but proxy should be fast
            const canvas = await html2canvas(cardRef.current, {
                useCORS: true,
                backgroundColor: '#13152A',
                scale: 2
            });
            const link = document.createElement('a');
            link.download = `battle_victory_${battle.id}.png`;
            link.href = canvas.toDataURL('image/png');
            link.click();
        } catch (err) {
            console.error("Download failed", err);
        }
    };

    return (
        <Transition appear show={isOpen} as={Fragment}>
            <Dialog as="div" className="relative z-50" onClose={onClose}>
                {/* ... existing code ... */}

                <div className="fixed inset-0 overflow-y-auto">
                    <div className="flex min-h-full items-center justify-center p-4 text-center">
                        <Transition.Child
                        // ... props
                        >
                            <Dialog.Panel className="w-full max-w-md transform overflow-hidden rounded-3xl bg-white dark:bg-[#13152A] p-6 text-left align-middle shadow-xl transition-all border border-gray-200 dark:border-white/10 relative">
                                {showConfetti && <div className="fixed inset-0 pointer-events-none z-50"><Confetti width={width} height={height} numberOfPieces={200} recycle={false} /></div>}

                                <div ref={cardRef} className="flex flex-col items-center justify-center text-center space-y-6 py-4 bg-white dark:bg-[#13152A] rounded-2xl">

                                    {/* Header */}
                                    <div>
                                        <h2 className="text-3xl font-black uppercase italic tracking-tighter text-yellow-400 drop-shadow-[0_2px_10px_rgba(250,204,21,0.5)]">
                                            {isTie ? "It's a Draw!" : "Victory!"}
                                        </h2>
                                        <p className="text-gray-500 dark:text-gray-400 font-bold">
                                            {isTie ? "Well fought by both sides." : `The arena has a new champion.`}
                                        </p>
                                    </div>

                                    {/* Winner Display */}
                                    {winner && !isTie && (
                                        <div className="relative">
                                            <div className="absolute -inset-4 bg-gradient-to-tr from-yellow-400/20 to-orange-500/20 rounded-full blur-xl animate-pulse"></div>
                                            <div className="w-32 h-32 rounded-full border-4 border-yellow-400 shadow-[0_0_30px_rgba(250,204,21,0.4)] overflow-hidden bg-black relative z-10">
                                                <img
                                                    src={getProxyUrl(getPfpUrl(winner.twitterHandle, (winner as any).avatar))}
                                                    alt={winner.twitterHandle}
                                                    className="w-full h-full object-cover"
                                                    crossOrigin="anonymous"
                                                    onError={(e) => {
                                                        const target = e.target as HTMLImageElement;
                                                        if (!target.src.includes('boringavatars.com')) {
                                                            target.src = `https://source.boringavatars.com/beam/120/${winner.twitterHandle}?colors=e76f51,f4a261,e9c46a,2a9d8f,264653`;
                                                        }
                                                    }}
                                                />
                                            </div>
                                            <div className="absolute -bottom-2 left-1/2 -translate-x-1/2 bg-yellow-400 text-black font-black text-xs px-3 py-1 rounded-full uppercase tracking-widest z-20 shadow-lg">
                                                Winner
                                            </div>
                                        </div>
                                    )}

                                    {/* Score Board */}
                                    <div className="w-full bg-gray-50 dark:bg-black/20 rounded-2xl p-4 border border-gray-200 dark:border-white/5 flex items-center justify-between">
                                        <div className="text-center">
                                            <div className="text-xs font-bold text-gray-500 uppercase">@{battle.player1.twitterHandle}</div>
                                            <div className={`text-2xl font-black ${battle.player1.score > (battle.player2?.score || 0) ? "text-green-500" : "text-gray-400"}`}>
                                                {battle.player1.score}
                                            </div>
                                        </div>
                                        <div className="text-gray-300 dark:text-white/20 font-black italic text-xl">VS</div>
                                        <div className="text-center">
                                            <div className="text-xs font-bold text-gray-500 uppercase">@{battle.player2?.twitterHandle || 'Opponent'}</div>
                                            <div className={`text-2xl font-black ${(battle.player2?.score || 0) > battle.player1.score ? "text-green-500" : "text-gray-400"}`}>
                                                {battle.player2?.score || 0}
                                            </div>
                                        </div>
                                    </div>
                                </div>

                                {/* Actions (Outside of cardRef for cleanliness) */}
                                <div className="w-full space-y-3 pt-4">
                                    <button
                                        onClick={handleDownload}
                                        className="w-full py-4 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 text-white font-bold uppercase tracking-widest hover:scale-105 transition-transform shadow-lg"
                                    >
                                        Download Card 📸
                                    </button>
                                    <button
                                        onClick={onClose}
                                        className="w-full py-4 rounded-xl bg-gray-900 dark:bg-white text-white dark:text-black font-bold uppercase tracking-widest hover:scale-105 transition-transform"
                                    >
                                        Close Report
                                    </button>
                                    <button
                                        onClick={() => router.push('/battle')}
                                        className="uppercase text-xs font-bold text-gray-400 hover:text-gray-600 dark:hover:text-white transition-colors"
                                    >
                                        Back to Arena
                                    </button>
                                </div>

                            </Dialog.Panel>
                        </Transition.Child>
                    </div>
                </div>
            </Dialog>
        </Transition>
    );
}
