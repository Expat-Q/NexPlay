import React, { useState } from 'react';
import { 
  X, 
  Share2, 
  Copy, 
  Ticket, 
  Handshake, 
  Sparkles, 
  Check, 
  Trophy, 
  ExternalLink,
  Flame
} from 'lucide-react';
import toast from 'react-hot-toast';
import { playSound } from '@/utils/sound';
import GameSprite from '@/components/ui/GameSprite';
import { useTheme } from '@/providers/ThemeProvider';

interface CollabWlModalProps {
  isOpen: boolean;
  onClose: () => void;
  defaultProjectName?: string;
  defaultPartnerName?: string;
  onLaunchTournament?: (config: {
    title: string;
    partner: string;
    wlSpots: string;
    game: string;
  }) => void;
}

export default function CollabWlModal({
  isOpen,
  onClose,
  defaultProjectName = 'Based Fellas',
  defaultPartnerName = 'Mfers',
  onLaunchTournament,
}: CollabWlModalProps) {
  const { isLush } = useTheme();
  const [projectName, setProjectName] = useState(defaultProjectName);
  const [partnerName, setPartnerName] = useState(defaultPartnerName);
  const [gameTitle, setGameTitle] = useState<'ludo' | 'chess' | 'checkers'>('ludo');
  const [wlSpots, setWlSpots] = useState('20');
  const [copied, setCopied] = useState(false);

  if (!isOpen) return null;

  const gameDisplay = gameTitle === 'ludo' ? '3D Ludo Battle' : gameTitle === 'chess' ? '3D Chess Grandmaster' : '3D Checkers Showdown';

  const announcementText = `⚔️ NEXPLAY COLLAB TOURNAMENT ANNOUNCEMENT ⚔️

🔥 @${projectName.replace(/\s+/g, '')} x @${partnerName.replace(/\s+/g, '')} are teaming up on @NexPlayApp!

🏆 Championship: ${gameDisplay}
🎟️ Prize Pool: ${wlSpots} Guaranteed Whitelist (WL) Spots + Onchain Escrow
🎮 Platform: Base Onchain Gaming Miniapp

Holders from both communities, get ready to battle for supremacy! 🛡️⚡
Play now on https://nexplay.game

#NexPlay #Base #NFTCommunity #WLSpot #Gaming`;

  const handleCopy = () => {
    playSound('button');
    navigator.clipboard.writeText(announcementText);
    setCopied(true);
    toast.success('Announcement copied to clipboard!', { icon: '📋' });
    setTimeout(() => setCopied(false), 2500);
  };

  const handleShareX = () => {
    playSound('win');
    const twitterUrl = `https://twitter.com/intent/tweet?text=${encodeURIComponent(announcementText)}`;
    window.open(twitterUrl, '_blank');
  };

  const handleCreateTournament = () => {
    playSound('button');
    onLaunchTournament?.({
      title: `${projectName} x ${partnerName} Collab Cup`,
      partner: partnerName,
      wlSpots,
      game: gameTitle,
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-3 sm:p-4 overflow-y-auto animate-fadeIn select-none">
      <div 
        onClick={(e) => e.stopPropagation()}
        className={`w-full max-w-md rounded-3xl border-2 shadow-2xl p-5 space-y-4 relative overflow-hidden transition-all my-auto ${
          isLush 
            ? 'bg-white border-[#86EFAC] text-[#0F172A] shadow-[0_12px_40px_rgba(22,101,52,0.2)]' 
            : 'bg-gradient-to-b from-[#0F172A] via-[#0E1626] to-[#070D1B] border-[#38BDF8]/60 text-white shadow-[0_0_40px_rgba(0,229,255,0.25)]'
        }`}
      >
        {/* Ambient Top Glow */}
        <div className={`absolute top-0 left-1/2 -translate-x-1/2 w-64 h-32 rounded-full blur-[60px] pointer-events-none ${
          isLush ? 'bg-[#22C55E]/20' : 'bg-[#00E5FF]/20'
        }`} />

        {/* Modal Header */}
        <div className="flex items-center justify-between border-b border-black/10 dark:border-white/10 pb-3 relative z-10">
          <div className="flex items-center gap-2">
            <div className="p-2 rounded-xl bg-gradient-to-br from-yellow-400 to-amber-600 text-black shadow-md">
              <Ticket className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-game uppercase tracking-wide flex items-center gap-1.5">
                <span>Collab & WL Announcement</span>
                <Sparkles className="w-3.5 h-3.5 text-yellow-400 animate-spin" />
              </h3>
              <p className={`text-[10px] ${isLush ? 'text-[#166534]' : 'text-[#94A3B8]'}`}>
                Generate viral social posts & host partner tournaments
              </p>
            </div>
          </div>

          <button
            onClick={() => {
              playSound('button');
              onClose();
            }}
            className="p-1.5 rounded-xl border border-black/10 dark:border-white/10 text-gray-400 hover:text-white bg-black/5 dark:bg-white/5 active:scale-95"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Configuration Form */}
        <div className="space-y-3 relative z-10 text-xs">
          
          {/* Project & Partner Name Row */}
          <div className="grid grid-cols-2 gap-2">
            <div className="space-y-1">
              <label className={`text-[10px] font-game uppercase tracking-wider block ${isLush ? 'text-[#0F172A]' : 'text-[#94A3B8]'}`}>
                Host Collection
              </label>
              <input
                type="text"
                value={projectName}
                onChange={(e) => setProjectName(e.target.value)}
                placeholder="e.g. Based Fellas"
                className={`w-full px-3 py-2 rounded-xl border text-xs font-bold outline-none ${
                  isLush ? 'bg-[#F0FDF4] border-[#BBF7D0] text-[#0F172A] focus:border-[#22C55E]' : 'bg-[#070D1B] border-[#1E293B] text-white focus:border-[#38BDF8]'
                }`}
              />
            </div>

            <div className="space-y-1">
              <label className={`text-[10px] font-game uppercase tracking-wider block ${isLush ? 'text-[#0F172A]' : 'text-[#94A3B8]'}`}>
                Partner Collection
              </label>
              <input
                type="text"
                value={partnerName}
                onChange={(e) => setPartnerName(e.target.value)}
                placeholder="e.g. Mfers, Pudgy"
                className={`w-full px-3 py-2 rounded-xl border text-xs font-bold outline-none ${
                  isLush ? 'bg-[#F0FDF4] border-[#BBF7D0] text-[#0F172A] focus:border-[#22C55E]' : 'bg-[#070D1B] border-[#1E293B] text-white focus:border-[#38BDF8]'
                }`}
              />
            </div>
          </div>

          {/* Game Arena Selection */}
          <div className="space-y-1">
            <label className={`text-[10px] font-game uppercase tracking-wider block ${isLush ? 'text-[#0F172A]' : 'text-[#94A3B8]'}`}>
              Tournament Game
            </label>
            <div className="grid grid-cols-3 gap-1.5">
              {[
                { id: 'ludo', name: 'Ludo 3D', icon: '🎲' },
                { id: 'chess', name: 'Chess 3D', icon: '♟️' },
                { id: 'checkers', name: 'Checkers', icon: '🟤' },
              ].map((g) => (
                <button
                  type="button"
                  key={g.id}
                  onClick={() => {
                    playSound('button');
                    setGameTitle(g.id as any);
                  }}
                  className={`py-2 px-2 rounded-xl border text-center font-bold text-[11px] transition-all active:scale-95 flex items-center justify-center gap-1 ${
                    gameTitle === g.id
                      ? isLush
                        ? 'bg-[#DCFCE7] border-[#22C55E] text-[#15803D]'
                        : 'bg-[#00E5FF]/20 border-[#00E5FF] text-[#00E5FF] shadow-[0_0_12px_rgba(0,229,255,0.3)]'
                      : isLush
                      ? 'bg-white border-[#BBF7D0] text-gray-600'
                      : 'bg-[#070D1B] border-[#1E293B] text-gray-400'
                  }`}
                >
                  <span>{g.icon}</span>
                  <span>{g.name}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Whitelist (WL) Spots Count */}
          <div className="space-y-1">
            <label className={`text-[10px] font-game uppercase tracking-wider block ${isLush ? 'text-[#0F172A]' : 'text-[#94A3B8]'}`}>
              Guaranteed Whitelist (WL) Spots
            </label>
            <div className="grid grid-cols-4 gap-1.5">
              {['10', '20', '35', '50'].map((num) => (
                <button
                  type="button"
                  key={num}
                  onClick={() => {
                    playSound('button');
                    setWlSpots(num);
                  }}
                  className={`py-1.5 rounded-xl border font-bold text-xs transition-all active:scale-95 ${
                    wlSpots === num
                      ? isLush
                        ? 'bg-[#DCFCE7] border-[#22C55E] text-[#15803D]'
                        : 'bg-yellow-400/20 border-yellow-400 text-yellow-300 shadow-[0_0_10px_rgba(250,204,21,0.3)]'
                      : isLush
                      ? 'bg-white border-[#BBF7D0] text-gray-600'
                      : 'bg-[#070D1B] border-[#1E293B] text-gray-400'
                  }`}
                >
                  🎟️ {num} WL
                </button>
              ))}
            </div>
          </div>

          {/* Announcement Copy Preview Box */}
          <div className="space-y-1 pt-1">
            <div className="flex items-center justify-between">
              <span className={`text-[10px] font-bold uppercase tracking-wider ${isLush ? 'text-[#166534]' : 'text-[#38BDF8]'}`}>
                Generated Post Copy
              </span>
              <button
                type="button"
                onClick={handleCopy}
                className="text-[10px] text-cyan-400 hover:underline flex items-center gap-1 font-bold"
              >
                {copied ? <Check className="w-3 h-3 text-green-400" /> : <Copy className="w-3 h-3" />}
                <span>{copied ? 'Copied!' : 'Copy'}</span>
              </button>
            </div>

            <textarea
              readOnly
              rows={4}
              value={announcementText}
              className={`w-full p-2.5 rounded-xl border text-[10px] font-mono leading-relaxed outline-none resize-none ${
                isLush ? 'bg-[#F0FDF4] border-[#BBF7D0] text-[#0F172A]' : 'bg-[#070D1B] border-[#1E293B] text-[#94A3B8]'
              }`}
            />
          </div>

        </div>

        {/* Action Buttons */}
        <div className="space-y-2 pt-2 relative z-10">
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={handleShareX}
              className="py-3 px-3 rounded-2xl text-xs font-game uppercase tracking-wider flex items-center justify-center gap-1.5 bg-black hover:bg-neutral-900 text-white border border-white/20 shadow-md active:scale-95 transition-all"
            >
              <Share2 className="w-3.5 h-3.5 text-[#38BDF8]" />
              <span>Share to X</span>
            </button>

            <button
              type="button"
              onClick={handleCopy}
              className={`py-3 px-3 rounded-2xl text-xs font-game uppercase tracking-wider flex items-center justify-center gap-1.5 border shadow-md active:scale-95 transition-all ${
                isLush 
                  ? 'bg-white border-[#BBF7D0] text-[#15803D] hover:bg-[#F0FDF4]' 
                  : 'bg-[#1E293B] border-white/20 text-white hover:bg-[#25334D]'
              }`}
            >
              {copied ? <Check className="w-3.5 h-3.5 text-[#22C55E]" /> : <Copy className="w-3.5 h-3.5 text-[#FACC15]" />}
              <span>{copied ? 'Copied!' : 'Copy Text'}</span>
            </button>
          </div>

          <button
            type="button"
            onClick={handleCreateTournament}
            className={`w-full py-3.5 rounded-2xl text-xs font-game uppercase tracking-wider flex items-center justify-center gap-2 shadow-lg active:scale-95 transition-all ${
              isLush 
                ? 'bg-gradient-to-r from-[#22C55E] to-[#16A34A] text-white shadow-[0_4px_15px_rgba(22,163,74,0.35)]' 
                : 'bg-gradient-to-r from-[#00E5FF] via-[#0284C7] to-[#2563EB] text-white shadow-[0_0_20px_rgba(0,229,255,0.4)] border border-cyan-300/40'
            }`}
          >
            <Trophy className="w-4 h-4 text-yellow-300" />
            <span>Launch Collab Cup Now</span>
          </button>
        </div>

      </div>
    </div>
  );
}
