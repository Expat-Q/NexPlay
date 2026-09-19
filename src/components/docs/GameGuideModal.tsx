import React, { useState } from 'react';
import { useRouter } from 'next/router';
import { 
  BookOpen, 
  Gamepad2, 
  ShieldCheck, 
  Trophy, 
  Sparkles, 
  Coins, 
  Zap, 
  Mic, 
  Layers, 
  ChevronRight,
  ExternalLink
} from 'lucide-react';
import { useTheme } from '@/providers/ThemeProvider';
import { playSound } from '@/utils/sound';

interface GameGuideModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export default function GameGuideModal({ isOpen, onClose }: GameGuideModalProps) {
  const router = useRouter();
  const { isLush } = useTheme();
  const [activeSection, setActiveSection] = useState<'overview' | 'games' | 'nft' | 'tokenomics' | 'fairplay'>('overview');

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-in fade-in duration-200 select-none">
      <div className={`w-full max-w-lg max-h-[90vh] rounded-3xl border flex flex-col shadow-2xl overflow-hidden ${
        isLush 
          ? 'bg-gradient-to-b from-[#FFFFFF] to-[#F0FDF4] border-2 border-[#BBF7D0] text-[#0F172A]' 
          : 'bg-[#0A0E1A] border-[#1E293B] text-white shadow-[0_0_50px_rgba(0,229,255,0.15)]'
      }`}>
        
        {/* Header */}
        <div className={`p-4 border-b flex items-center justify-between ${
          isLush ? 'bg-[#DCFCE7]/70 border-[#BBF7D0]' : 'bg-[#0F172A]/80 border-[#1E293B]'
        }`}>
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-[#22C55E] to-[#00E5FF] p-0.5 shadow-md">
              <div className="w-full h-full rounded-[14px] bg-[#052E16] flex items-center justify-center">
                <BookOpen className="w-5 h-5 text-[#22C55E]" />
              </div>
            </div>
            <div>
              <h2 className={`text-base font-game uppercase tracking-wide ${
                isLush ? 'text-[#14532D]' : 'text-white'
              }`}>
                NexPlay Whitepaper & Guide
              </h2>
              <p className={`text-[10px] font-mono ${
                isLush ? 'text-[#166534]' : 'text-[#38BDF8]'
              }`}>
                Onchain Gaming Protocol • Base L2 (8453)
              </p>
            </div>
          </div>

          <button
            onClick={() => {
              playSound('button');
              onClose();
            }}
            className="w-8 h-8 flex items-center justify-center transition-transform hover:scale-110 active:scale-95"
          >
            <img 
              src={isLush ? "/assets/cartoon_ui/green/close.png" : "/assets/cartoon_ui/red/close.png"} 
              alt="Close" 
              className="w-6 h-6 object-contain filter drop-shadow" 
            />
          </button>
        </div>

        {/* Section Navigation Tabs */}
        <div className={`p-2 border-b flex items-center gap-1 overflow-x-auto no-scrollbar ${
          isLush ? 'bg-[#F0FDF4] border-[#BBF7D0]' : 'bg-[#080C14] border-[#1E293B]'
        }`}>
          {[
            { id: 'overview', label: 'Overview', icon: Zap },
            { id: 'games', label: 'Arcade Arena', icon: Gamepad2 },
            { id: 'nft', label: 'NFT Realms', icon: Sparkles },
            { id: 'tokenomics', label: 'Economy', icon: Coins },
            { id: 'fairplay', label: 'Fair Play', icon: ShieldCheck },
          ].map((tab) => {
            const Icon = tab.icon;
            const isActive = activeSection === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => {
                  playSound('button');
                  setActiveSection(tab.id as any);
                }}
                className={`px-3 py-1.5 rounded-xl text-xs font-game tracking-wider flex items-center gap-1.5 whitespace-nowrap transition-all ${
                  isActive
                    ? isLush
                      ? 'bg-gradient-to-r from-[#22C55E] to-[#15803D] text-white shadow-md'
                      : 'bg-gradient-to-r from-[#2563EB] to-[#38BDF8] text-white shadow-md'
                    : isLush
                    ? 'text-[#166534] hover:bg-[#DCFCE7]'
                    : 'text-[#94A3B8] hover:bg-[#1E293B] hover:text-white'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Modal Body Content */}
        <div className="flex-1 p-4 sm:p-5 overflow-y-auto space-y-4 text-xs leading-relaxed">
          
          {/* SECTION 1: OVERVIEW & PROBLEM SOLVED */}
          {activeSection === 'overview' && (
            <div className="space-y-3.5 animate-in fade-in duration-150">
              <div className={`p-3.5 rounded-2xl border ${
                isLush ? 'bg-[#DCFCE7]/40 border-[#86EFAC]' : 'bg-[#0E1626] border-[#1E293B]'
              }`}>
                <h3 className={`font-game text-sm uppercase tracking-wide flex items-center gap-2 ${
                  isLush ? 'text-[#15803D]' : 'text-[#38BDF8]'
                }`}>
                  <Zap className="w-4 h-4" /> The Problem NexPlay Solves
                </h3>
                <p className={`mt-1.5 ${isLush ? 'text-[#334155]' : 'text-[#94A3B8]'}`}>
                  Web3 gaming is traditionally hindered by high transaction fees, slow onchain confirmations per move, and clunky wallet sign-ins. <strong>NexPlay</strong> eliminates these barriers by running sub-second state validation through real-time WebRTC/Socket channels while settling competitive outcomes, ELO ratings, and USDC wagers transparently on <strong>Base L2</strong>.
                </p>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div className={`p-3 rounded-2xl border ${
                  isLush ? 'bg-white border-[#BBF7D0]' : 'bg-[#0E1424] border-[#1E293B]'
                }`}>
                  <span className="text-xl">⚡</span>
                  <h4 className="font-game text-xs mt-1">Zero-Gas Gameplay</h4>
                  <p className={`text-[11px] mt-0.5 ${isLush ? 'text-[#64748B]' : 'text-[#94A3B8]'}`}>
                    Move freely during matches without paying gas on every turn.
                  </p>
                </div>

                <div className={`p-3 rounded-2xl border ${
                  isLush ? 'bg-white border-[#BBF7D0]' : 'bg-[#0E1424] border-[#1E293B]'
                }`}>
                  <span className="text-xl">🛡️</span>
                  <h4 className="font-game text-xs mt-1">Verifiable ELO</h4>
                  <p className={`text-[11px] mt-0.5 ${isLush ? 'text-[#64748B]' : 'text-[#94A3B8]'}`}>
                    Anti-cheat engine with cryptographic SIWE authentication.
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* SECTION 2: ARCADE ARENA & GAMES */}
          {activeSection === 'games' && (
            <div className="space-y-3.5 animate-in fade-in duration-150">
              <p className={isLush ? 'text-[#475569]' : 'text-[#94A3B8]'}>
                NexPlay hosts competitive, tournament-grade implementations of timeless board games:
              </p>

              <div className="space-y-2.5">
                <div className={`p-3.5 rounded-2xl border flex items-start gap-3 ${
                  isLush ? 'bg-white border-[#BBF7D0]' : 'bg-[#0E1626] border-[#1E293B]'
                }`}>
                  <img src="/images/chess_3d.jpg" alt="Chess" className="w-12 h-12 rounded-xl object-cover border" />
                  <div>
                    <h4 className="font-game text-xs">Chess Master 3D</h4>
                    <p className={`text-[11px] mt-0.5 ${isLush ? 'text-[#475569]' : 'text-[#94A3B8]'}`}>
                      FIDE compliant rules, threefold repetition detection, 50-move rule, checkmate engine, and adaptive AI bot difficulty.
                    </p>
                  </div>
                </div>

                <div className={`p-3.5 rounded-2xl border flex items-start gap-3 ${
                  isLush ? 'bg-white border-[#BBF7D0]' : 'bg-[#0E1626] border-[#1E293B]'
                }`}>
                  <img src="/images/checkers_3d.jpg" alt="Checkers" className="w-12 h-12 rounded-xl object-cover border" />
                  <div>
                    <h4 className="font-game text-xs">Checkers Royale</h4>
                    <p className={`text-[11px] mt-0.5 ${isLush ? 'text-[#475569]' : 'text-[#94A3B8]'}`}>
                      American/English standard rules with multi-jump sequences, king promotions, and 40-move draw settling.
                    </p>
                  </div>
                </div>

                <div className={`p-3.5 rounded-2xl border flex items-start gap-3 ${
                  isLush ? 'bg-white border-[#BBF7D0]' : 'bg-[#0E1626] border-[#1E293B]'
                }`}>
                  <img src="/images/ludo_3d.jpg" alt="Ludo" className="w-12 h-12 rounded-xl object-cover border" />
                  <div>
                    <h4 className="font-game text-xs">Ludo 3D Legends</h4>
                    <p className={`text-[11px] mt-0.5 ${isLush ? 'text-[#475569]' : 'text-[#94A3B8]'}`}>
                      1v1 fast duels and 4-player FFA races across all 4 customizable quadrant skins with rolling dice physics.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* SECTION 3: NFT REALM ENGINE */}
          {activeSection === 'nft' && (
            <div className="space-y-3.5 animate-in fade-in duration-150">
              <div className={`p-3.5 rounded-2xl border ${
                isLush ? 'bg-[#DCFCE7]/40 border-[#86EFAC]' : 'bg-[#0E1626] border-[#1E293B]'
              }`}>
                <h3 className={`font-game text-sm uppercase tracking-wide flex items-center gap-2 ${
                  isLush ? 'text-[#15803D]' : 'text-[#38BDF8]'
                }`}>
                  <Sparkles className="w-4 h-4" /> OpenSea & NFT Realm Integration
                </h3>
                <p className={`mt-1.5 ${isLush ? 'text-[#334155]' : 'text-[#94A3B8]'}`}>
                  NexPlay lets any Web3 community or project creator import their OpenSea smart contract into the platform. Once registered, collection holders can equip their NFTs as in-game 3D avatars and custom board skins.
                </p>
              </div>

              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <div className="w-5 h-5 rounded-full bg-[#22C55E] text-white font-bold flex items-center justify-center text-[10px]">1</div>
                  <span className="font-semibold">Import Collection via Contract Address</span>
                </div>
                <div className="flex items-center gap-2">
                  <div className="w-5 h-5 rounded-full bg-[#22C55E] text-white font-bold flex items-center justify-center text-[10px]">2</div>
                  <span className="font-semibold">Automated Metadata Sync from OpenSea / Base</span>
                </div>
                <div className="flex items-center gap-2">
                  <div className="w-5 h-5 rounded-full bg-[#22C55E] text-white font-bold flex items-center justify-center text-[10px]">3</div>
                  <span className="font-semibold">Host Branded Community Tournaments</span>
                </div>
              </div>
            </div>
          )}

          {/* SECTION 4: ECONOMY & TOKENOMICS */}
          {activeSection === 'tokenomics' && (
            <div className="space-y-3.5 animate-in fade-in duration-150">
              <div className={`p-3.5 rounded-2xl border ${
                isLush ? 'bg-[#DCFCE7]/40 border-[#86EFAC]' : 'bg-[#0E1626] border-[#1E293B]'
              }`}>
                <h3 className={`font-game text-sm uppercase tracking-wide flex items-center gap-2 ${
                  isLush ? 'text-[#15803D]' : 'text-[#38BDF8]'
                }`}>
                  <Coins className="w-4 h-4" /> Base L2 Game Economy
                </h3>
                <p className={`mt-1.5 ${isLush ? 'text-[#334155]' : 'text-[#94A3B8]'}`}>
                  NexPlay operates on Base Mainnet (Chain ID 8453) utilizing USDC for battle wagers and smart contract tournament prize pools.
                </p>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div className={`p-3 rounded-2xl border ${
                  isLush ? 'bg-white border-[#BBF7D0]' : 'bg-[#0E1424] border-[#1E293B]'
                }`}>
                  <h4 className="font-game text-xs text-[#22C55E]">⭐ $NEX Progression</h4>
                  <p className={`text-[11px] mt-0.5 ${isLush ? 'text-[#64748B]' : 'text-[#94A3B8]'}`}>
                    Earn $NEX for every match played, check-in streak, and win to level up from Level 1 to 100.
                  </p>
                </div>

                <div className={`p-3 rounded-2xl border ${
                  isLush ? 'bg-white border-[#BBF7D0]' : 'bg-[#0E1424] border-[#1E293B]'
                }`}>
                  <h4 className="font-game text-xs text-[#38BDF8]">🏆 Prize Escrow</h4>
                  <p className={`text-[11px] mt-0.5 ${isLush ? 'text-[#64748B]' : 'text-[#94A3B8]'}`}>
                    Tournament prize pools are locked in escrow and distributed onchain automatically to winners.
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* SECTION 5: FAIR PLAY & TECH SPECS */}
          {activeSection === 'fairplay' && (
            <div className="space-y-3.5 animate-in fade-in duration-150">
              <div className={`p-3.5 rounded-2xl border ${
                isLush ? 'bg-[#DCFCE7]/40 border-[#86EFAC]' : 'bg-[#0E1626] border-[#1E293B]'
              }`}>
                <h3 className={`font-game text-sm uppercase tracking-wide flex items-center gap-2 ${
                  isLush ? 'text-[#15803D]' : 'text-[#38BDF8]'
                }`}>
                  <ShieldCheck className="w-4 h-4" /> Anti-Cheat & Network Reliability
                </h3>
                <p className={`mt-1.5 ${isLush ? 'text-[#334155]' : 'text-[#94A3B8]'}`}>
                  NexPlay implements strict protocols to guarantee competitive integrity during live tournaments and 1v1 wagers:
                </p>
              </div>

              <div className="space-y-2">
                <div className={`p-2.5 rounded-xl border flex items-center justify-between ${
                  isLush ? 'bg-white border-[#BBF7D0]' : 'bg-[#0E1424] border-[#1E293B]'
                }`}>
                  <span className="font-semibold">45-Second Disconnect Grace Period</span>
                  <span className="font-mono text-[#22C55E] text-[10px]">Active</span>
                </div>

                <div className={`p-2.5 rounded-xl border flex items-center justify-between ${
                  isLush ? 'bg-white border-[#BBF7D0]' : 'bg-[#0E1424] border-[#1E293B]'
                }`}>
                  <span className="font-semibold">WebRTC Hardware Echo Cancellation</span>
                  <span className="font-mono text-[#22C55E] text-[10px]">Active</span>
                </div>

                <div className={`p-2.5 rounded-xl border flex items-center justify-between ${
                  isLush ? 'bg-white border-[#BBF7D0]' : 'bg-[#0E1424] border-[#1E293B]'
                }`}>
                  <span className="font-semibold">Case-Insensitive Unique Usernames</span>
                  <span className="font-mono text-[#22C55E] text-[10px]">Enforced</span>
                </div>
              </div>
            </div>
          )}

        </div>

        {/* Footer */}
        <div className={`p-3.5 border-t flex items-center justify-between gap-2 ${
          isLush ? 'bg-[#DCFCE7]/50 border-[#BBF7D0]' : 'bg-[#0F172A]/80 border-[#1E293B]'
        }`}>
          <button
            onClick={() => {
              playSound('button');
              onClose();
              router.push('/docs');
            }}
            className={`px-3 py-1.5 rounded-xl border text-[11px] font-game flex items-center gap-1.5 transition-all active:scale-95 ${
              isLush 
                ? 'bg-emerald-100/80 border-emerald-400/60 text-emerald-800 hover:bg-emerald-200/80' 
                : 'bg-slate-800 border-slate-700 text-cyan-300 hover:bg-slate-700'
            }`}
          >
            <Layers className="w-3.5 h-3.5 text-emerald-500" />
            <span>Roadmap & Protocol Docs</span>
          </button>

          <button
            onClick={() => {
              playSound('button');
              onClose();
            }}
            className="px-4 py-2 game-pill-btn game-pill-green text-xs shadow-md"
          >
            Start Playing
          </button>
        </div>

      </div>
    </div>
  );
}
