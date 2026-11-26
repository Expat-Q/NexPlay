import React, { useState, useEffect } from 'react';
import { 
  X, Check, Sparkles, SlidersHorizontal, Volume2, Mic, Crown, 
  Image as ImageIcon, RefreshCw, Palette, Gamepad2, Play, 
  Radio, Shield, Flame, ExternalLink, Eye, CheckCircle2, ChevronRight, Layers, LayoutGrid
} from 'lucide-react';
import { useAccount } from 'wagmi';
import { useUser } from '@privy-io/react-auth';
import { 
  resolveBoardSkin, setBoardSkin, resolveBoardSkinOpacity, setBoardSkinOpacity, 
  resolveBoardTheme, setBoardTheme, resolvePieceStyle, setPieceStyle, 
  resolveBgmVolume, setBgmVolume, resolveSfxVolume, setSfxVolume,
  resolveEffectiveWalletAddress, OPENSEA_CHARACTERS
} from '@/utils/user';
import { CURATED_STARTER_ITEMS, WalletNFTItem, resolveNftImageUrl, NFT_PLACEHOLDER_IMAGE, evaluateNftTrust } from '@/lib/nftDiscovery';
import { playSound, setMasterSfxVolume, getMasterSfxVolume } from '@/utils/sound';
import { useTheme } from '@/providers/ThemeProvider';
import toast from 'react-hot-toast';

interface InGameCustomizationDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  gameKey: 'chess' | 'checkers' | 'ludo';
  currentTheme?: string;
  onSelectTheme?: (theme: string) => void;
  onSelectSkin?: (skinUrl: string) => void;
  onOpenDirectMint?: () => void;
  isTournamentLocked?: boolean;
  lockedSkinTitle?: string;
}

const THEMES = [
  { 
    id: 'default', 
    name: 'Obsidian Cyber', 
    desc: 'Tournament midnight obsidian & electric blue grid',
    darkTile: '#1E293B',
    lightTile: '#0F172A',
    previewBg: 'from-[#0B101B] to-[#131C31]',
    borderAccent: '#2F69FF',
    tag: 'DEFAULT',
  },
  { 
    id: 'wood', 
    name: 'Grandmaster Walnut', 
    desc: 'Warm polished walnut & honey maple grain',
    darkTile: '#8B5A2B',
    lightTile: '#DEB887',
    previewBg: 'from-[#3E2723] to-[#5D4037]',
    borderAccent: '#D7CCC8',
    tag: 'CLASSIC',
  },
  { 
    id: 'marble', 
    name: 'Royal Emerald Marble', 
    desc: 'Deep imperial emerald & mint championship cloth',
    darkTile: '#065F46',
    lightTile: '#A7F3D0',
    previewBg: 'from-[#064E3B] to-[#047857]',
    borderAccent: '#34D399',
    tag: 'PREMIUM',
  },
  { 
    id: 'neon', 
    name: 'Arcade Neon Grid', 
    desc: 'High-contrast cyberpunk grid with glowing cyan borders',
    darkTile: '#0F1B38',
    lightTile: '#1E293B',
    previewBg: 'from-[#020617] to-[#0F172A]',
    borderAccent: '#00E5FF',
    tag: 'CYBER',
  },
  { 
    id: 'tournament', 
    name: 'FIDE Championship Green', 
    desc: 'Official tournament matte olive green & ivory squares',
    darkTile: '#769656',
    lightTile: '#EEEED2',
    previewBg: 'from-[#2E3F1F] to-[#455A2E]',
    borderAccent: '#84CC16',
    tag: 'FIDE',
  },
];

const CHAIN_BADGES: Record<string, { label: string; color: string; bg: string }> = {
  Base: { label: 'Base', color: '#0052FF', bg: 'bg-[#0052FF]/20 text-[#60A5FA] border-[#0052FF]/50' },
  Ethereum: { label: 'Ethereum', color: '#627EEA', bg: 'bg-[#627EEA]/20 text-[#A5B4FC] border-[#627EEA]/50' },
  Polygon: { label: 'Polygon', color: '#8247E5', bg: 'bg-[#8247E5]/20 text-[#C084FC] border-[#8247E5]/50' },
  Arbitrum: { label: 'Arbitrum', color: '#28A0F0', bg: 'bg-[#28A0F0]/20 text-[#7DD3FC] border-[#28A0F0]/50' },
  Optimism: { label: 'Optimism', color: '#FF0420', bg: 'bg-[#FF0420]/20 text-[#FCA5A5] border-[#FF0420]/50' },
  Zora: { label: 'Zora', color: '#5B8CFF', bg: 'bg-[#5B8CFF]/20 text-[#93C5FD] border-[#5B8CFF]/50' },
  'BNB Chain': { label: 'BNB', color: '#F3BA2F', bg: 'bg-[#F3BA2F]/20 text-[#FDE047] border-[#F3BA2F]/50' },
  Avalanche: { label: 'AVAX', color: '#E84142', bg: 'bg-[#E84142]/20 text-[#FCA5A5] border-[#E84142]/50' },
  Blast: { label: 'Blast', color: '#FCFC03', bg: 'bg-[#FCFC03]/20 text-[#FEF08A] border-[#FCFC03]/50' },
  Linea: { label: 'Linea', color: '#121212', bg: 'bg-white/10 text-white border-white/30' },
  Scroll: { label: 'Scroll', color: '#FFE7B9', bg: 'bg-[#FFE7B9]/20 text-[#FEF3C7] border-[#FFE7B9]/50' },
  Mode: { label: 'Mode', color: '#DFFE00', bg: 'bg-[#DFFE00]/20 text-[#FEF08A] border-[#DFFE00]/50' },
  Gnosis: { label: 'Gnosis', color: '#133629', bg: 'bg-[#10B981]/20 text-[#6EE7B7] border-[#10B981]/50' },
  Celo: { label: 'Celo', color: '#35D07F', bg: 'bg-[#35D07F]/20 text-[#86EFAC] border-[#35D07F]/50' },
  Taiko: { label: 'Taiko', color: '#E81899', bg: 'bg-[#E81899]/20 text-[#F472B6] border-[#E81899]/50' },
};

export default function InGameCustomizationDrawer({
  isOpen,
  onClose,
  gameKey,
  currentTheme = 'default',
  onSelectTheme,
  onSelectSkin,
  onOpenDirectMint,
  isTournamentLocked = false,
  lockedSkinTitle,
}: InGameCustomizationDrawerProps) {
  const { isLush } = useTheme();
  const { address } = useAccount();
  const { user: privyUser } = useUser();
  const [activeTab, setActiveTab] = useState<'skins' | 'theme' | 'pieces' | 'quadrants' | 'sound' | 'voice'>('skins');
  
  // Customization States
  const [selectedTheme, setSelectedTheme] = useState(currentTheme);
  const [equippedSkin, setEquippedSkin] = useState<string>('');
  const [previewSkin, setPreviewSkin] = useState<string>('');
  const [skinOpacity, setSkinOpacity] = useState<number>(resolveBoardSkinOpacity());
  const [equippedAvatar, setEquippedAvatar] = useState<string>('');
  const [pieceStyle, setPieceStyleState] = useState(resolvePieceStyle());
  const [bgMusicVolume, setBgMusicVolume] = useState(resolveBgmVolume());
  const [sfxVolume, setSfxVolumeState] = useState(resolveSfxVolume());
  const [isVoiceChatEnabled, setIsVoiceChatEnabled] = useState(true);
  const [voiceVolume, setVoiceVolume] = useState(60);

  // Ludo 4-Quadrant Customizer States
  const [selectedQuadrant, setSelectedQuadrant] = useState<'green' | 'yellow' | 'red' | 'blue'>('blue');
  const [quadrantSkins, setQuadrantSkins] = useState<{
    green: string;
    yellow: string;
    red: string;
    blue: string;
  }>({
    green: OPENSEA_CHARACTERS[1]?.image || '/images/nfts/argonaut.svg',
    yellow: OPENSEA_CHARACTERS[3]?.image || '/images/nfts/mfer.png',
    red: OPENSEA_CHARACTERS[4]?.image || '/images/nfts/pudgy_penguin.png',
    blue: OPENSEA_CHARACTERS[0]?.image || '/images/nfts/starlight.png',
  });

  // Multi-Chain Wallet NFTs
  const [walletNFTs, setWalletNFTs] = useState<WalletNFTItem[]>([]);
  const [onchainCount, setOnchainCount] = useState<number>(0);
  const [isLoadingNFTs, setIsLoadingNFTs] = useState<boolean>(false);
  const [showPreview, setShowPreview] = useState<boolean>(true);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const storedTheme = resolveBoardTheme();
      setSelectedTheme(storedTheme || currentTheme);
      const currentSkin = resolveBoardSkin();
      setEquippedSkin(currentSkin);
      setPreviewSkin(currentSkin);
      setSkinOpacity(resolveBoardSkinOpacity());
      setPieceStyleState(resolvePieceStyle());
      setBgMusicVolume(resolveBgmVolume());
      setSfxVolumeState(resolveSfxVolume());
      setEquippedAvatar(localStorage.getItem('equipped_nft_avatar') || '');
      setIsVoiceChatEnabled(localStorage.getItem('bsf_voice_chat_enabled') !== 'false');
      setVoiceVolume(Number(localStorage.getItem('bsf_voice_volume')) || 60);

      const savedGreen = localStorage.getItem('bsf_ludo_quadrant_green');
      const savedYellow = localStorage.getItem('bsf_ludo_quadrant_yellow');
      const savedRed = localStorage.getItem('bsf_ludo_quadrant_red');
      const savedBlue = localStorage.getItem('bsf_ludo_quadrant_blue');
      setQuadrantSkins({
        green: savedGreen || OPENSEA_CHARACTERS[1]?.image || '/images/nfts/argonaut.svg',
        yellow: savedYellow || OPENSEA_CHARACTERS[3]?.image || '/images/nfts/mfer.png',
        red: savedRed || OPENSEA_CHARACTERS[4]?.image || '/images/nfts/pudgy_penguin.png',
        blue: savedBlue || OPENSEA_CHARACTERS[0]?.image || '/images/nfts/starlight.png',
      });
    }
  }, [isOpen, currentTheme]);

  // Prevent mobile background body scrolling when settings drawer is open
  useEffect(() => {
    if (isOpen && typeof document !== 'undefined') {
      const originalOverflow = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
      return () => {
        document.body.style.overflow = originalOverflow;
      };
    }
  }, [isOpen]);

  const effectiveAddress = React.useMemo(() => {
    return resolveEffectiveWalletAddress({ address, privyUser });
  }, [address, privyUser]);

  // Query connected wallet for NFTs on mount / when address changes
  useEffect(() => {
    if (!isOpen) return;
    if (!effectiveAddress || !effectiveAddress.startsWith('0x') || effectiveAddress.length !== 42) {
      setWalletNFTs([]);
      setOnchainCount(0);
      setIsLoadingNFTs(false);
      return;
    }

    setIsLoadingNFTs(true);
    fetch(`/api/nft/wallet-nfts?address=${effectiveAddress}`)
      .then(r => r.json())
      .then(d => {
        if (d && Array.isArray(d.nfts)) {
          setWalletNFTs(d.nfts);
          setOnchainCount(d.onchainCount || d.nfts.filter((n: any) => n.isOnchain && !n.isCurated).length || 0);
        }
      })
      .catch(err => {
        console.warn('Could not query multi-chain NFTs:', err);
        setWalletNFTs([]);
        setOnchainCount(0);
      })
      .finally(() => setIsLoadingNFTs(false));
  }, [isOpen, effectiveAddress]);

  if (!isOpen) return null;

  const currentThemeObj = THEMES.find(t => t.id === selectedTheme) || THEMES[0];
  const activeSkinForPreview = previewSkin || equippedSkin;

  const handleApplyAll = () => {
    playSound('button');
    const finalSkin = isTournamentLocked ? equippedSkin : (equippedSkin || previewSkin);
    onSelectTheme?.(selectedTheme);
    if (!isTournamentLocked) {
      onSelectSkin?.(finalSkin);
      setBoardSkin(finalSkin, skinOpacity);
    }
    setBoardTheme(selectedTheme);
    setPieceStyle(pieceStyle);
    setBgmVolume(bgMusicVolume);
    setSfxVolume(sfxVolume);
    setMasterSfxVolume(sfxVolume);
    
    if (typeof window !== 'undefined') {
      if (equippedAvatar) {
        localStorage.setItem('equipped_nft_avatar', equippedAvatar);
      }
      localStorage.setItem('bsf_board_skin_opacity', String(skinOpacity));
      localStorage.setItem('bsf_voice_chat_enabled', String(isVoiceChatEnabled));
      localStorage.setItem('bsf_voice_volume', String(voiceVolume));
    }
    toast.success('Custom loadout & settings deployed to live board!', { icon: '🎮' });
    onClose();
  };

  const handleSetBoardSkin = (nft: WalletNFTItem) => {
    playSound('button');
    if (isTournamentLocked) {
      toast.error(`Board skin is locked to ${lockedSkinTitle || 'Tournament Host Collection'} for official tournament matches.`, { icon: '🔒' });
      return;
    }
    setEquippedSkin(nft.image);
    setPreviewSkin(nft.image);
    setBoardSkin(nft.image, skinOpacity);
    onSelectSkin?.(nft.image);
    toast.success(`Equipped ${nft.name} as Board Skin!`, { icon: '🎴' });
  };

  const handleSetAvatarSkin = (nft: WalletNFTItem) => {
    playSound('button');
    const assessment = evaluateNftTrust(nft);
    if (!assessment.isAvatarEligible && !nft.isCurated) {
      toast.error('This NFT item is not eligible for use as a player avatar.', { icon: '⚠️' });
      return;
    }
    setEquippedAvatar(nft.image);
    if (typeof window !== 'undefined') {
      localStorage.setItem('equipped_nft_avatar', nft.image);
    }
    toast.success(`Equipped ${nft.name} as Player Avatar!`, { icon: '👑' });
  };

  const handleClearSkin = () => {
    playSound('button');
    setEquippedSkin('');
    setPreviewSkin('');
    setBoardSkin('', skinOpacity);
    onSelectSkin?.('');
    toast('Removed custom board skin', { icon: '🧼' });
  };

  const handleSelectQuadrantSkin = (quadrant: 'green' | 'yellow' | 'red' | 'blue', skinUrl: string) => {
    playSound('button');
    setQuadrantSkins((prev) => ({ ...prev, [quadrant]: skinUrl }));
    if (typeof window !== 'undefined') {
      localStorage.setItem(`bsf_ludo_quadrant_${quadrant}`, skinUrl);
      window.dispatchEvent(new CustomEvent('bsf_quadrant_skins_updated', {
        detail: { [quadrant]: skinUrl }
      }));
    }
    toast.success(`Equipped on ${quadrant.toUpperCase()} Quadrant!`, { icon: '🎯' });
  };

  const onchainNFTs = walletNFTs.filter(n => {
    if (n.isCurated) return false;
    const trust = evaluateNftTrust(n);
    return trust.displayStatus === 'visible';
  });
  const vaultNFTs = CURATED_STARTER_ITEMS;

  const navTabs = [
    { id: 'skins', label: 'NFT Skins', icon: ImageIcon },
    ...(gameKey === 'ludo' ? [{ id: 'quadrants', label: 'Quadrants', icon: LayoutGrid }] : []),
    { id: 'theme', label: 'Theme', icon: Palette },
    { id: 'pieces', label: 'Pieces', icon: Layers },
    { id: 'sound', label: 'Audio', icon: Volume2 },
    { id: 'voice', label: 'Voice', icon: Mic },
  ];

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/80 animate-in fade-in duration-150 select-none">
      <div className={`w-full max-w-md md:max-w-lg h-full flex flex-col justify-between p-3.5 select-none shadow-[0_0_50px_rgba(0,0,0,0.9)] transform-gpu ${
        isLush 
          ? 'bg-gradient-to-b from-[#FFFFFF] via-[#F0FDF4] to-[#DCFCE7] border-l-4 border-[#22C55E] text-[#0F172A]' 
          : 'bg-[#070B13] border-l-2 border-[#1E293B] text-white'
      }`}>
        
        {/* ========================================================================= */}
        {/* 1. FIXED TOP HEADER                                                       */}
        {/* ========================================================================= */}
        <div className={`flex-shrink-0 space-y-2 border-b pb-2.5 ${isLush ? 'border-[#BBF7D0]' : 'border-[#1E293B]'}`}>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-[#4ADE80] to-[#15803D] p-0.5 flex items-center justify-center shadow-md">
                <div className="w-full h-full bg-white/20 rounded-[10px] flex items-center justify-center">
                  <Gamepad2 className="w-4 h-4 text-white" />
                </div>
              </div>
              <div>
                <h2 className={`text-sm font-game uppercase tracking-wider ${isLush ? 'text-[#0F172A]' : 'text-white'}`}>
                  Arcade Loadout & Settings
                </h2>
                <div className="flex items-center gap-2 text-[10px]">
                  <span className={`font-mono truncate max-w-[150px] ${isLush ? 'text-[#475569]' : 'text-[#A0AEC0]'}`}>
                    {address ? `${address.slice(0, 6)}...${address.slice(-4)}` : 'GUEST'}
                  </span>
                </div>
              </div>
            </div>

            <button
              onClick={() => {
                playSound('button');
                onClose();
              }}
              className={`p-1.5 rounded-xl border transition-colors ${
                isLush ? 'bg-white hover:bg-[#F0FDF4] border-[#BBF7D0] text-[#0F172A]' : 'bg-[#0E1424] border-[#1E293B] text-[#A0AEC0] hover:text-white'
              }`}
            >
              <X className="w-4 h-4" />
            </button>
          </div>


          {/* Navigation Category Tabs */}
          <div className={`grid gap-1.5 p-1.5 rounded-2xl border ${
            gameKey === 'ludo' ? 'grid-cols-6' : 'grid-cols-5'
          } ${
            isLush ? 'bg-white border-[#BBF7D0]' : 'bg-[#0B101D] border-[#1E293B]'
          }`}>
            {navTabs.map((tab) => {
              const isActive = activeTab === tab.id;
              const IconComp = tab.icon;
              return (
                <button
                  key={tab.id}
                  onClick={() => {
                    playSound('button');
                    setActiveTab(tab.id as any);
                  }}
                  className={`py-2 px-1 rounded-xl text-center transition-all flex flex-col items-center gap-1 ${
                    isActive
                      ? isLush 
                        ? 'bg-gradient-to-b from-[#4ADE80] to-[#15803D] text-white shadow-md font-bold' 
                        : 'bg-gradient-to-b from-[#2F69FF] to-[#1D4ED8] text-white shadow-[0_0_10px_rgba(47,105,255,0.5)] border border-[#60A5FA]/40 font-black'
                      : isLush 
                        ? 'text-[#475569] hover:text-[#0F172A] hover:bg-[#F0FDF4]' 
                        : 'text-[#94A3B8] hover:text-white hover:bg-[#131C31]/50 font-semibold'
                  }`}
                >
                  <IconComp className="w-4 h-4" />
                  <span className="text-[9px] truncate w-full font-game">{tab.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* ========================================================================= */}
        {/* 2. SCROLLABLE MIDDLE CONTENT BODY                                         */}
        {/* ========================================================================= */}
        <div className="flex-1 overflow-y-auto min-h-0 space-y-3 pr-1 my-2 overscroll-contain touch-pan-y">

          {/* Compact Live Board Simulator Preview (Shared for Skins & Theme) */}
          {(activeTab === 'skins' || activeTab === 'theme') && (
            <div className={`p-2.5 rounded-2xl border space-y-1.5 shadow-inner ${
              isLush ? 'bg-white border-2 border-[#BBF7D0]' : 'bg-[#0B101D] border-[#1E293B]'
            }`}>
              <div className="flex flex-wrap items-center justify-between gap-1.5 pb-1 border-b border-black/5 dark:border-white/5">
                <button
                  type="button"
                  onClick={() => setShowPreview(!showPreview)}
                  className={`font-game flex items-center gap-1.5 text-[10px] uppercase tracking-wider transition-colors cursor-pointer ${
                    isLush ? 'text-[#0F172A] hover:text-[#15803D]' : 'text-white hover:text-[#00E5FF]'
                  }`}
                >
                  <Eye className={`w-3.5 h-3.5 ${isLush ? 'text-[#15803D]' : 'text-[#00E5FF]'}`} /> 
                  <span>Live Board Preview</span>
                  <span className={`text-[8px] font-bold px-1.5 py-0.5 rounded-full ${
                    isLush ? 'bg-[#DCFCE7] text-[#166534]' : 'bg-[#1E293B] text-[#94A3B8]'
                  }`}>
                    {showPreview ? 'Hide ▲' : 'Show ▼'}
                  </span>
                </button>

                <div className="flex items-center gap-1.5 ml-auto">
                  <span className={`text-[9px] font-mono font-bold px-2 py-0.5 rounded-lg border flex items-center gap-1 ${
                    activeSkinForPreview 
                      ? isLush ? 'bg-[#FEF08A] text-[#854D0E] border-[#FACC15]' : 'bg-amber-400/15 border-amber-400/40 text-amber-300'
                      : isLush ? 'bg-[#F0FDF4] text-[#166534] border-[#BBF7D0]' : 'bg-[#0E1626] border-[#1E293B] text-[#94A3B8]'
                  }`}>
                    {activeSkinForPreview ? '✨ NFT Skin Active' : 'Default Palette'}
                  </span>
                  {equippedSkin && (
                    <button
                      type="button"
                      onClick={handleClearSkin}
                      className="px-2 py-0.5 rounded-lg bg-red-500/15 hover:bg-red-500/25 text-red-400 hover:text-red-300 text-[9px] font-bold border border-red-500/30 transition-colors"
                    >
                      Clear
                    </button>
                  )}
                </div>
              </div>

              {showPreview && (
                <div className={`flex flex-col items-center justify-center p-2 rounded-xl border relative animate-in fade-in duration-150 ${
                  isLush 
                    ? 'bg-gradient-to-br from-[#F0FDF4] to-[#DCFCE7] border-[#BBF7D0]' 
                    : 'bg-gradient-to-br from-[#0B101B] to-[#131C31] border-[#1E293B]'
                }`}>
                  {/* Coordinates Top */}
                  <div className={`w-40 flex justify-between text-[7px] font-black pb-0.5 ${isLush ? 'text-[#166534]' : 'text-[#94A3B8]'}`}>
                    {['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'].map(l => (
                      <span key={l} className="w-4 text-center">{l}</span>
                    ))}
                  </div>

                  <div className="flex items-center gap-0.5">
                    {/* Left Coordinates */}
                    <div className={`flex flex-col justify-between h-40 text-[7px] font-black pr-0.5 ${isLush ? 'text-[#166534]' : 'text-[#94A3B8]'}`}>
                      {['8', '7', '6', '5', '4', '3', '2', '1'].map(n => (
                        <span key={n}>{n}</span>
                      ))}
                    </div>

                    {/* 8x8 Mini Matrix */}
                    <div className="w-40 h-40 grid grid-cols-8 grid-rows-8 border border-black/20 rounded-lg overflow-hidden relative shadow-2xl bg-[#080C14]">
                      {activeSkinForPreview && (
                        <div 
                          className="absolute inset-0 bg-cover bg-center pointer-events-none scale-100 z-0 transition-opacity duration-300"
                          style={{ 
                            backgroundImage: `url(${activeSkinForPreview})`,
                            opacity: skinOpacity / 100
                          }}
                        />
                      )}

                      {Array(64).fill(null).map((_, i) => {
                        const r = Math.floor(i / 8);
                        const c = i % 8;
                        const isDark = (r + c) % 2 === 1;

                        let pieceChar = '';
                        let pieceColor = '';
                        if (r === 0) {
                          pieceChar = ['♜', '♞', '♝', '♛', '♚', '♝', '♞', '♜'][c];
                          pieceColor = 'text-black drop-shadow-[0_2px_4px_rgba(255,255,255,0.9)]';
                        } else if (r === 1) {
                          pieceChar = '♟';
                          pieceColor = 'text-black drop-shadow-[0_2px_4px_rgba(255,255,255,0.9)]';
                        } else if (r === 6) {
                          pieceChar = '♙';
                          pieceColor = 'text-white drop-shadow-[0_2px_4px_rgba(0,0,0,0.95)]';
                        } else if (r === 7) {
                          pieceChar = ['♖', '♘', '♗', '♕', '♔', '♗', '♘', '♖'][c];
                          pieceColor = 'text-white drop-shadow-[0_2px_4px_rgba(0,0,0,0.95)]';
                        }

                        return (
                          <div
                            key={i}
                            style={{
                              backgroundColor: activeSkinForPreview
                                ? (isDark ? 'rgba(0, 0, 0, 0.60)' : 'rgba(255, 255, 255, 0.24)')
                                : (isDark ? currentThemeObj.darkTile : currentThemeObj.lightTile),
                              boxShadow: activeSkinForPreview
                                ? (isDark ? 'inset 0 0 0 1px rgba(0,0,0,0.45)' : 'inset 0 0 0 1px rgba(255,255,255,0.35)')
                                : undefined,
                            }}
                            className="flex items-center justify-center text-[10px] font-black relative z-10 transition-colors"
                          >
                            {pieceChar && (
                              <span className={`${pieceColor} select-none leading-none`}>
                                {pieceChar}
                              </span>
                            )}
                          </div>
                        );
                      })}
                    </div>

                    {/* Right Coordinates */}
                    <div className={`flex flex-col justify-between h-40 text-[7px] font-black pl-0.5 ${isLush ? 'text-[#166534]' : 'text-[#94A3B8]'}`}>
                      {['8', '7', '6', '5', '4', '3', '2', '1'].map(n => (
                        <span key={n}>{n}</span>
                      ))}
                    </div>
                  </div>

                  {/* Coordinates Bottom */}
                  <div className={`w-40 flex justify-between text-[7px] font-black pt-0.5 ${isLush ? 'text-[#166534]' : 'text-[#94A3B8]'}`}>
                    {['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'].map(l => (
                      <span key={l} className="w-4 text-center">{l}</span>
                    ))}
                  </div>

                  {/* Interactive Skin Opacity Slider with Live Preview & Presets */}
                  {activeSkinForPreview && (
                    <div className={`w-full pt-2 mt-1 border-t space-y-1.5 animate-in fade-in duration-150 ${isLush ? 'border-[#BBF7D0]' : 'border-[#1E293B]'}`}>
                      <div className="flex items-center justify-between text-[10px]">
                        <span className={`font-bold flex items-center gap-1 ${isLush ? 'text-[#166534]' : 'text-[#94A3B8]'}`}>
                          <SlidersHorizontal className={`w-3 h-3 ${isLush ? 'text-[#15803D]' : 'text-[#00E5FF]'}`} /> Skin Opacity (Live):
                        </span>
                        <span className={`font-mono font-black px-1.5 py-0.2 rounded border ${
                          isLush ? 'bg-[#DCFCE7] text-[#15803D] border-[#86EFAC]' : 'bg-[#00E5FF]/10 text-[#00E5FF] border-[#00E5FF]/30'
                        }`}>
                          {skinOpacity}%
                        </span>
                      </div>
                      <input
                        type="range"
                        min="15"
                        max="100"
                        step="5"
                        value={skinOpacity}
                        onChange={(e) => {
                          const val = Number(e.target.value);
                          setSkinOpacity(val);
                          setBoardSkinOpacity(val);
                        }}
                        className={`w-full h-1.5 rounded-lg cursor-pointer ${isLush ? 'accent-[#15803D] bg-[#DCFCE7]' : 'accent-[#00E5FF] bg-[#070B13]'}`}
                      />
                      <div className="grid grid-cols-3 gap-1">
                        {[
                          { label: '35% Glass', val: 35 },
                          { label: '70% Balanced', val: 70 },
                          { label: '95% Vivid', val: 95 },
                        ].map((preset) => (
                          <button
                            key={preset.val}
                            type="button"
                            onClick={() => {
                              playSound('button');
                              setSkinOpacity(preset.val);
                              setBoardSkinOpacity(preset.val);
                            }}
                            className={`py-0.5 rounded text-[8px] font-black transition-all ${
                              skinOpacity === preset.val
                                ? isLush ? 'bg-[#22C55E] text-white shadow-md' : 'bg-[#00E5FF] text-black shadow-md'
                                : isLush ? 'bg-white text-[#475569] border border-[#BBF7D0]' : 'bg-[#131C31] text-[#94A3B8] hover:text-white border border-[#1E293B]'
                            }`}
                          >
                            {preset.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* TAB 1: ALL-CHAIN WALLET NFT SKINS (SCROLLABLE GRID) */}
          {activeTab === 'skins' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <span className={`text-xs font-game uppercase tracking-wider block ${isLush ? 'text-[#0F172A]' : 'text-white'}`}>
                    Multi-Chain NFT Inventory
                  </span>
                  <span className={`text-[10px] ${isLush ? 'text-[#166534]' : 'text-[#94A3B8]'}`}>
                    {onchainCount > 0 
                      ? `✨ ${onchainCount} Real On-Chain NFTs Loaded from Connected Wallet`
                      : 'Showing connected multi-chain NFTs & Starter Vault Skins'}
                  </span>
                </div>
                <button
                  onClick={() => {
                    playSound('button');
                    if (!effectiveAddress || !effectiveAddress.startsWith('0x') || effectiveAddress.length !== 42) {
                      toast.error('Connect your Web3 wallet to scan for personal on-chain NFTs');
                      return;
                    }
                    setIsLoadingNFTs(true);
                    fetch(`/api/nft/wallet-nfts?address=${effectiveAddress}&refresh=true`)
                      .then(r => r.json())
                      .then(d => {
                        if (d && Array.isArray(d.nfts)) {
                          setWalletNFTs(d.nfts);
                          setOnchainCount(d.onchainCount || d.nfts.filter((n: any) => n.isOnchain && !n.isCurated).length || 0);
                          toast.success('Refreshed NFT wallet balance!');
                        }
                      })
                      .catch(err => {
                        console.warn('Could not refresh multi-chain NFTs:', err);
                        toast.error('Could not refresh on-chain NFTs');
                      })
                      .finally(() => setIsLoadingNFTs(false));
                  }}
                  className={`p-1.5 rounded-xl border text-[10px] flex items-center gap-1 font-bold ${
                    isLush ? 'bg-white border-[#BBF7D0] text-[#166534] shadow-sm' : 'bg-[#0E1424] border-[#1E293B] text-[#A0AEC0] hover:text-white'
                  }`}
                >
                  <RefreshCw className={`w-3 h-3 ${isLoadingNFTs ? 'animate-spin text-[#22C55E]' : ''}`} />
                  Scan
                </button>
              </div>

              <div className="space-y-4">
                {/* 1. Verified On-Chain NFTs Section */}
                <div className="space-y-2">
                  <span className={`px-2 py-0.5 rounded-md text-[10px] font-game uppercase tracking-wider inline-flex items-center gap-1 border ${
                    isLush ? 'bg-[#DCFCE7] text-[#15803D] border-[#86EFAC]' : 'bg-[#22C55E]/20 text-[#22C55E] border-[#22C55E]/40'
                  }`}>
                    <Sparkles className="w-3 h-3" /> VERIFIED ON-CHAIN ({onchainNFTs.length})
                  </span>

                  {isLoadingNFTs ? (
                    <div className={`p-6 text-center space-y-2 rounded-2xl border ${
                      isLush ? 'bg-white border-2 border-[#BBF7D0]' : 'bg-[#0B101D] border-[#1E293B]'
                    }`}>
                      <RefreshCw className={`w-5 h-5 animate-spin mx-auto ${isLush ? 'text-[#15803D]' : 'text-[#00E5FF]'}`} />
                      <p className={`text-xs font-bold ${isLush ? 'text-[#0F172A]' : 'text-white'}`}>Scanning EVM Chains...</p>
                      <p className={`text-[10px] ${isLush ? 'text-[#475569]' : 'text-[#64748B]'}`}>Querying Base, Ethereum, Polygon, Arbitrum, Optimism, Zora</p>
                    </div>
                  ) : onchainNFTs.length > 0 ? (
                    <div className="grid grid-cols-2 gap-2">
                      {onchainNFTs.map((nft, idx) => {
                        const isEquippedBoard = equippedSkin === nft.image;
                        const isEquippedAvatar = equippedAvatar === nft.image;
                        const chainBadge = CHAIN_BADGES[nft.chain] || { label: nft.chain, bg: 'bg-white/10 text-white border-white/20' };

                        return (
                          <div
                            key={nft.id || `onchain-${idx}`}
                            onClick={() => {
                              setPreviewSkin(nft.image);
                              handleSetBoardSkin(nft);
                            }}
                            className={`p-2 rounded-2xl border-2 transition-all space-y-1.5 flex flex-col justify-between relative group cursor-pointer ${
                              isLush
                                ? isEquippedBoard
                                  ? 'border-[#FACC15] shadow-md bg-[#FEF08A]/30'
                                  : 'bg-white border-[#BBF7D0] hover:border-[#22C55E] shadow-sm'
                                : isEquippedBoard 
                                ? 'border-[#FACC15] shadow-[0_0_15px_rgba(250,204,21,0.35)] bg-[#131C31]' 
                                : 'border-[#1E293B] hover:border-[#2F69FF] hover:bg-[#0E1729] bg-[#0B101D]'
                            }`}
                          >
                            <div className="aspect-square w-full rounded-xl overflow-hidden bg-black/10 border border-black/10 relative">
                              <img
                                src={resolveNftImageUrl(nft.image)}
                                alt={nft.name}
                                onError={(e) => { (e.currentTarget as HTMLImageElement).src = NFT_PLACEHOLDER_IMAGE; }}
                                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                              />
                              <span className={`absolute top-1 left-1 px-1.5 py-0.5 rounded-full text-[8px] font-bold border backdrop-blur-md ${chainBadge.bg}`}>
                                {chainBadge.label}
                              </span>
                              {nft.tokenId && (
                                <span className="absolute top-1 right-1 px-1.5 py-0.5 rounded-full bg-black/80 text-[8px] font-mono text-white border border-white/20">
                                  #{nft.tokenId}
                                </span>
                              )}
                            </div>

                            <div className="space-y-0.5">
                              <h5 className={`text-[11px] font-game uppercase tracking-tight truncate ${isLush ? 'text-[#0F172A]' : 'text-white'}`}>{nft.name}</h5>
                              <p className={`text-[9px] truncate ${isLush ? 'text-[#475569]' : 'text-[#94A3B8]'}`}>{nft.collection}</p>
                            </div>

                            <div className={`grid grid-cols-2 gap-1 pt-1 border-t ${isLush ? 'border-[#BBF7D0]' : 'border-[#1E293B]'}`}>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleSetBoardSkin(nft);
                                }}
                                className={`py-1.5 rounded-xl text-[9px] font-game uppercase tracking-wider transition-all flex items-center justify-center gap-1 ${
                                  isEquippedBoard
                                    ? 'bg-[#FACC15] text-[#78350F] shadow-sm'
                                    : isLush
                                    ? 'bg-[#F0FDF4] text-[#166534] border border-[#BBF7D0] hover:bg-[#DCFCE7]'
                                    : 'bg-[#131C31] text-[#FACC15] hover:bg-[#FACC15] hover:text-black'
                                }`}
                              >
                                {isEquippedBoard ? '✓ Active' : 'Set Board'}
                              </button>

                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleSetAvatarSkin(nft);
                                }}
                                className={`py-1.5 rounded-xl text-[9px] font-game uppercase tracking-wider transition-all flex items-center justify-center gap-1 ${
                                  isEquippedAvatar
                                    ? 'bg-[#22C55E] text-white shadow-sm'
                                    : isLush
                                    ? 'bg-[#F0FDF4] text-[#15803D] border border-[#BBF7D0] hover:bg-[#DCFCE7]'
                                    : 'bg-[#131C31] text-[#22C55E] hover:bg-[#22C55E] hover:text-black'
                                }`}
                              >
                                {isEquippedAvatar ? '✓ Avatar' : 'Set Avatar'}
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <div className={`p-4 text-center rounded-2xl border space-y-1 ${
                      isLush ? 'bg-white/80 border-[#BBF7D0]' : 'bg-[#0B101D]/80 border-[#1E293B]'
                    }`}>
                      <ImageIcon className="w-5 h-5 text-[#64748B] mx-auto" />
                      <p className={`text-[11px] font-bold ${isLush ? 'text-[#0F172A]' : 'text-white'}`}>
                        {effectiveAddress ? '0 On-Chain NFTs Detected' : 'Wallet Disconnected'}
                      </p>
                      <p className={`text-[9px] ${isLush ? 'text-[#475569]' : 'text-[#94A3B8]'}`}>
                        {effectiveAddress ? 'Your owned NFTs on Base, Ethereum, etc. will appear here.' : 'Connect your Web3 wallet to customize with personal on-chain NFTs.'}
                      </p>
                    </div>
                  )}
                </div>

                {/* 2. Featured OpenSea Verified Skins (Always Available) */}
                <div className="space-y-2">
                  <span className={`px-2 py-0.5 rounded-md text-[10px] font-game uppercase tracking-wider inline-flex items-center gap-1 border ${
                    isLush ? 'bg-[#DCFCE7] text-[#15803D] border-[#86EFAC]' : 'bg-[#2F69FF]/20 text-[#60A5FA] border-[#2F69FF]/40'
                  }`}>
                    <Sparkles className="w-3 h-3 text-[#FACC15]" /> FEATURED OPENSEA NFT SKINS ({vaultNFTs.length})
                  </span>

                  <div className="grid grid-cols-2 gap-2">
                    {vaultNFTs.map((nft, idx) => {
                      const isEquippedBoard = equippedSkin === nft.image;
                      const isEquippedAvatar = equippedAvatar === nft.image;
                      const chainBadge = CHAIN_BADGES[nft.chain] || { label: nft.chain, bg: 'bg-white/10 text-white border-white/20' };

                      return (
                        <div
                          key={nft.id || `vault-${idx}`}
                          onClick={() => {
                            setPreviewSkin(nft.image);
                            handleSetBoardSkin(nft);
                          }}
                          className={`p-2 rounded-2xl border-2 transition-all space-y-1.5 flex flex-col justify-between relative group cursor-pointer ${
                            isLush
                              ? isEquippedBoard
                                ? 'border-[#FACC15] shadow-md bg-[#FEF08A]/30'
                                : 'bg-white border-[#BBF7D0] hover:border-[#22C55E] shadow-sm'
                              : isEquippedBoard 
                              ? 'border-[#FACC15] shadow-[0_0_15px_rgba(250,204,21,0.35)] bg-[#131C31]' 
                              : 'border-[#1E293B] hover:border-[#2F69FF] hover:bg-[#0E1729] bg-[#0B101D]'
                          }`}
                        >
                          <div className="aspect-square w-full rounded-xl overflow-hidden bg-black/10 border border-black/10 relative">
                            <img
                              src={resolveNftImageUrl(nft.image)}
                              alt={nft.name}
                              onError={(e) => { (e.currentTarget as HTMLImageElement).src = NFT_PLACEHOLDER_IMAGE; }}
                              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                            />
                            <span className={`absolute top-1 left-1 px-1.5 py-0.5 rounded-full text-[8px] font-bold border backdrop-blur-md ${chainBadge.bg}`}>
                              {chainBadge.label}
                            </span>
                          </div>

                          <div className="space-y-0.5">
                            <h5 className={`text-[11px] font-game uppercase tracking-tight truncate ${isLush ? 'text-[#0F172A]' : 'text-white'}`}>{nft.name}</h5>
                            <p className={`text-[9px] truncate ${isLush ? 'text-[#475569]' : 'text-[#94A3B8]'}`}>{nft.collection}</p>
                          </div>

                          <div className={`grid grid-cols-2 gap-1 pt-1 border-t ${isLush ? 'border-[#BBF7D0]' : 'border-[#1E293B]'}`}>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleSetBoardSkin(nft);
                              }}
                              className={`py-1.5 rounded-xl text-[9px] font-game uppercase tracking-wider transition-all flex items-center justify-center gap-1 ${
                                isEquippedBoard
                                  ? 'bg-[#FACC15] text-[#78350F] shadow-sm'
                                  : isLush
                                  ? 'bg-[#F0FDF4] text-[#166534] border border-[#BBF7D0] hover:bg-[#DCFCE7]'
                                  : 'bg-[#131C31] text-[#FACC15] hover:bg-[#FACC15] hover:text-black'
                              }`}
                            >
                              {isEquippedBoard ? '✓ Active' : 'Set Board'}
                            </button>

                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleSetAvatarSkin(nft);
                              }}
                              className={`py-1.5 rounded-xl text-[9px] font-game uppercase tracking-wider transition-all flex items-center justify-center gap-1 ${
                                isEquippedAvatar
                                  ? 'bg-[#22C55E] text-white shadow-sm'
                                  : isLush
                                  ? 'bg-[#F0FDF4] text-[#15803D] border border-[#BBF7D0] hover:bg-[#DCFCE7]'
                                  : 'bg-[#131C31] text-[#22C55E] hover:bg-[#22C55E] hover:text-black'
                              }`}
                            >
                              {isEquippedAvatar ? '✓ Avatar' : 'Set Avatar'}
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB: LUDO 4-QUADRANT BASES */}
          {activeTab === 'quadrants' && gameKey === 'ludo' && (
            <div className="space-y-3">
              <div className={`p-3 rounded-2xl border space-y-2.5 ${
                isLush ? 'bg-white border-2 border-[#BBF7D0] shadow-sm' : 'bg-[#0B101D] border-[#1E293B]'
              }`}>
                <div className="flex items-center justify-between border-b pb-2 dark:border-[#1E293B] border-[#BBF7D0]">
                  <div>
                    <span className={`text-xs font-game uppercase tracking-wider block ${isLush ? 'text-[#0F172A]' : 'text-white'}`}>
                      Ludo 4-Quadrant Base Customizer
                    </span>
                    <p className={`text-[10px] ${isLush ? 'text-[#475569]' : 'text-[#94A3B8]'}`}>
                      Choose a quadrant base, then equip any authentic OpenSea NFT character skin.
                    </p>
                  </div>
                </div>

                {/* 4 Quadrants Selection Grid */}
                <div className="grid grid-cols-2 gap-2">
                  {[
                    { id: 'green', name: 'Green Base', colorBg: 'bg-[#00A859]', border: 'border-[#00A859]', tag: 'Top-Left' },
                    { id: 'yellow', name: 'Yellow Base', colorBg: 'bg-[#FFDE00]', border: 'border-[#FFDE00]', tag: 'Top-Right' },
                    { id: 'red', name: 'Red Base', colorBg: 'bg-[#E60000]', border: 'border-[#E60000]', tag: 'Bottom-Left' },
                    { id: 'blue', name: 'Blue Base', colorBg: 'bg-[#0072CE]', border: 'border-[#0072CE]', tag: 'Bottom-Right' },
                  ].map((quad) => {
                    const isCurrentSelection = selectedQuadrant === quad.id;
                    const assignedSkin = quadrantSkins[quad.id as 'green' | 'yellow' | 'red' | 'blue'];
                    const charObj = OPENSEA_CHARACTERS.find(c => c.image === assignedSkin);
                    const skinName = charObj?.name || 'Custom Skin';

                    return (
                      <div
                        key={quad.id}
                        onClick={() => {
                          playSound('button');
                          setSelectedQuadrant(quad.id as any);
                        }}
                        className={`p-2 rounded-2xl border-2 transition-all cursor-pointer flex items-center gap-2.5 ${
                          isCurrentSelection
                            ? isLush
                              ? 'border-[#22C55E] bg-[#DCFCE7] shadow-md scale-[1.02]'
                              : 'border-[#00E5FF] bg-[#131C31] shadow-[0_0_15px_rgba(0,229,255,0.4)] scale-[1.02]'
                            : isLush
                            ? 'border-[#BBF7D0] bg-white hover:border-[#22C55E]'
                            : 'border-[#1E293B] bg-[#070B13] hover:border-slate-600'
                        }`}
                      >
                        <div className={`w-11 h-11 rounded-xl overflow-hidden relative border-2 ${quad.border} bg-black flex-shrink-0`}>
                          <img
                            src={assignedSkin}
                            alt={quad.name}
                            className="w-full h-full object-cover"
                          />
                          <div className={`absolute top-0.5 left-0.5 w-2 h-2 rounded-full ${quad.colorBg}`} />
                        </div>

                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between">
                            <span className={`text-[10px] font-game uppercase tracking-tight truncate ${isLush ? 'text-[#0F172A]' : 'text-white'}`}>
                              {quad.name}
                            </span>
                            {isCurrentSelection && (
                              <span className="text-[8px] font-black text-[#00E5FF]">EDITING</span>
                            )}
                          </div>
                          <span className={`text-[9px] font-mono truncate block ${isLush ? 'text-[#166534]' : 'text-[#38BDF8]'}`}>
                            {skinName}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Character Palette for Selected Quadrant */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className={`text-[10px] font-game uppercase tracking-wider inline-flex items-center gap-1 ${isLush ? 'text-[#0F172A]' : 'text-white'}`}>
                    <Sparkles className="w-3 h-3 text-[#FACC15]" />
                    Select Skin for <strong className="uppercase text-[#00E5FF]">{selectedQuadrant} Base</strong>
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-2">
                  {OPENSEA_CHARACTERS.map((char) => {
                    const isEquippedOnThisQuad = quadrantSkins[selectedQuadrant] === char.image;

                    return (
                      <div
                        key={char.id}
                        onClick={() => handleSelectQuadrantSkin(selectedQuadrant, char.image)}
                        className={`p-1.5 rounded-2xl border-2 transition-all cursor-pointer flex flex-col items-center gap-1.5 text-center group ${
                          isEquippedOnThisQuad
                            ? isLush
                              ? 'border-[#22C55E] bg-[#DCFCE7] shadow-md scale-105'
                              : 'border-[#22C55E] bg-[#22C55E]/15 shadow-[0_0_12px_rgba(34,197,94,0.4)] scale-105'
                            : isLush
                            ? 'border-[#BBF7D0] bg-white hover:border-[#22C55E] hover:scale-102'
                            : 'border-[#1E293B] bg-[#070B13] hover:border-[#38BDF8] hover:scale-102'
                        }`}
                      >
                        <div className="w-full aspect-square rounded-xl overflow-hidden bg-black/40 border border-white/10 relative">
                          <img
                            src={char.image}
                            alt={char.name}
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                          />
                          {isEquippedOnThisQuad && (
                            <div className="absolute top-1 right-1 px-1.5 py-0.5 rounded-full bg-[#22C55E] text-[8px] font-black text-black shadow">
                              ✓
                            </div>
                          )}
                        </div>
                        <span className={`text-[9px] font-game font-bold truncate max-w-full ${isLush ? 'text-[#0F172A]' : 'text-white'}`}>
                          {char.name}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: THEME SELECTION */}
          {activeTab === 'theme' && (
            <div className="space-y-2">
              <span className={`text-[11px] font-game uppercase tracking-wider block ${isLush ? 'text-[#0F172A]' : 'text-white'}`}>
                Select Championship Board Palette
              </span>
              {THEMES.map((th) => {
                const isSelected = selectedTheme === th.id;
                return (
                  <div
                    key={th.id}
                    onClick={() => {
                      playSound('button');
                      setSelectedTheme(th.id);
                      onSelectTheme?.(th.id);
                      setBoardTheme(th.id);
                    }}
                    className={`p-3 rounded-2xl border-2 flex items-center justify-between cursor-pointer transition-all ${
                      isSelected
                        ? isLush 
                          ? 'bg-[#DCFCE7] border-[#22C55E] shadow-sm scale-[1.01]' 
                          : 'bg-[#131C31] border-[#2F69FF] shadow-[0_0_15px_rgba(47,105,255,0.4)] scale-[1.01]'
                        : isLush 
                          ? 'bg-white border-[#BBF7D0] hover:border-[#22C55E] shadow-sm' 
                          : 'bg-[#0B101D] border-[#1E293B] hover:border-slate-600'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <div 
                        className={`w-8 h-8 rounded-xl bg-gradient-to-br ${th.previewBg} border-2 flex-shrink-0 grid grid-cols-2 grid-rows-2 overflow-hidden shadow-md`}
                        style={{ borderColor: th.borderAccent }}
                      >
                        <div style={{ backgroundColor: th.lightTile }} />
                        <div style={{ backgroundColor: th.darkTile }} />
                        <div style={{ backgroundColor: th.darkTile }} />
                        <div style={{ backgroundColor: th.lightTile }} />
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <h5 className={`text-xs font-game uppercase tracking-tight ${isLush ? 'text-[#0F172A]' : 'text-white'}`}>{th.name}</h5>
                          <span className={`px-1.5 py-0.2 rounded text-[8px] font-black ${isLush ? 'bg-[#F0FDF4] text-[#166534] border border-[#BBF7D0]' : 'bg-white/10 text-[#00E5FF]'}`}>
                            {th.tag}
                          </span>
                        </div>
                        <p className={`text-[10px] ${isLush ? 'text-[#475569]' : 'text-[#94A3B8]'}`}>{th.desc}</p>
                      </div>
                    </div>
                    <div className={`w-5 h-5 rounded-full flex items-center justify-center ${
                      isSelected 
                        ? isLush ? 'bg-[#22C55E] text-white shadow-md' : 'bg-[#2F69FF] text-white shadow-md' 
                        : isLush ? 'border border-[#BBF7D0]' : 'border border-[#1E293B]'
                    }`}>
                      {isSelected && <Check className="w-3 h-3 stroke-[3]" />}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* TAB 3: 3D PIECES */}
          {activeTab === 'pieces' && (
            <div className="space-y-3">
              <div className={`p-3.5 rounded-2xl border space-y-3 ${
                isLush ? 'bg-white border-2 border-[#BBF7D0] shadow-sm' : 'bg-[#0B101D] border-[#1E293B]'
              }`}>
                <span className={`text-xs font-game uppercase tracking-wider block ${isLush ? 'text-[#0F172A]' : 'text-white'}`}>
                  3D Piece Shaders & Materials
                </span>
                <div className="space-y-2">
                  {[
                    { name: '3D Premium Acrylic', desc: 'Glossy acrylic with specular highlight and engraved pips', icon: '💎', tag: 'HD' },
                    { name: 'Chrome Cyber Metal', desc: 'Reflective metallic chrome tournament pieces', icon: '⚡', tag: 'CHROME' },
                    { name: '24K Solid Gold', desc: 'Heavy luxury gold pieces with custom reflection map', icon: '👑', tag: 'LUXURY' },
                    { name: 'Neon Holographic', desc: 'Glowing translucent cyberpunk pieces with neon pulse', icon: '🔮', tag: 'HOLO' },
                  ].map((style) => (
                    <div
                      key={style.name}
                      onClick={() => {
                        playSound('button');
                        setPieceStyleState(style.name);
                        setPieceStyle(style.name);
                      }}
                      className={`p-3 rounded-2xl border-2 flex items-center justify-between cursor-pointer transition-all ${
                        pieceStyle === style.name
                          ? isLush ? 'bg-[#DCFCE7] border-[#22C55E] shadow-sm' : 'bg-[#131C31] border-[#2F69FF] shadow-[0_0_12px_rgba(47,105,255,0.3)]'
                          : isLush ? 'bg-white border-[#BBF7D0] hover:border-[#22C55E]' : 'bg-[#070B13] border-[#1E293B] hover:border-slate-600'
                      }`}
                    >
                      <div className="flex items-center gap-2.5">
                        <span className="text-xl">{style.icon}</span>
                        <div>
                          <div className="flex items-center gap-1.5">
                            <h5 className={`text-xs font-game uppercase tracking-tight ${isLush ? 'text-[#0F172A]' : 'text-white'}`}>{style.name}</h5>
                            <span className={`px-1.5 py-0.2 rounded text-[8px] font-black ${isLush ? 'bg-[#DCFCE7] text-[#15803D]' : 'bg-[#2F69FF]/20 text-[#60A5FA]'}`}>
                              {style.tag}
                            </span>
                          </div>
                          <p className={`text-[10px] ${isLush ? 'text-[#475569]' : 'text-[#94A3B8]'}`}>{style.desc}</p>
                        </div>
                      </div>
                      {pieceStyle === style.name && <CheckCircle2 className={`w-4 h-4 ${isLush ? 'text-[#22C55E]' : 'text-[#2F69FF]'}`} />}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* TAB 4: SOUND & AUDIO */}
          {activeTab === 'sound' && (
            <div className="space-y-3">
              <div className={`p-3.5 rounded-2xl border space-y-4 ${
                isLush ? 'bg-white border-2 border-[#BBF7D0] shadow-sm' : 'bg-[#0B101D] border-[#1E293B]'
              }`}>
                <span className={`text-xs font-game uppercase tracking-wider block ${isLush ? 'text-[#0F172A]' : 'text-white'}`}>
                  Sound FX & Procedural Audio Engine
                </span>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className={`font-bold flex items-center gap-1.5 ${isLush ? 'text-[#0F172A]' : 'text-white'}`}>
                      <Volume2 className={`w-4 h-4 ${isLush ? 'text-[#15803D]' : 'text-[#00E5FF]'}`} /> Background Music (BGM)
                    </span>
                    <span className={`font-mono font-bold ${isLush ? 'text-[#15803D]' : 'text-[#00E5FF]'}`}>{bgMusicVolume}%</span>
                  </div>
                  <input
                    type="range"
                    min="0"
                    max="100"
                    value={bgMusicVolume}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      setBgMusicVolume(val);
                      setBgmVolume(val);
                    }}
                    className={`w-full h-1.5 rounded-lg cursor-pointer ${isLush ? 'accent-[#15803D] bg-[#DCFCE7]' : 'accent-[#00E5FF] bg-[#070B13]'}`}
                  />
                </div>

                <div className={`space-y-1.5 pt-2 border-t ${isLush ? 'border-[#BBF7D0]' : 'border-[#1E293B]'}`}>
                  <div className="flex items-center justify-between text-xs">
                    <span className={`font-bold flex items-center gap-1.5 ${isLush ? 'text-[#0F172A]' : 'text-white'}`}>
                      <Flame className="w-4 h-4 text-[#22C55E]" /> In-Game Sound Effects (SFX)
                    </span>
                    <span className="font-mono text-[#22C55E] font-bold">{sfxVolume}%</span>
                  </div>
                  <input
                    type="range"
                    min="0"
                    max="100"
                    value={sfxVolume}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      setSfxVolumeState(val);
                      setSfxVolume(val);
                      setMasterSfxVolume(val);
                    }}
                    className={`w-full h-1.5 rounded-lg cursor-pointer ${isLush ? 'accent-[#15803D] bg-[#DCFCE7]' : 'accent-[#22C55E] bg-[#070B13]'}`}
                  />
                </div>

                <div className={`pt-2 border-t space-y-1.5 ${isLush ? 'border-[#BBF7D0]' : 'border-[#1E293B]'}`}>
                  <span className={`text-[10px] font-game uppercase ${isLush ? 'text-[#166534]' : 'text-[#94A3B8]'}`}>Test Procedural Audio SFX</span>
                  <div className="grid grid-cols-3 gap-1.5">
                    <button
                      onClick={() => playSound('move')}
                      className={`py-1.5 px-2 rounded-xl text-[10px] font-game uppercase tracking-wider border flex items-center justify-center gap-1 shadow-sm ${
                        isLush ? 'bg-[#F0FDF4] hover:bg-[#DCFCE7] border-[#BBF7D0] text-[#15803D]' : 'bg-[#131C31] hover:bg-[#1E293B] text-white border-[#1E293B]'
                      }`}
                    >
                      <Play className="w-3 h-3 text-[#22C55E]" /> Move
                    </button>
                    <button
                      onClick={() => playSound('capture')}
                      className={`py-1.5 px-2 rounded-xl text-[10px] font-game uppercase tracking-wider border flex items-center justify-center gap-1 shadow-sm ${
                        isLush ? 'bg-[#F0FDF4] hover:bg-[#DCFCE7] border-[#BBF7D0] text-[#DC2626]' : 'bg-[#131C31] hover:bg-[#1E293B] text-white border-[#1E293B]'
                      }`}
                    >
                      <Play className="w-3 h-3 text-[#EF4444]" /> Capture
                    </button>
                    <button
                      onClick={() => playSound('win')}
                      className={`py-1.5 px-2 rounded-xl text-[10px] font-game uppercase tracking-wider border flex items-center justify-center gap-1 shadow-sm ${
                        isLush ? 'bg-[#F0FDF4] hover:bg-[#DCFCE7] border-[#BBF7D0] text-[#B45309]' : 'bg-[#131C31] hover:bg-[#1E293B] text-white border-[#1E293B]'
                      }`}
                    >
                      <Play className="w-3 h-3 text-[#FACC15]" /> Victory
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 5: VOICE COMM */}
          {activeTab === 'voice' && (
            <div className="space-y-3">
              <div className={`p-3.5 rounded-2xl border space-y-3 ${
                isLush ? 'bg-white border-2 border-[#BBF7D0] shadow-sm' : 'bg-[#0B101D] border-[#1E293B]'
              }`}>
                <div className="flex items-center justify-between">
                  <div>
                    <span className={`text-xs font-game uppercase tracking-wider block ${isLush ? 'text-[#0F172A]' : 'text-white'}`}>
                      Microphone Voice Comm
                    </span>
                    <span className={`text-[10px] ${isLush ? 'text-[#166534]' : 'text-[#94A3B8]'}`}>Real-time peer-to-peer WebRTC audio</span>
                  </div>
                  <button
                    onClick={() => {
                      playSound('button');
                      setIsVoiceChatEnabled(!isVoiceChatEnabled);
                    }}
                    className={`w-11 h-6 rounded-full transition-colors relative p-0.5 ${
                      isVoiceChatEnabled ? 'bg-[#22C55E]' : isLush ? 'bg-[#E2E8F0]' : 'bg-[#1E293B]'
                    }`}
                  >
                    <div className={`w-5 h-5 rounded-full bg-white transition-transform shadow-md ${
                      isVoiceChatEnabled ? 'translate-x-5' : 'translate-x-0'
                    }`} />
                  </button>
                </div>

                <div className={`space-y-1.5 pt-2 border-t ${isLush ? 'border-[#BBF7D0]' : 'border-[#1E293B]'}`}>
                  <div className="flex items-center justify-between text-xs">
                    <span className={`font-bold ${isLush ? 'text-[#0F172A]' : 'text-white'}`}>Opponent Voice Volume</span>
                    <span className="font-mono text-[#FACC15] font-bold">{voiceVolume}%</span>
                  </div>
                  <input
                    type="range"
                    min="0"
                    max="100"
                    value={voiceVolume}
                    onChange={(e) => setVoiceVolume(Number(e.target.value))}
                    className={`w-full h-1.5 rounded-lg ${isLush ? 'accent-[#15803D] bg-[#DCFCE7]' : 'accent-[#FACC15] bg-[#070B13]'}`}
                  />
                </div>
              </div>
            </div>
          )}
        </div>

        {/* ========================================================================= */}
        {/* 3. FIXED BOTTOM ACTION BAR                                                */}
        {/* ========================================================================= */}
        <div className={`flex-shrink-0 pt-2 border-t ${isLush ? 'border-[#BBF7D0]' : 'border-[#1E293B]'}`}>
          <button
            onClick={handleApplyAll}
            className={`w-full uppercase flex items-center justify-center gap-2 transition-all ${
              isLush 
                ? 'game-pill-btn game-pill-green py-3 rounded-2xl text-sm shadow-md' 
                : 'py-3 rounded-xl bg-gradient-to-r from-[#2F69FF] via-[#3B82F6] to-[#00E5FF] hover:opacity-95 text-white font-black text-sm tracking-wider shadow-[0_0_20px_rgba(47,105,255,0.5)] active:scale-[0.98]'
            }`}
          >
            <Check className="w-4 h-4 stroke-[3]" /> Deploy Loadout to Board
          </button>
        </div>

      </div>
    </div>
  );
}
