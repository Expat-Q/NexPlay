import React, { useState, useEffect } from 'react';
import Head from 'next/head';
import { useRouter } from 'next/router';
import { 
  ArrowLeft, 
  Check, 
  Sparkles, 
  ShieldCheck, 
  Crown, 
  Layers, 
  Globe,
  SlidersHorizontal,
  Flame,
  ChevronRight,
  Zap,
  Award,
  RefreshCw
} from 'lucide-react';
import { BottomNav } from '@/components/ui/Navigation';
import Button from '@/components/ui/Button';
import { useAccount } from 'wagmi';
import { useUser } from '@privy-io/react-auth';
import { api } from '@/lib/api';
import { resolveEffectiveWalletAddress } from '@/utils/user';
import { useTheme } from '@/providers/ThemeProvider';
import toast from 'react-hot-toast';
import { playSound } from '@/utils/sound';
import { useMultiChainNFTs } from '@/hooks/useMultiChainNFTs';
import MultiChainDiscoveryModal from '@/components/nft/MultiChainDiscoveryModal';
import { SUPPORTED_CHAINS_INDEX } from '@/lib/nftDiscovery';

export default function CustomizationStudioPage() {
  const router = useRouter();
  const { isLush } = useTheme();
  const { address: wagmiAddress } = useAccount();
  const { user: privyUser } = useUser();
  const [activeCategory, setActiveCategory] = useState<'avatar' | 'frame' | 'board' | 'pieces'>('avatar');
  const [liveUser, setLiveUser] = useState<any>(null);
  const [isDiscoveryModalOpen, setIsDiscoveryModalOpen] = useState(false);

  // Use Multi-Chain Discovery Engine Hook
  const {
    nfts: walletNfts,
    isLoading: isScanningNFTs,
    selectedChain,
    setSelectedChain,
    refresh: refreshNFTs,
    effectiveAddress,
    stats,
  } = useMultiChainNFTs({ autoFetch: true, liveUser });

  // Equipped states
  const [selectedAvatarId, setSelectedAvatarId] = useState<string>('');
  const [selectedFrame, setSelectedFrame] = useState<string>('neon-blue');
  const [selectedBoard, setSelectedBoard] = useState<string>('obsidian-gold');
  const [selectedPieces, setSelectedPieces] = useState<string>('cyber-metal');

  useEffect(() => {
    if (typeof window !== 'undefined') {
      try {
        const saved = localStorage.getItem('equipped_loadout');
        if (saved) {
          const parsed = JSON.parse(saved);
          if (parsed.avatarId) setSelectedAvatarId(parsed.avatarId);
          if (parsed.frame) setSelectedFrame(parsed.frame);
          if (parsed.board) setSelectedBoard(parsed.board);
          if (parsed.pieces) setSelectedPieces(parsed.pieces);
        }
      } catch (e) {}
    }
    if (effectiveAddress) {
      api.auth.verifyWallet(effectiveAddress)
        .then((data: any) => {
          if (data.user) setLiveUser(data.user);
        })
        .catch(console.warn);
    }
  }, [effectiveAddress]);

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

  const activeAvatar = walletNfts.find((a) => a.id === selectedAvatarId) || walletNfts[0] || {
    id: 'default',
    name: 'Based Fella #404',
    image: '/images/nfts/based_fella.png',
    collection: 'Based Fellas',
    chain: 'Base',
    auraTier: 'gold',
  };

  const currentFrame = frameOptions.find((f) => f.id === selectedFrame) || frameOptions[0];

  const handleDeploy = async () => {
    playSound('button');
    const equipped = activeAvatar;

    if (typeof window !== 'undefined') {
      localStorage.setItem('equipped_nft_avatar', equipped.image);
      localStorage.setItem('bsf_user_avatar', equipped.image);
      localStorage.setItem('bsf_selected_champion', JSON.stringify(equipped));
      localStorage.setItem('equipped_loadout', JSON.stringify({
        avatarId: equipped.id,
        avatar: equipped.image,
        frame: selectedFrame,
        board: selectedBoard,
        pieces: selectedPieces,
      }));
      window.dispatchEvent(new CustomEvent('bsf_avatar_updated', { detail: equipped.image }));
      window.dispatchEvent(new CustomEvent('bsf_theme_updated', { detail: selectedBoard }));
      window.dispatchEvent(new CustomEvent('bsf_piece_style_updated', { detail: selectedPieces }));
    }

    if (effectiveAddress) {
      await api.users.update(effectiveAddress.toLowerCase(), {
        avatarUrl: equipped.image,
        profile: {
          avatar: equipped.image,
          equippedNft: equipped,
        }
      }).catch(console.warn);
    }

    if (liveUser?.id) {
      try {
        await api.users.update(liveUser.id, {
          avatarUrl: equipped.image,
          profile: {
            avatar: equipped.image,
            equippedNft: equipped,
          }
        });
      } catch (err) {
        console.warn('Profile update warning:', err);
      }
    }

    toast.success('Custom loadout deployed to your live matches!', { icon: '🚀' });
    router.push('/level');
  };

  return (
    <div className={`min-h-screen pb-24 font-sans selection:bg-[#2F69FF]/30 ${
      isLush ? 'text-[#0F172A]' : 'bg-[#080C14] text-white'
    }`}>
      <Head>
        <title>NexPlay | Customization Studio</title>
      </Head>

      {/* Top Bar */}
      <header className={`sticky top-0 z-40 px-4 py-3 select-none backdrop-blur-xl transition-colors ${
        isLush ? 'bg-[#74B816]/90 border-b border-[#86EFAC]' : 'bg-[#080E1C]/90 border-b border-[#1E293B]'
      }`}>
        <div className="max-w-md mx-auto flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button
              onClick={() => router.push('/profile')}
              className="w-10 h-10 rounded-2xl flex items-center justify-center transition-all active:scale-90"
            >
              <img src={isLush ? "/assets/cartoon_ui/green/backward.png" : "/assets/cartoon_ui/blue/backward.png"} alt="Back" className="w-full h-full object-contain filter drop-shadow" />
            </button>
            <h1 className={`text-lg font-game uppercase tracking-wide ${isLush ? 'text-[#0F172A]' : 'text-white'}`}>
              CUSTOMIZE LOADOUT
            </h1>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => {
                playSound('button');
                setIsDiscoveryModalOpen(true);
              }}
              className="px-3 py-1.5 rounded-xl bg-[#0052FF]/20 text-[#38BDF8] border border-[#38BDF8]/40 text-xs font-game uppercase flex items-center gap-1.5 hover:bg-[#0052FF]/30 transition-all shadow-sm"
            >
              <Globe className="w-3.5 h-3.5" />
              <span>Multi-Chain</span>
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-md mx-auto px-4 pt-4 space-y-4">
        
        {/* Live Visual Preview Box */}
        <div className="p-6 rounded-3xl bg-gradient-to-b from-[#0E1626] to-[#080E1C] border-t-2 border-t-[#38BDF8]/40 border-x border-b border-[#1E293B] text-center space-y-4 shadow-[0_8px_24px_rgba(0,0,0,0.6)] relative overflow-hidden">
          
          <div className="relative w-28 h-28 mx-auto">
            {/* Equipped Custom Avatar + Frame */}
            <div className={`w-full h-full rounded-2xl overflow-hidden bg-[#080C14] border-2 ${currentFrame.borderClass} transition-all duration-300`}>
              <img
                src={activeAvatar.image}
                alt={activeAvatar.name}
                className="w-full h-full object-cover"
                onError={(e) => {
                  (e.target as HTMLImageElement).src = '/images/nfts/based_fella.png';
                }}
              />
            </div>
            <div className="absolute -bottom-2 left-1/2 -translate-x-1/2 px-3 py-0.5 rounded-full bg-gradient-to-r from-[#2563EB] to-[#00E5FF] text-white text-[9px] font-game uppercase shadow-md whitespace-nowrap">
              {activeAvatar.chain || 'Base'} • {activeAvatar.auraTier?.toUpperCase() || 'GOLD'}
            </div>
          </div>

          <div className="space-y-1">
            <h3 className="text-sm font-game text-white uppercase">{activeAvatar.name}</h3>
            <p className="text-[11px] text-[#94A3B8]">
              Board: <strong className="text-white">{boardOptions.find(b => b.id === selectedBoard)?.name}</strong> • Pieces: <strong className="text-white">{piecesOptions.find(p => p.id === selectedPieces)?.name}</strong>
            </p>
          </div>

        </div>

        {/* Category Tabs */}
        <div className="flex items-center p-1.5 rounded-2xl bg-[#080E1C] border border-[#1E293B] gap-1.5 shadow-inner">
          {[
            { id: 'avatar', label: 'AVATAR' },
            { id: 'frame', label: 'FRAME' },
            { id: 'board', label: 'BOARD' },
            { id: 'pieces', label: 'PIECES' },
          ].map((tab) => {
            const isActive = activeCategory === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => {
                  playSound('button');
                  setActiveCategory(tab.id as any);
                }}
                className={`flex-1 py-2.5 rounded-xl text-xs font-game transition-all text-center uppercase tracking-wider touch-target ${
                  isActive
                    ? 'bg-gradient-to-b from-[#2563EB] to-[#1D4ED8] text-white border-t border-t-[#93C5FD] shadow-[0_2px_8px_rgba(37,99,235,0.6)]'
                    : 'text-[#94A3B8] hover:text-white hover:bg-[#0E1626]'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Multi-Chain Sub-Filters when on Avatar tab */}
        {activeCategory === 'avatar' && (
          <div className="flex items-center justify-between gap-2 overflow-x-auto pb-1 scrollbar-none text-[11px]">
            <div className="flex items-center gap-1.5">
              <button
                onClick={() => setSelectedChain('all')}
                className={`px-2.5 py-1 rounded-xl font-bold whitespace-nowrap border ${
                  selectedChain === 'all'
                    ? 'bg-[#2563EB] text-white border-[#60A5FA]'
                    : 'bg-[#080C14] border-[#1E293B] text-[#94A3B8]'
                }`}
              >
                All Chains
              </button>
              {SUPPORTED_CHAINS_INDEX.slice(0, 5).map((c) => (
                <button
                  key={c.slug}
                  onClick={() => setSelectedChain(c.slug)}
                  className={`px-2 py-1 rounded-xl font-bold whitespace-nowrap flex items-center gap-1 border ${
                    selectedChain.toLowerCase() === c.slug.toLowerCase()
                      ? 'bg-[#2563EB] text-white border-[#60A5FA]'
                      : 'bg-[#080C14] border-[#1E293B] text-[#94A3B8]'
                  }`}
                >
                  <img src={c.logo} alt={c.name} className="w-3 h-3 rounded-full object-contain" />
                  <span>{c.name}</span>
                </button>
              ))}
            </div>

            <button
              onClick={() => refreshNFTs()}
              className="p-1.5 rounded-xl bg-[#080C14] border border-[#1E293B] text-[#38BDF8]"
              title="Rescan"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isScanningNFTs ? 'animate-spin text-[#22C55E]' : ''}`} />
            </button>
          </div>
        )}

        {/* Category Selection Grid */}
        <div className="space-y-3">
          {activeCategory === 'avatar' && (
            <div className="grid grid-cols-2 gap-2.5 animate-in fade-in duration-150">
              {walletNfts.map((av) => {
                const isSelected = selectedAvatarId === av.id || (!selectedAvatarId && activeAvatar.id === av.id);
                return (
                  <div
                    key={av.id}
                    onClick={() => {
                      playSound('button');
                      setSelectedAvatarId(av.id);
                    }}
                    className={`p-3 rounded-2xl border-2 space-y-2 cursor-pointer transition-all ${
                      isSelected ? 'bg-[#0E1626] border-[#38BDF8] shadow-[0_0_15px_rgba(56,189,248,0.3)]' : 'bg-[#080E1C] border-[#1E293B] opacity-80'
                    }`}
                  >
                    <div className="aspect-square w-full rounded-xl overflow-hidden bg-[#080C14] border border-[#1E293B] relative shadow-inner">
                      <img src={av.image} alt={av.name} className="w-full h-full object-cover" />
                      <div className="absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded-full bg-black/70 text-[8px] font-bold text-white border border-white/20">
                        {av.chain}
                      </div>
                      {isSelected && (
                        <div className="absolute top-1.5 right-1.5 w-5 h-5 rounded-full bg-[#38BDF8] text-[#080C14] flex items-center justify-center font-bold text-xs">
                          ✓
                        </div>
                      )}
                    </div>
                    <div className="space-y-0.5">
                      <h4 className="text-xs font-game text-white truncate">{av.name}</h4>
                      <span className="text-[10px] font-game text-[#FACC15] block">{av.collection}</span>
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
                    onClick={() => {
                      playSound('button');
                      setSelectedFrame(fr.id);
                    }}
                    className={`p-3.5 rounded-2xl border-2 space-y-2 cursor-pointer transition-all ${
                      isSelected ? 'bg-[#0E1626] border-[#38BDF8] shadow-[0_0_15px_rgba(56,189,248,0.3)]' : 'bg-[#080E1C] border-[#1E293B] opacity-80'
                    }`}
                  >
                    <div className={`w-12 h-12 mx-auto rounded-xl bg-[#080C14] border-2 ${fr.borderClass}`} />
                    <h4 className="text-xs font-game text-white text-center">{fr.name}</h4>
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
                    onClick={() => {
                      playSound('button');
                      setSelectedBoard(bd.id);
                    }}
                    className={`p-3.5 rounded-2xl border-2 flex items-center justify-between cursor-pointer transition-all ${
                      isSelected ? 'bg-[#0E1626] border-[#38BDF8] shadow-[0_0_15px_rgba(56,189,248,0.3)]' : 'bg-[#080E1C] border-[#1E293B] opacity-80'
                    }`}
                  >
                    <div className="space-y-0.5">
                      <h4 className="text-xs font-game text-white">{bd.name}</h4>
                      <p className="text-[10px] text-[#94A3B8]">{bd.desc}</p>
                    </div>
                    <div className={`w-6 h-6 rounded-full flex items-center justify-center ${
                      isSelected ? 'bg-[#38BDF8] text-[#080C14] font-bold' : 'border border-[#1E293B]'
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
                    onClick={() => {
                      playSound('button');
                      setSelectedPieces(pc.id);
                    }}
                    className={`p-3.5 rounded-2xl border-2 flex items-center justify-between cursor-pointer transition-all ${
                      isSelected ? 'bg-[#0E1626] border-[#38BDF8] shadow-[0_0_15px_rgba(56,189,248,0.3)]' : 'bg-[#080E1C] border-[#1E293B] opacity-80'
                    }`}
                  >
                    <div className="space-y-0.5">
                      <h4 className="text-xs font-game text-white">{pc.name}</h4>
                      <p className="text-[10px] text-[#94A3B8]">{pc.desc}</p>
                    </div>
                    <div className={`w-6 h-6 rounded-full flex items-center justify-center ${
                      isSelected ? 'bg-[#38BDF8] text-[#080C14] font-bold' : 'border border-[#1E293B]'
                    }`}>
                      {isSelected && <Check className="w-3.5 h-3.5" />}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Action Buttons: Deploy & Advance */}
        <div className="pt-2 space-y-2">
          <Button
            variant="game-green"
            size="lg"
            fullWidth
            onClick={handleDeploy}
            icon={<Check className="w-5 h-5" />}
          >
            DEPLOY LOADOUT TO ARENA
          </Button>

          <Button
            variant="secondary"
            size="md"
            fullWidth
            onClick={() => router.push('/achievements')}
            icon={<Award className="w-4 h-4 text-[#FACC15]" />}
          >
            MILESTONE ACHIEVEMENTS
          </Button>
        </div>

      </main>

      {/* Multi-Chain Discovery Modal */}
      <MultiChainDiscoveryModal
        isOpen={isDiscoveryModalOpen}
        onClose={() => setIsDiscoveryModalOpen(false)}
        onSelectNFT={(nft) => {
          setSelectedAvatarId(nft.id);
        }}
        liveUser={liveUser}
      />

    </div>
  );
}
