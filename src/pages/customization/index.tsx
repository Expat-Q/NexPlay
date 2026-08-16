import React, { useState } from 'react';
import Head from 'next/head';
import { useRouter } from 'next/router';
import Link from 'next/link';
import { 
  ArrowLeft, 
  Check, 
  Sparkles, 
  ShieldCheck, 
  Crown, 
  Layers, 
  Square,
  SlidersHorizontal,
  Flame,
  ChevronRight,
  Zap,
  Award
} from 'lucide-react';
import { BottomNav } from '@/components/ui/Navigation';
import Button from '@/components/ui/Button';
import toast from 'react-hot-toast';

export default function CustomizationStudioPage() {
  const router = useRouter();
  const [activeCategory, setActiveCategory] = useState<'avatar' | 'frame' | 'board' | 'pieces'>('avatar');

  // Equipped states
  const [selectedAvatar, setSelectedAvatar] = useState<string>('blegend-284');
  const [selectedFrame, setSelectedFrame] = useState<string>('neon-blue');
  const [selectedBoard, setSelectedBoard] = useState<string>('obsidian-gold');
  const [selectedPieces, setSelectedPieces] = useState<string>('cyber-metal');

  const avatarOptions = [
    { id: 'blegend-284', name: 'Base Legend #284', image: '/images/chess_3d.jpg', rarity: 'Legendary' },
    { id: 'cpunk-501', name: 'Cyber Punk #501', image: '/images/arcade_3d.jpg', rarity: 'Rare' },
    { id: 'awar-77', name: 'Ape Warrior #77', image: '/images/ludo_3d.jpg', rarity: 'Mythic' },
    { id: 'check-1042', name: 'Base Tactician #1042', image: '/images/checkers_3d.jpg', rarity: 'Epic' },
  ];

  const frameOptions = [
    { id: 'neon-blue', name: 'Neon Blue Glow', borderClass: 'border-[#2F69FF] ring-2 ring-[#40A2FF]/60 shadow-[0_0_20px_rgba(47,105,255,0.4)]' },
    { id: 'gold-crown', name: 'Gold Championship', borderClass: 'border-[#FACC15] ring-2 ring-[#FACC15]/60 shadow-[0_0_20px_rgba(250,204,21,0.5)]' },
    { id: 'cyber-purple', name: 'Cyberpunk Purple', borderClass: 'border-[#8A43FF] ring-2 ring-[#8A43FF]/60 shadow-[0_0_20px_rgba(138,67,255,0.4)]' },
    { id: 'flame-red', name: 'Inferno Flame', borderClass: 'border-[#EF4444] ring-2 ring-[#EF4444]/60 shadow-[0_0_20px_rgba(239,68,68,0.4)]' },
  ];

  const boardOptions = [
    { id: 'obsidian-gold', name: 'Obsidian & Gold', desc: 'Dark sleek stone with gold veins' },
    { id: 'cyber-neon', name: 'Cyber Grid Neon', desc: 'Futuristic glowing square borders' },
    { id: 'classic-wood', name: 'Grandmaster Wood', desc: 'Traditional polished mahogany' },
  ];

  const piecesOptions = [
    { id: 'cyber-metal', name: 'Cyber Metal 3D', desc: 'Polished chrome tactical pieces' },
    { id: 'crystal-glass', name: 'Crystal Glass', desc: 'Translucent light-refracting pieces' },
    { id: 'gold-standard', name: '24K Solid Gold', desc: 'Heavy luxury championship set' },
  ];

  const handleDeploy = () => {
    toast.success('Custom loadout deployed to your live matches!', { icon: '🚀' });
    router.push('/level');
  };

  const currentAvatar = avatarOptions.find((a) => a.id === selectedAvatar) || avatarOptions[0];
  const currentFrame = frameOptions.find((f) => f.id === selectedFrame) || frameOptions[0];

  return (
    <div className="min-h-screen bg-[#080C14] text-white pb-24 font-sans selection:bg-[#2F69FF]/30">
      <Head>
        <title>Base Sport Fantasy | 22 Customization Studio</title>
      </Head>

      {/* Frame 22: Top Bar */}
      <header className="sticky top-0 z-40 bg-[#080C14]/90 backdrop-blur-md border-b border-[#1E293B] px-4 py-3 select-none">
        <div className="max-w-md mx-auto flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button
              onClick={() => router.push('/nft/my-nfts')}
              className="p-2 rounded-xl bg-[#0E1424] border border-[#1E293B] text-[#A0AEC0] hover:text-white transition-colors"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <h1 className="text-base font-bold text-white tracking-wide uppercase">
              CUSTOMIZE
            </h1>
          </div>

          <span className="text-xs font-bold text-[#FACC15] bg-[#131C31] px-2.5 py-1 rounded-lg border border-[#1E293B]">
            Studio
          </span>
        </div>
      </header>

      <main className="max-w-md mx-auto px-4 pt-4 space-y-4">
        
        {/* Flow Progress Strip */}
        <div className="flex items-center justify-between p-2.5 rounded-xl bg-[#0E1424] border border-[#1E293B] text-xs">
          <div className="flex items-center gap-1.5 text-[#A0AEC0]">
            <Link href="/nft/my-nfts" className="hover:text-white">20. NFTs</Link>
            <span>➔</span>
            <span className="text-[#2F69FF] font-bold">22. Studio</span>
          </div>

          <Link href="/level" className="text-[11px] font-bold text-[#40A2FF] flex items-center gap-0.5 hover:underline">
            <span>Next: 24. Level Center</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        {/* Frame 22: Live Visual Preview Box */}
        <div className="p-6 rounded-3xl bg-gradient-to-b from-[#131C31] to-[#0E1424] border border-[#1E293B] text-center space-y-4 shadow-xl relative overflow-hidden">
          
          <div className="relative w-28 h-28 mx-auto">
            {/* Equipped Custom Avatar + Frame */}
            <div className={`w-full h-full rounded-2xl overflow-hidden bg-[#080C14] border-2 ${currentFrame.borderClass} transition-all duration-300`}>
              <img
                src={currentAvatar.image}
                alt={currentAvatar.name}
                className="w-full h-full object-cover"
              />
            </div>
            <div className="absolute -bottom-2 left-1/2 -translate-x-1/2 px-2.5 py-0.5 rounded-full bg-[#2F69FF] text-white text-[9px] font-bold shadow-md whitespace-nowrap">
              LIVE PREVIEW
            </div>
          </div>

          <div className="space-y-1">
            <h3 className="text-sm font-bold text-white">{currentAvatar.name}</h3>
            <p className="text-[11px] text-[#A0AEC0]">
              Board: <strong className="text-white">{boardOptions.find(b => b.id === selectedBoard)?.name}</strong> • Pieces: <strong className="text-white">{piecesOptions.find(p => p.id === selectedPieces)?.name}</strong>
            </p>
          </div>

        </div>

        {/* Frame 22: Category Tabs */}
        <div className="flex items-center p-1 rounded-xl bg-[#0E1424] border border-[#1E293B] gap-1">
          {[
            { id: 'avatar', label: 'Avatar' },
            { id: 'frame', label: 'Frame' },
            { id: 'board', label: 'Board' },
            { id: 'pieces', label: 'Pieces' },
          ].map((tab) => {
            const isActive = activeCategory === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveCategory(tab.id as any)}
                className={`flex-1 py-2 rounded-lg text-xs font-semibold transition-all text-center ${
                  isActive
                    ? 'bg-[#2F69FF] text-white shadow-sm'
                    : 'text-[#A0AEC0] hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Category Selection Grid */}
        <div className="space-y-3">
          {activeCategory === 'avatar' && (
            <div className="grid grid-cols-2 gap-2.5 animate-in fade-in duration-150">
              {avatarOptions.map((av) => {
                const isSelected = selectedAvatar === av.id;
                return (
                  <div
                    key={av.id}
                    onClick={() => setSelectedAvatar(av.id)}
                    className={`p-3 rounded-2xl border space-y-2 cursor-pointer transition-all ${
                      isSelected ? 'bg-[#131C31] border-[#2F69FF]' : 'bg-[#0E1424] border-[#1E293B]'
                    }`}
                  >
                    <div className="aspect-square w-full rounded-xl overflow-hidden bg-[#080C14] border border-[#1E293B] relative">
                      <img src={av.image} alt={av.name} className="w-full h-full object-cover" />
                      {isSelected && (
                        <div className="absolute top-1.5 right-1.5 w-5 h-5 rounded-full bg-[#2F69FF] text-white flex items-center justify-center text-xs">
                          ✓
                        </div>
                      )}
                    </div>
                    <div className="space-y-0.5">
                      <h4 className="text-xs font-bold text-white truncate">{av.name}</h4>
                      <span className="text-[10px] text-[#FACC15] block">{av.rarity}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {activeCategory === 'frame' && (
            <div className="grid grid-cols-2 gap-2.5 animate-in fade-in duration-150">
              {frameOptions.map((fr) => {
                const isSelected = selectedFrame === fr.id;
                return (
                  <div
                    key={fr.id}
                    onClick={() => setSelectedFrame(fr.id)}
                    className={`p-3.5 rounded-2xl border space-y-2 cursor-pointer transition-all ${
                      isSelected ? 'bg-[#131C31] border-[#2F69FF]' : 'bg-[#0E1424] border-[#1E293B]'
                    }`}
                  >
                    <div className={`w-12 h-12 mx-auto rounded-xl bg-[#080C14] border-2 ${fr.borderClass}`} />
                    <h4 className="text-xs font-bold text-white text-center">{fr.name}</h4>
                  </div>
                );
              })}
            </div>
          )}

          {activeCategory === 'board' && (
            <div className="space-y-2.5 animate-in fade-in duration-150">
              {boardOptions.map((bd) => {
                const isSelected = selectedBoard === bd.id;
                return (
                  <div
                    key={bd.id}
                    onClick={() => setSelectedBoard(bd.id)}
                    className={`p-3.5 rounded-2xl border flex items-center justify-between cursor-pointer transition-all ${
                      isSelected ? 'bg-[#131C31] border-[#2F69FF]' : 'bg-[#0E1424] border-[#1E293B]'
                    }`}
                  >
                    <div className="space-y-0.5">
                      <h4 className="text-xs font-bold text-white">{bd.name}</h4>
                      <p className="text-[10px] text-[#A0AEC0]">{bd.desc}</p>
                    </div>
                    <div className={`w-6 h-6 rounded-full flex items-center justify-center ${
                      isSelected ? 'bg-[#2F69FF] text-white' : 'border border-[#1E293B]'
                    }`}>
                      {isSelected && <Check className="w-3.5 h-3.5" />}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {activeCategory === 'pieces' && (
            <div className="space-y-2.5 animate-in fade-in duration-150">
              {piecesOptions.map((pc) => {
                const isSelected = selectedPieces === pc.id;
                return (
                  <div
                    key={pc.id}
                    onClick={() => setSelectedPieces(pc.id)}
                    className={`p-3.5 rounded-2xl border flex items-center justify-between cursor-pointer transition-all ${
                      isSelected ? 'bg-[#131C31] border-[#2F69FF]' : 'bg-[#0E1424] border-[#1E293B]'
                    }`}
                  >
                    <div className="space-y-0.5">
                      <h4 className="text-xs font-bold text-white">{pc.name}</h4>
                      <p className="text-[10px] text-[#A0AEC0]">{pc.desc}</p>
                    </div>
                    <div className={`w-6 h-6 rounded-full flex items-center justify-center ${
                      isSelected ? 'bg-[#2F69FF] text-white' : 'border border-[#1E293B]'
                    }`}>
                      {isSelected && <Check className="w-3.5 h-3.5" />}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Action Buttons: Deploy & Advance to Level Center */}
        <div className="pt-2 space-y-2">
          <Button
            variant="primary"
            size="lg"
            fullWidth
            onClick={handleDeploy}
            icon={<Check className="w-4 h-4" />}
          >
            Deploy & Check Level Perks (Frame 24)
          </Button>

          <Button
            variant="secondary"
            size="md"
            fullWidth
            onClick={() => router.push('/achievements')}
            icon={<Award className="w-4 h-4 text-[#FACC15]" />}
          >
            View Milestone Achievements (Frame 25)
          </Button>
        </div>

      </main>

      {/* Frame 22: Bottom Navigation Bar */}
      <BottomNav />

    </div>
  );
}
