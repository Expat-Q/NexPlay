import React, { useState, useEffect, useRef } from 'react';
import Head from 'next/head';
import { useRouter } from 'next/router';
import { 
  Check, 
  Sparkles, 
  Globe, 
  Upload, 
  RotateCcw, 
  Layers, 
  RefreshCw, 
  Info,
  Crown,
  Trash2,
  Shield,
  Gem,
  Cpu
} from 'lucide-react';
import Button from '@/components/ui/Button';
import { useAccount } from 'wagmi';
import { useUser } from '@privy-io/react-auth';
import { api } from '@/lib/api';
import { 
  resolveEffectiveWalletAddress, 
  resolveBoardSkin, 
  resolveBoardSkinOpacity, 
  resolveBoardTheme, 
  resolvePieceStyle,
  setBoardSkin,
  setBoardTheme,
  setPieceStyle
} from '@/utils/user';
import { useTheme } from '@/providers/ThemeProvider';
import toast from 'react-hot-toast';
import { playSound } from '@/utils/sound';
import { useMultiChainNFTs } from '@/hooks/useMultiChainNFTs';
import MultiChainDiscoveryModal from '@/components/nft/MultiChainDiscoveryModal';
import { SUPPORTED_CHAINS_INDEX, CURATED_STARTER_ITEMS, resolveNftImageUrl, NFT_PLACEHOLDER_IMAGE, WalletNFTItem } from '@/lib/nftDiscovery';

export interface BoardThemeOption {
  id: string;
  name: string;
  desc: string;
  darkSquare: string;
  lightSquare: string;
  border: string;
  badge: string;
  defaultPiecesId: string;
  sampleSkinUrl?: string;
}

export interface PieceSetOption {
  id: string;
  name: string;
  desc: string;
  icon: string;
  colorName: string;
}

export default function CustomizationStudioPage() {
  const router = useRouter();
  const { isLush } = useTheme();
  const { address: wagmiAddress } = useAccount();
  const { user: privyUser } = useUser();

  // Active Sandbox States
  const [selectedGame, setSelectedGame] = useState<'chess' | 'checkers' | 'ludo'>('chess');
  const [activeTab, setActiveTab] = useState<'nfts' | 'themes' | 'pieces' | 'upload'>('nfts');
  
  // Custom Board Image Texture Upload Sandbox State
  const [customBoardImage, setCustomBoardImage] = useState<string | null>(null);
  const [customImageOpacity, setCustomImageOpacity] = useState<number>(80);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Equipped States
  const [selectedAvatarId, setSelectedAvatarId] = useState<string>('');
  const [equippedSkinUrl, setEquippedSkinUrl] = useState<string>('');
  const [selectedBoard, setSelectedBoard] = useState<string>('obsidian-gold');
  const [selectedPieces, setSelectedPieces] = useState<string>('cyber-metal');
  const [isDiscoveryModalOpen, setIsDiscoveryModalOpen] = useState(false);
  const [isGalleryModalOpen, setIsGalleryModalOpen] = useState(false);
  const [liveUser, setLiveUser] = useState<any>(null);

  // Multi-Chain NFT Discovery Hook
  const {
    nfts: walletNfts,
    isLoading: isScanningNFTs,
    selectedChain,
    setSelectedChain,
    refresh: refreshNFTs,
    effectiveAddress,
  } = useMultiChainNFTs({ autoFetch: true, liveUser });

  // Baseline deployed loadout state for tracking changes
  const [deployedConfig, setDeployedConfig] = useState<{
    board: string;
    pieces: string;
    skinUrl: string;
    opacity: number;
    avatarId: string;
  } | null>(null);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const activeSkin = resolveBoardSkin() || '';
      const activeOpacity = resolveBoardSkinOpacity() || 80;
      const activeTheme = resolveBoardTheme();
      const activePieceStyle = resolvePieceStyle();

      let initBoard = 'obsidian-gold';
      let initPieces = 'cyber-metal';
      let initAvatarId = '';
      let initSkin = activeSkin;

      if (activeSkin) setEquippedSkinUrl(activeSkin);
      if (activeOpacity) setCustomImageOpacity(activeOpacity);
      if (activeTheme && activeTheme !== 'default') {
        setSelectedBoard(activeTheme);
        initBoard = activeTheme;
      }
      if (activePieceStyle) {
        setSelectedPieces(activePieceStyle);
        initPieces = activePieceStyle;
      }

      try {
        const saved = localStorage.getItem('equipped_loadout');
        if (saved) {
          const parsed = JSON.parse(saved);
          if (parsed.avatarId) {
            setSelectedAvatarId(parsed.avatarId);
            initAvatarId = parsed.avatarId;
          }
          if (parsed.board) {
            setSelectedBoard(parsed.board);
            initBoard = parsed.board;
          }
          if (parsed.pieces) {
            setSelectedPieces(parsed.pieces);
            initPieces = parsed.pieces;
          }
          if (parsed.avatar && !activeSkin) {
            setEquippedSkinUrl(parsed.avatar);
            initSkin = parsed.avatar;
          }
        }
      } catch (e) {}

      setDeployedConfig({
        board: initBoard,
        pieces: initPieces,
        skinUrl: initSkin,
        opacity: activeOpacity,
        avatarId: initAvatarId,
      });
    }
    if (effectiveAddress) {
      api.auth.verifyWallet(effectiveAddress)
        .then((data: any) => {
          if (data.user) setLiveUser(data.user);
        })
        .catch(console.warn);
    }
  }, [effectiveAddress]);

  const BOARD_THEMES: BoardThemeOption[] = [
    { 
      id: 'obsidian-gold', 
      name: 'Obsidian & 24K Gold', 
      desc: 'Deep volcanic obsidian stone with polished 24K gold tiles', 
      darkSquare: '#0F172A', 
      lightSquare: '#EAB308', 
      border: '#CA8A04', 
      badge: 'ESPORTS STANDARD',
      defaultPiecesId: 'gold-standard',
      sampleSkinUrl: '/assets/heroes/hero_knight.png'
    },
    { 
      id: 'pudgy-ice', 
      name: 'Lil Pudgys Glacial Open', 
      desc: 'Glacial arctic ice board with frost-blue illuminated tiles', 
      darkSquare: '#0284C7', 
      lightSquare: '#E0F2FE', 
      border: '#38BDF8', 
      badge: 'NFT EXCLUSIVE',
      defaultPiecesId: 'pudgy-3d',
      sampleSkinUrl: '/images/nfts/lil_pudgy.png'
    },
    { 
      id: 'punk-neon', 
      name: 'CryptoPunks 8-Bit Cyber', 
      desc: 'High-contrast neon cyberpunk grid with electric magenta border', 
      darkSquare: '#831843', 
      lightSquare: '#F472B6', 
      border: '#EC4899', 
      badge: 'NFT EXCLUSIVE',
      defaultPiecesId: 'punk-voxel',
      sampleSkinUrl: '/images/nfts/cryptopunk.png'
    },
    { 
      id: 'base-emerald', 
      name: 'NexPlay Grandmaster Turf', 
      desc: 'Official NexPlay vibrant emerald turf with tournament standard contrast', 
      darkSquare: '#14532D', 
      lightSquare: '#BBF7D0', 
      border: '#22C55E', 
      badge: 'OFFICIAL TOURNAMENT',
      defaultPiecesId: 'cyber-metal',
      sampleSkinUrl: '/NEXPLAY_logo.jpg'
    },
    { 
      id: 'classic-wood', 
      name: 'Grandmaster Mahogany', 
      desc: 'Traditional polished mahogany and maple wood inlays', 
      darkSquare: '#78350F', 
      lightSquare: '#FEF3C7', 
      border: '#92400E', 
      badge: 'CLASSIC FIDE',
      defaultPiecesId: 'crystal-glass'
    },
    { 
      id: 'cyber-grid', 
      name: 'Cyberpunk Holo Grid', 
      desc: 'Dark neon grid with glowing cyan active vectors', 
      darkSquare: '#090D16', 
      lightSquare: '#00E5FF', 
      border: '#00E5FF', 
      badge: 'SCI-FI',
      defaultPiecesId: 'cyber-metal'
    }
  ];

  const PIECES_OPTIONS: PieceSetOption[] = [
    { id: 'cyber-metal', name: 'Cyber Metal 3D', desc: 'Polished chrome tactical pieces', icon: 'metal', colorName: 'Silver Chrome' },
    { id: 'gold-standard', name: '24K Solid Gold', desc: 'Heavy luxury championship set', icon: 'gold', colorName: '24K Gold' },
    { id: 'crystal-glass', name: 'Crystal Glass', desc: 'Translucent light-refracting pieces', icon: 'crystal', colorName: 'Ice Crystal' },
    { id: 'pudgy-3d', name: 'Lil Pudgy 3D Tokens', desc: 'Animated Pudgy penguin tokens', icon: 'pudgy', colorName: 'Pudgy Blue' },
    { id: 'punk-voxel', name: 'CryptoPunk Voxel Set', desc: 'Retro pixel 3D avatar pieces', icon: 'voxel', colorName: 'Neon Cyber' },
  ];

  const allAvailableAvatars = React.useMemo(() => {
    return [...walletNfts, ...CURATED_STARTER_ITEMS];
  }, [walletNfts]);

  const activeAvatar = allAvailableAvatars.find((a) => a.id === selectedAvatarId) || allAvailableAvatars[0] || {
    id: 'default',
    name: 'Based Fella #404',
    image: '/images/nfts/based_fella.png',
    collection: 'Based Fellas',
    chain: 'Base',
    auraTier: 'gold',
  };

  const activeBoardTheme = BOARD_THEMES.find(b => b.id === selectedBoard) || BOARD_THEMES[0];
  const activePieces = PIECES_OPTIONS.find(p => p.id === selectedPieces) || PIECES_OPTIONS[0];

  // The active board skin image is either a custom uploaded file, or an explicitly selected NFT skin, or the active avatar's image
  const activeBoardSkinUrl = customBoardImage || equippedSkinUrl || (activeAvatar?.image ? resolveNftImageUrl(activeAvatar.image) : null);

  // Track if current configuration differs from deployed configuration
  const hasUnsavedChanges = React.useMemo(() => {
    if (!deployedConfig) return false;
    const currentSkin = activeBoardSkinUrl || '';
    return (
      selectedBoard !== deployedConfig.board ||
      selectedPieces !== deployedConfig.pieces ||
      currentSkin !== deployedConfig.skinUrl ||
      customImageOpacity !== deployedConfig.opacity ||
      (selectedAvatarId && deployedConfig.avatarId ? selectedAvatarId !== deployedConfig.avatarId : false)
    );
  }, [deployedConfig, selectedBoard, selectedPieces, activeBoardSkinUrl, customImageOpacity, selectedAvatarId]);

  // Handle custom image file upload for sandbox board showcase
  const handleImageFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      toast.error('File exceeds 5MB limit. Please upload a smaller image.');
      return;
    }
    const reader = new FileReader();
    reader.onload = (event) => {
      const result = event.target?.result as string;
      if (result) {
        setCustomBoardImage(result);
        setEquippedSkinUrl(result);
        toast.success('Custom image applied to board preview!');
      }
    };
    reader.readAsDataURL(file);
  };

  // Deploy skin and theme persistently to real gameplay and profile
  const handleDeployLoadout = async () => {
    playSound('button');
    const equipped = activeAvatar;
    const skinToDeploy = activeBoardSkinUrl || equipped.image;

    if (typeof window !== 'undefined') {
      // 1. Set Board Skin and Opacity
      setBoardSkin(skinToDeploy, customImageOpacity);
      
      // 2. Set Board Theme and Piece Style
      setBoardTheme(selectedBoard);
      setPieceStyle(selectedPieces);

      // 3. Set Avatar & Champion
      localStorage.setItem('equipped_nft_avatar', equipped.image);
      localStorage.setItem('bsf_user_avatar', equipped.image);
      localStorage.setItem('bsf_selected_champion', JSON.stringify(equipped));
      localStorage.setItem('equipped_loadout', JSON.stringify({
        avatarId: equipped.id,
        avatar: equipped.image,
        board: selectedBoard,
        pieces: selectedPieces,
        skinUrl: skinToDeploy,
        opacity: customImageOpacity
      }));

      // 4. Dispatch live event updates
      window.dispatchEvent(new CustomEvent('bsf_avatar_updated', { detail: equipped.image }));
      window.dispatchEvent(new CustomEvent('bsf_theme_updated', { detail: selectedBoard }));
      window.dispatchEvent(new CustomEvent('bsf_piece_style_updated', { detail: selectedPieces }));
      window.dispatchEvent(new CustomEvent('bsf_board_skin_updated', { 
        detail: { skinUrl: skinToDeploy, opacity: customImageOpacity } 
      }));

      setDeployedConfig({
        board: selectedBoard,
        pieces: selectedPieces,
        skinUrl: skinToDeploy,
        opacity: customImageOpacity,
        avatarId: equipped.id,
      });
    }

    // 5. Update backend database
    if (effectiveAddress) {
      await api.users.update(effectiveAddress.toLowerCase(), {
        avatarUrl: equipped.image,
        profile: {
          avatar: equipped.image,
          equippedNft: equipped,
          boardSkin: selectedBoard,
          pieceSet: selectedPieces,
          boardSkinUrl: skinToDeploy,
        }
      }).catch(console.warn);
    }

    toast.success('Custom skin & theme deployed to your live arena games!');
  };

  // Coordinates matching in-game Landscape boards
  const columns = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'];
  const rows = ['8', '7', '6', '5', '4', '3', '2', '1'];

  return (
    <div className={`min-h-screen pb-[calc(7rem+env(safe-area-inset-bottom))] font-sans selection:bg-[#22C55E]/30 select-none ${
      isLush ? 'text-[#0F172A]' : 'text-white'
    }`}>
      <Head>
        <title>NexPlay | Customization Studio</title>
      </Head>

      {/* Top Header Bar */}
      <div className={`p-4 md:p-6 rounded-3xl border mb-6 flex flex-col md:flex-row items-start md:items-center justify-between gap-4 shadow-sm ${
        isLush ? 'bg-white border-[#E2E8F0]' : 'bg-[#0E1626] border-[#1E293B]'
      }`}>
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-[#22C55E] to-[#00E5FF] p-0.5 shadow-md flex items-center justify-center overflow-hidden flex-shrink-0">
            <div className="w-full h-full bg-[#080C14] rounded-[14px] flex items-center justify-center">
              <Sparkles className="w-6 h-6 text-[#22C55E]" />
            </div>
          </div>
          <div>
            <div>
              <h1 className={`text-xl md:text-2xl font-game uppercase tracking-wide ${isLush ? 'text-[#0F172A]' : 'text-white'}`}>
                CUSTOMIZATION STUDIO
              </h1>
            </div>
            <p className={`text-xs mt-0.5 ${isLush ? 'text-[#64748B]' : 'text-[#94A3B8]'}`}>
              Real-time 1:1 board preview for Chess, Checkers & Ludo with live skin deployment
            </p>
          </div>
        </div>

        {/* Header Action Buttons */}
        <div className="flex items-center gap-2.5 w-full md:w-auto">
          <button
            onClick={() => {
              playSound('button');
              setIsDiscoveryModalOpen(true);
            }}
            className={`flex-1 md:flex-none px-4 py-2.5 rounded-2xl border text-xs font-game uppercase tracking-wider flex items-center justify-center gap-2 transition-all hover:scale-105 ${
              isLush 
                ? 'bg-[#F8FAFC] border-[#E2E8F0] text-[#0F172A] hover:bg-[#F1F5F9]' 
                : 'bg-[#131C31] border-[#1E293B] text-white hover:border-[#38BDF8]'
            }`}
          >
            <Globe className="w-4 h-4 text-[#38BDF8]" />
            <span>Scan Multi-Chain NFTs</span>
          </button>

          <button
            onClick={handleDeployLoadout}
            className="flex-1 md:flex-none px-5 py-2.5 game-pill-btn game-pill-green text-xs font-bold shadow-md hover:scale-105 transition-transform flex items-center justify-center gap-2"
          >
            <Check className="w-4 h-4" />
            <span>Deploy Skin to Arena</span>
          </button>
        </div>
      </div>

      {/* Main Studio Grid: Left (1:1 Real Game Board Preview) | Right (Studio Inspector) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        
        {/* ======================================================== */}
        {/* LEFT COLUMN: 1:1 REAL IN-GAME BOARD PREVIEW (Col 7)      */}
        {/* ======================================================== */}
        <div className={`lg:col-span-7 p-5 md:p-6 rounded-3xl border shadow-md space-y-5 lg:sticky lg:top-24 ${
          isLush ? 'bg-white border-[#E2E8F0]' : 'bg-[#0E1626] border-[#1E293B]'
        }`}>
          
          {/* Top Controls: Game Mode Switcher + Skin Controls */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 pb-4 border-b border-black/5 dark:border-white/5">
            {/* Game Selector Pills */}
            <div className={`p-1 rounded-2xl flex items-center gap-1 border ${
              isLush ? 'bg-[#F1F5F9] border-[#E2E8F0]' : 'bg-[#080C14] border-[#1E293B]'
            }`}>
              {[
                { id: 'chess', label: 'Chess 3D' },
                { id: 'checkers', label: 'Checkers 3D' },
                { id: 'ludo', label: 'Ludo 3D' },
              ].map((g) => {
                const isSelected = selectedGame === g.id;
                return (
                  <button
                    key={g.id}
                    onClick={() => {
                      playSound('button');
                      setSelectedGame(g.id as any);
                    }}
                    className={`px-3.5 py-1.5 rounded-xl text-xs font-game uppercase tracking-wider flex items-center justify-center transition-all ${
                      isSelected
                        ? isLush ? 'bg-[#22C55E] text-white shadow-sm font-bold' : 'bg-[#2563EB] text-white shadow-sm font-bold'
                        : isLush ? 'text-[#64748B] hover:text-[#0F172A]' : 'text-[#94A3B8] hover:text-white'
                    }`}
                  >
                    <span>{g.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Quick Actions */}
            <div className="flex items-center gap-2 self-end sm:self-auto">
              {customBoardImage && (
                <button
                  onClick={() => {
                    setCustomBoardImage(null);
                    setEquippedSkinUrl(activeAvatar?.image || '');
                    toast.success('Reset custom image texture');
                  }}
                  className="px-2.5 py-1.5 rounded-xl border text-xs text-red-500 hover:bg-red-500/10 border-red-500/20 flex items-center gap-1"
                  title="Remove Custom Image"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Clear Custom Img</span>
                </button>
              )}
            </div>
          </div>

          {/* 1:1 REAL GAME BOARD CHASSIS VIEWPORT */}
          <div className="py-2 flex items-center justify-center overflow-hidden min-h-[380px] md:min-h-[440px] relative">
            
            {/* ========================================================================= */}
            {/* 1. CHESS 3D REAL BOARD CHASSIS (1:1 with LandscapeChessBoard)            */}
            {/* ========================================================================= */}
            {selectedGame === 'chess' && (
              <div 
                className="w-72 h-72 sm:w-84 sm:h-84 md:w-96 md:h-96 aspect-square mx-auto rounded-2xl overflow-hidden p-2 sm:p-2.5 shadow-2xl flex flex-col justify-between border-4 select-none relative transition-all duration-300"
                style={{
                  backgroundColor: '#0B101D',
                  borderColor: activeBoardTheme.border || '#1E293B',
                  boxShadow: `0 20px 40px -10px ${activeBoardTheme.border}40`,
                }}
              >
                {/* Top Coordinate Header (A - H) */}
                <div className="flex items-center justify-between px-3 text-[10px] sm:text-xs font-black tracking-wider text-[#94A3B8]">
                  {columns.map((col) => (
                    <span key={col} className="w-full text-center">{col}</span>
                  ))}
                </div>

                {/* Center Chessboard Area with Side Coordinates */}
                <div className="flex-1 flex items-center justify-between my-0.5 min-h-0">
                  {/* Left Coordinates (8 - 1) */}
                  <div className="flex flex-col justify-between h-full py-1 text-[10px] sm:text-xs font-black pr-1 text-[#94A3B8]">
                    {rows.map((row) => (
                      <span key={row} className="h-full flex items-center justify-center">{row}</span>
                    ))}
                  </div>

                  {/* 8x8 Board Container with Skin locked INSIDE the frame */}
                  <div 
                    style={{ 
                      backgroundImage: activeBoardSkinUrl ? `url(${activeBoardSkinUrl})` : undefined,
                      backgroundSize: 'cover',
                      backgroundPosition: 'center',
                    }}
                    className="relative z-10 w-full h-full rounded-xl overflow-hidden shadow-2xl border-2 border-[#1E293B] aspect-square flex items-center justify-center"
                  >
                    {/* Semi-transparent Board Squares Overlay Matrix */}
                    <div className="grid grid-cols-8 grid-rows-8 w-full h-full relative">
                      {Array.from({ length: 64 }).map((_, sqIdx) => {
                        const row = Math.floor(sqIdx / 8);
                        const col = sqIdx % 8;
                        const isDark = (row + col) % 2 === 1;
                        
                        // Standard Starting Chess Formation
                        const isWhitePawn = row === 6;
                        const isBlackPawn = row === 1;
                        const isWhiteMajor = row === 7;
                        const isBlackMajor = row === 0;

                        const pieceChar = (isWhiteMajor || isBlackMajor)
                          ? (col === 0 || col === 7 ? '♜' : col === 1 || col === 6 ? '♞' : col === 2 || col === 5 ? '♝' : col === 3 ? '♛' : '♚')
                          : (isWhitePawn || isBlackPawn)
                          ? '♟'
                          : null;

                        const isWhitePiece = isWhiteMajor || isWhitePawn;

                        return (
                          <div
                            key={sqIdx}
                            className="flex items-center justify-center text-xs sm:text-sm md:text-base relative select-none transition-colors duration-200"
                            style={{
                              backgroundColor: activeBoardSkinUrl
                                ? (isDark ? 'rgba(8, 12, 22, 0.72)' : 'rgba(255, 255, 255, 0.28)')
                                : (isDark ? activeBoardTheme.darkSquare : activeBoardTheme.lightSquare),
                            }}
                          >
                            {pieceChar && (
                              <span 
                                className={`font-bold drop-shadow transition-transform hover:scale-125 cursor-pointer z-10 select-none ${
                                  isWhitePiece 
                                    ? 'text-white drop-shadow-[0_2px_4px_rgba(0,0,0,0.9)]' 
                                    : 'text-black drop-shadow-[0_2px_4px_rgba(255,255,255,0.5)]'
                                }`}
                                style={{
                                  color: isWhitePiece 
                                    ? (activePieces.id === 'gold-standard' ? '#FEF08A' : activePieces.id === 'crystal-glass' ? '#A5F3FC' : '#FFFFFF') 
                                    : undefined
                                }}
                              >
                                {activePieces.id === 'pudgy-3d' 
                                  ? (isWhitePiece ? '🐧' : '👑') 
                                  : activePieces.id === 'punk-voxel' 
                                  ? (isWhitePiece ? '👾' : '🤖') 
                                  : pieceChar}
                              </span>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Right Coordinates (8 - 1) */}
                  <div className="flex flex-col justify-between h-full py-1 text-[10px] sm:text-xs font-black pl-1 text-[#94A3B8]">
                    {rows.map((row) => (
                      <span key={row} className="h-full flex items-center justify-center">{row}</span>
                    ))}
                  </div>
                </div>

                {/* Bottom Coordinate Footer (A - H) */}
                <div className="flex items-center justify-between px-3 text-[10px] sm:text-xs font-black tracking-wider text-[#94A3B8]">
                  {columns.map((col) => (
                    <span key={col} className="w-full text-center">{col}</span>
                  ))}
                </div>
              </div>
            )}

            {/* ========================================================================= */}
            {/* 2. CHECKERS 3D REAL BOARD CHASSIS (1:1 with LandscapeCheckersBoard)      */}
            {/* ========================================================================= */}
            {selectedGame === 'checkers' && (
              <div 
                className="w-72 h-72 sm:w-84 sm:h-84 md:w-96 md:h-96 aspect-square mx-auto rounded-2xl overflow-hidden p-2.5 sm:p-3 shadow-2xl flex flex-col justify-between border-4 select-none relative transition-all duration-300"
                style={{
                  backgroundColor: '#0B101D',
                  borderColor: activeBoardTheme.border || '#1E293B',
                  boxShadow: `0 20px 40px -10px ${activeBoardTheme.border}40`,
                }}
              >
                {/* Top Coordinate Header (A - H) */}
                <div className="flex items-center justify-between px-3 text-[10px] sm:text-xs font-black tracking-wider text-[#94A3B8]">
                  {columns.map((col) => (
                    <span key={col} className="w-full text-center">{col}</span>
                  ))}
                </div>

                {/* Center 8x8 Board with Side Coordinates (1 - 8) */}
                <div className="flex-1 flex items-center justify-between my-0.5">
                  {/* Left Coordinates (8 - 1) */}
                  <div className="flex flex-col justify-between h-full py-2 text-[10px] sm:text-xs font-black pr-1 text-[#94A3B8]">
                    {rows.map((row) => (
                      <span key={row} className="h-full flex items-center justify-center">{row}</span>
                    ))}
                  </div>

                  {/* 8x8 Tile Matrix */}
                  <div 
                    style={{ 
                      backgroundImage: activeBoardSkinUrl ? `url(${activeBoardSkinUrl})` : undefined,
                      backgroundSize: 'cover',
                      backgroundPosition: 'center',
                    }}
                    className="w-full h-full grid grid-cols-8 grid-rows-8 border-2 border-[#1E293B] rounded-xl overflow-hidden shadow-2xl bg-[#080C14] relative"
                  >
                    {Array.from({ length: 64 }).map((_, sqIdx) => {
                      const r = Math.floor(sqIdx / 8);
                      const c = sqIdx % 8;
                      const isDarkTile = (r + c) % 2 === 1;
                      const hasDarkPiece = isDarkTile && r <= 2;
                      const hasLightPiece = isDarkTile && r >= 5;

                      return (
                        <div
                          key={`${r}-${c}`}
                          className="relative flex items-center justify-center transition-all cursor-pointer"
                          style={{
                            backgroundColor: activeBoardSkinUrl
                              ? (isDarkTile ? 'rgba(8, 12, 22, 0.72)' : 'rgba(255, 255, 255, 0.28)')
                              : (isDarkTile ? activeBoardTheme.darkSquare : activeBoardTheme.lightSquare),
                          }}
                        >
                          {/* Top Dark Pieces (Opponent / Bot) */}
                          {hasDarkPiece && (
                            <div className="w-5 h-5 sm:w-6 sm:h-6 md:w-7 md:h-7 rounded-full bg-gradient-to-tr from-[#1E293B] via-[#0F172A] to-[#334155] border-2 border-[#94A3B8] shadow-md flex items-center justify-center text-[10px] text-white font-bold z-10 transition-transform hover:scale-110">
                              {r === 0 ? <Crown className="w-3 h-3 text-[#FACC15]" /> : ''}
                            </div>
                          )}

                          {/* Bottom Red/Light Pieces (Player) */}
                          {hasLightPiece && (
                            <div className="w-5 h-5 sm:w-6 sm:h-6 md:w-7 md:h-7 rounded-full bg-gradient-to-tr from-[#DC2626] via-[#B91C1C] to-[#EF4444] border-2 border-[#FCA5A5] shadow-md flex items-center justify-center text-[10px] text-white font-bold z-10 transition-transform hover:scale-110">
                              {r === 7 ? <Crown className="w-3 h-3 text-[#FEF08A]" /> : ''}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>

                  {/* Right Coordinates (8 - 1) */}
                  <div className="flex flex-col justify-between h-full py-2 text-[10px] sm:text-xs font-black pl-1 text-[#94A3B8]">
                    {rows.map((row) => (
                      <span key={row} className="h-full flex items-center justify-center">{row}</span>
                    ))}
                  </div>
                </div>

                {/* Bottom Coordinate Footer (A - H) */}
                <div className="flex items-center justify-between px-3 text-[10px] sm:text-xs font-black tracking-wider text-[#94A3B8]">
                  {columns.map((col) => (
                    <span key={col} className="w-full text-center">{col}</span>
                  ))}
                </div>
              </div>
            )}

            {/* ========================================================================= */}
            {/* 3. LUDO 3D REAL BOARD CHASSIS (1:1 with LandscapeLudoBoard)              */}
            {/* ========================================================================= */}
            {selectedGame === 'ludo' && (
              <div 
                className="w-72 h-72 sm:w-84 sm:h-84 md:w-96 md:h-96 aspect-square mx-auto rounded-3xl p-2 sm:p-2.5 shadow-2xl border-4 transition-all duration-300 relative overflow-hidden select-none bg-[#0B101D]"
                style={{ 
                  borderColor: activeBoardTheme.border || '#1E293B',
                  boxShadow: `0 20px 40px -10px ${activeBoardTheme.border}40`,
                }}
              >
                {/* 15x15 Ludo Cross Matrix matching real in-game LandscapeLudoBoard */}
                <div 
                  className="grid w-full h-full aspect-square relative border-2 border-black rounded-2xl overflow-hidden bg-[#0B101D] shadow-2xl p-0.5"
                  style={{ gridTemplateColumns: 'repeat(15, minmax(0, 1fr))', gridTemplateRows: 'repeat(15, minmax(0, 1fr))' }}
                >
                  {/* Active Skin Texture Overlay */}
                  {activeBoardSkinUrl && (
                    <div 
                      className="absolute inset-0 bg-cover bg-center pointer-events-none z-0" 
                      style={{ backgroundImage: `url(${activeBoardSkinUrl})`, opacity: customImageOpacity }} 
                    />
                  )}

                  {/* GREEN BASE (Top-Left: Rows 0..5, Cols 0..5) */}
                  <div className="col-span-6 row-span-6 bg-[#00A859] border-r-2 border-b-2 border-black p-1 sm:p-1.5 flex items-center justify-center relative overflow-hidden rounded-tl-xl z-10">
                    <div className="relative w-full h-full rounded-2xl overflow-hidden border-2 border-white shadow-md bg-black">
                      {activeBoardSkinUrl && (
                        <img src={activeBoardSkinUrl} alt="Green Yard" className="w-full h-full object-cover opacity-60" />
                      )}
                      <div className="absolute top-1 left-1 px-1.5 rounded bg-black/80 text-[7px] font-black text-[#00A859]">GREEN</div>
                      <div className="absolute inset-0 p-1.5 grid grid-cols-2 grid-rows-2 gap-1 place-items-center">
                        {[0, 1, 2, 3].map((id) => (
                          <div key={id} className="w-4 h-4 sm:w-5 sm:h-5 md:w-6 md:h-6 rounded-full bg-white/90 border-2 border-black flex items-center justify-center p-0.5 shadow">
                            <img src="/assets/pieces/ludo/token_green.jpg" alt="green token" className="w-full h-full object-contain rounded-full" />
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* TOP ARM (Yellow track & Green home stretch: Rows 0..5, Cols 6..8) */}
                  <div className={`col-span-3 row-span-6 grid grid-cols-3 grid-rows-6 border-b-2 border-black p-[1px] z-10 ${activeBoardSkinUrl ? 'bg-black/30' : 'bg-white'}`}>
                    {Array(18).fill(null).map((_, i) => {
                      const r = Math.floor(i / 3);
                      const c = 6 + (i % 3);
                      const isYellowHome = c === 7 && r >= 1;
                      const isYellowStart = r === 1 && c === 8;
                      return (
                        <div 
                          key={i} 
                          className={`relative rounded-sm border border-black/70 flex items-center justify-center ${
                            isYellowHome ? 'bg-[#FFDE00]' : isYellowStart ? 'bg-[#FFDE00]/70' : ''
                          }`}
                        >
                          {isYellowStart && <span className="text-[7px] md:text-[8px]">⭐</span>}
                        </div>
                      );
                    })}
                  </div>

                  {/* YELLOW BASE (Top-Right: Rows 0..5, Cols 9..14) */}
                  <div className="col-span-6 row-span-6 bg-[#FFDE00] border-l-2 border-b-2 border-black p-1 sm:p-1.5 flex items-center justify-center relative overflow-hidden rounded-tr-xl z-10">
                    <div className="relative w-full h-full rounded-2xl overflow-hidden border-2 border-white shadow-md bg-black">
                      {activeBoardSkinUrl && (
                        <img src={activeBoardSkinUrl} alt="Yellow Yard" className="w-full h-full object-cover opacity-60" />
                      )}
                      <div className="absolute top-1 right-1 px-1.5 rounded bg-black/80 text-[7px] font-black text-[#FFDE00]">YELLOW</div>
                      <div className="absolute inset-0 p-1.5 grid grid-cols-2 grid-rows-2 gap-1 place-items-center">
                        {[0, 1, 2, 3].map((id) => (
                          <div key={id} className="w-4 h-4 sm:w-5 sm:h-5 md:w-6 md:h-6 rounded-full bg-white/90 border-2 border-black flex items-center justify-center p-0.5 shadow">
                            <img src="/assets/pieces/ludo/token_yellow.jpg" alt="yellow token" className="w-full h-full object-contain rounded-full" />
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* LEFT ARM (Green start & stretch: Rows 6..8, Cols 0..5) */}
                  <div className={`col-span-6 row-span-3 grid grid-cols-6 grid-rows-3 border-r-2 border-black p-[1px] z-10 ${activeBoardSkinUrl ? 'bg-black/30' : 'bg-white'}`}>
                    {Array(18).fill(null).map((_, i) => {
                      const r = 6 + Math.floor(i / 6);
                      const c = i % 6;
                      const isGreenHome = r === 7 && c >= 1;
                      const isGreenStart = r === 6 && c === 1;
                      return (
                        <div 
                          key={i} 
                          className={`relative rounded-sm border border-black/70 flex items-center justify-center ${
                            isGreenHome ? 'bg-[#00A859]' : isGreenStart ? 'bg-[#00A859]/70' : ''
                          }`}
                        >
                          {isGreenStart && <span className="text-[7px] md:text-[8px]">⭐</span>}
                        </div>
                      );
                    })}
                  </div>

                  {/* CENTER / 4-COLORED TRIANGLE FINISH ZONE (Rows 6..8, Cols 6..8) */}
                  <div className="col-span-3 row-span-3 relative border-2 border-black overflow-hidden bg-white flex items-center justify-center z-10 p-0.5">
                    {/* 4 Colored Triangles */}
                    <div className="absolute inset-0 pointer-events-none">
                      <div className="absolute top-0 left-0 right-0 h-1/2 bg-[#FFDE00]" style={{ clipPath: 'polygon(0 0, 100% 0, 50% 100%)' }} />
                      <div className="absolute bottom-0 left-0 right-0 h-1/2 bg-[#E60000]" style={{ clipPath: 'polygon(0 100%, 100% 100%, 50% 0)' }} />
                      <div className="absolute top-0 bottom-0 left-0 w-1/2 bg-[#00A859]" style={{ clipPath: 'polygon(0 0, 0 100%, 100% 50%)' }} />
                      <div className="absolute top-0 bottom-0 right-0 w-1/2 bg-[#0072CE]" style={{ clipPath: 'polygon(100% 0, 100% 100%, 0 50%)' }} />
                    </div>

                    {/* Center Skin / Dice / Victory Emblem */}
                    <div className="relative z-10 w-7 h-7 sm:w-8 sm:h-8 md:w-10 md:h-10 flex items-center justify-center bg-black/70 backdrop-blur-md rounded-xl border border-white/40 shadow-2xl overflow-hidden">
                      {activeBoardSkinUrl ? (
                        <img src={activeBoardSkinUrl} alt="Skin Emblem" className="w-full h-full object-cover" />
                      ) : (
                        <span className="text-xs sm:text-sm md:text-base font-black">👑</span>
                      )}
                    </div>
                  </div>

                  {/* RIGHT ARM (Blue start & stretch: Rows 6..8, Cols 9..14) */}
                  <div className={`col-span-6 row-span-3 grid grid-cols-6 grid-rows-3 border-l-2 border-black p-[1px] z-10 ${activeBoardSkinUrl ? 'bg-black/30' : 'bg-white'}`}>
                    {Array(18).fill(null).map((_, i) => {
                      const r = 6 + Math.floor(i / 6);
                      const c = 9 + (i % 6);
                      const isBlueHome = r === 7 && c <= 13;
                      const isBlueStart = r === 8 && c === 13;
                      return (
                        <div 
                          key={i} 
                          className={`relative rounded-sm border border-black/70 flex items-center justify-center ${
                            isBlueHome ? 'bg-[#0072CE]' : isBlueStart ? 'bg-[#0072CE]/70' : ''
                          }`}
                        >
                          {isBlueStart && <span className="text-[7px] md:text-[8px]">⭐</span>}
                        </div>
                      );
                    })}
                  </div>

                  {/* RED BASE (Bottom-Left: Rows 9..14, Cols 0..5) */}
                  <div className="col-span-6 row-span-6 bg-[#E60000] border-r-2 border-t-2 border-black p-1 sm:p-1.5 flex items-center justify-center relative overflow-hidden rounded-bl-xl z-10">
                    <div className="relative w-full h-full rounded-2xl overflow-hidden border-2 border-white shadow-md bg-black">
                      {activeBoardSkinUrl && (
                        <img src={activeBoardSkinUrl} alt="Red Yard" className="w-full h-full object-cover opacity-80" />
                      )}
                      <div className="absolute top-1 left-1 px-1.5 rounded bg-black/80 text-[7px] font-black text-[#E60000]">RED</div>
                      <div className="absolute inset-0 p-1.5 grid grid-cols-2 grid-rows-2 gap-1 place-items-center">
                        {[0, 1, 2, 3].map((id) => (
                          <div key={id} className="w-4 h-4 sm:w-5 sm:h-5 md:w-6 md:h-6 rounded-full bg-white/90 border-2 border-black flex items-center justify-center p-0.5 shadow">
                            <img src="/assets/pieces/ludo/token_red.jpg" alt="red token" className="w-full h-full object-contain rounded-full" />
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* BOTTOM ARM (Red home stretch & Blue track: Rows 9..14, Cols 6..8) */}
                  <div className={`col-span-3 row-span-6 grid grid-cols-3 grid-rows-6 border-t-2 border-black p-[1px] z-10 ${activeBoardSkinUrl ? 'bg-black/30' : 'bg-white'}`}>
                    {Array(18).fill(null).map((_, i) => {
                      const r = 9 + Math.floor(i / 3);
                      const c = 6 + (i % 3);
                      const isRedHome = c === 7 && r <= 13;
                      const isRedStart = r === 13 && c === 6;
                      return (
                        <div 
                          key={i} 
                          className={`relative rounded-sm border border-black/70 flex items-center justify-center ${
                            isRedHome ? 'bg-[#E60000]' : isRedStart ? 'bg-[#E60000]/70' : ''
                          }`}
                        >
                          {isRedStart && <span className="text-[7px] md:text-[8px]">⭐</span>}
                        </div>
                      );
                    })}
                  </div>

                  {/* BLUE BASE (Bottom-Right: Rows 9..14, Cols 9..14) */}
                  <div className="col-span-6 row-span-6 bg-[#0072CE] border-l-2 border-t-2 border-black p-1 sm:p-1.5 flex items-center justify-center relative overflow-hidden rounded-br-xl z-10">
                    <div className="relative w-full h-full rounded-2xl overflow-hidden border-2 border-white shadow-md bg-black">
                      {activeBoardSkinUrl && (
                        <img src={activeBoardSkinUrl} alt="Blue Yard" className="w-full h-full object-cover opacity-80" />
                      )}
                      <div className="absolute top-1 right-1 px-1.5 rounded bg-black/80 text-[7px] font-black text-[#0072CE]">BLUE</div>
                      <div className="absolute inset-0 p-1.5 grid grid-cols-2 grid-rows-2 gap-1 place-items-center">
                        {[0, 1, 2, 3].map((id) => (
                          <div key={id} className="w-4 h-4 sm:w-5 sm:h-5 md:w-6 md:h-6 rounded-full bg-white/90 border-2 border-black flex items-center justify-center p-0.5 shadow">
                            <img src="/assets/pieces/ludo/token_blue.jpg" alt="blue token" className="w-full h-full object-contain rounded-full" />
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>

                </div>
              </div>
            )}
          </div>

          {/* Active Preset Information Banner */}
          <div className={`p-4 rounded-2xl border flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs ${
            isLush ? 'bg-[#F8FAFC] border-[#E2E8F0]' : 'bg-[#080C14] border-[#1E293B]'
          }`}>
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <span className="font-bold text-sm">{activeBoardTheme.name}</span>
                <span className="px-2 py-0.5 rounded-md bg-[#22C55E]/15 text-[#22C55E] text-[10px] font-mono font-bold">
                  {activeBoardTheme.badge}
                </span>
              </div>
              <p className={isLush ? 'text-[#64748B]' : 'text-[#94A3B8]'}>
                Pieces Set: <strong className={isLush ? 'text-[#0F172A]' : 'text-white'}>{activePieces.name}</strong> • Active Skin: <strong className="text-[#22C55E]">{customBoardImage ? 'Custom Upload' : activeAvatar.name}</strong>
              </p>
            </div>

            <button
              onClick={() => {
                playSound('button');
                setIsGalleryModalOpen(true);
              }}
              className="px-3.5 py-2 rounded-xl bg-gradient-to-r from-[#22C55E]/20 to-[#00E5FF]/20 text-[#22C55E] border border-[#22C55E]/40 font-game uppercase tracking-wider flex items-center gap-1.5 hover:scale-105 transition-all text-xs"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Themes Gallery</span>
            </button>
          </div>

          {/* Sandbox Notice */}
          <div className={`p-3 rounded-2xl border flex items-center gap-2.5 text-[11px] ${
            isLush ? 'bg-[#F0FDF4] border-[#BBF7D0] text-[#166534]' : 'bg-[#0B1528] border-[#1E293B] text-[#38BDF8]'
          }`}>
            <Info className="w-4 h-4 flex-shrink-0" />
            <span>
              <strong>Real Arena Engine:</strong> This preview renders using the exact board chassis, coordinate bezels, and piece formation from the live gameplay arena.
            </span>
          </div>

        </div>

        {/* ======================================================== */}
        {/* RIGHT COLUMN: STUDIO ARSENAL & INSPECTOR (Col 5)         */}
        {/* ======================================================== */}
        <div className={`lg:col-span-5 p-5 md:p-6 rounded-3xl border shadow-md space-y-5 ${
          isLush ? 'bg-white border-[#E2E8F0]' : 'bg-[#0E1626] border-[#1E293B]'
        }`}>
          
          {/* 4 Studio Inspector Tabs */}
          <div className={`p-1 rounded-2xl grid grid-cols-4 gap-1 border ${
            isLush ? 'bg-[#F1F5F9] border-[#E2E8F0]' : 'bg-[#080C14] border-[#1E293B]'
          }`}>
            {[
              { id: 'nfts', label: 'Wallet NFTs' },
              { id: 'themes', label: 'Themes' },
              { id: 'pieces', label: 'Pieces' },
              { id: 'upload', label: 'Upload' },
            ].map((tab) => {
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => {
                    playSound('button');
                    setActiveTab(tab.id as any);
                  }}
                  className={`py-2 rounded-xl text-xs font-game uppercase tracking-wider transition-all text-center truncate px-1 ${
                    isActive
                      ? isLush ? 'bg-white text-[#0F172A] shadow-sm font-bold border border-[#E2E8F0]' : 'bg-[#1E293B] text-white shadow-sm font-bold border border-[#334155]'
                      : isLush ? 'text-[#64748B] hover:text-[#0F172A]' : 'text-[#94A3B8] hover:text-white'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          {/* TAB 1: CONNECTED WALLET NFTS & SKINS */}
          {activeTab === 'nfts' && (
            <div className="space-y-4 animate-in fade-in duration-150">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className={`text-sm font-game uppercase ${isLush ? 'text-[#0F172A]' : 'text-white'}`}>
                    Connected Wallet NFTs
                  </h3>
                  <p className={`text-[11px] ${isLush ? 'text-[#64748B]' : 'text-[#94A3B8]'}`}>
                    Click an NFT to apply its artwork as your live board skin
                  </p>
                </div>
                <button
                  onClick={() => refreshNFTs()}
                  className={`p-1.5 rounded-xl border ${isLush ? 'bg-slate-100 border-slate-200 text-slate-700' : 'bg-[#131C31] border-[#1E293B] text-[#38BDF8]'}`}
                  title="Rescan Wallet"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isScanningNFTs ? 'animate-spin text-[#22C55E]' : ''}`} />
                </button>
              </div>

              {/* Multi-Chain Sub-Filters */}
              <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none text-[10px]">
                <button
                  onClick={() => setSelectedChain('all')}
                  className={`px-2.5 py-1 rounded-xl font-bold whitespace-nowrap border ${
                    selectedChain === 'all'
                      ? 'bg-[#22C55E] text-white border-[#22C55E]'
                      : isLush ? 'bg-slate-100 border-slate-200 text-slate-700' : 'bg-[#080C14] border-[#1E293B] text-[#94A3B8]'
                  }`}
                >
                  All Chains
                </button>
                {SUPPORTED_CHAINS_INDEX.slice(0, 4).map((c) => (
                  <button
                    key={c.slug}
                    onClick={() => setSelectedChain(c.slug)}
                    className={`px-2.5 py-1 rounded-xl font-bold whitespace-nowrap flex items-center gap-1 border ${
                      selectedChain.toLowerCase() === c.slug.toLowerCase()
                        ? 'bg-[#22C55E] text-white border-[#22C55E]'
                        : isLush ? 'bg-slate-100 border-slate-200 text-slate-700' : 'bg-[#080C14] border-[#1E293B] text-[#94A3B8]'
                    }`}
                  >
                    <img src={c.logo} alt={c.name} className="w-3 h-3 rounded-full object-contain" />
                    <span>{c.name}</span>
                  </button>
                ))}
              </div>

              {/* NFTs Grid */}
              <div className="grid grid-cols-2 gap-3 max-h-[380px] overflow-y-auto pr-1">
                {allAvailableAvatars.map((av) => {
                  const isSelected = selectedAvatarId === av.id || (!selectedAvatarId && activeAvatar.id === av.id);
                  return (
                    <div
                      key={av.id}
                      onClick={() => {
                        playSound('button');
                        setSelectedAvatarId(av.id);
                        setCustomBoardImage(null);
                        setEquippedSkinUrl(av.image);
                        toast.success(`Applied ${av.name} to board preview!`);
                      }}
                      className={`p-3 rounded-2xl border-2 space-y-2 cursor-pointer transition-all hover:scale-102 ${
                        isSelected 
                          ? isLush ? 'bg-[#DCFCE7] border-[#22C55E] shadow-md' : 'bg-[#132238] border-[#38BDF8] shadow-lg' 
                          : isLush ? 'bg-[#F8FAFC] border-[#E2E8F0] hover:border-[#22C55E]/50' : 'bg-[#080E1C] border-[#1E293B] opacity-85 hover:opacity-100'
                      }`}
                    >
                      <div className="aspect-square w-full rounded-xl overflow-hidden bg-black/20 border border-black/10 relative shadow-inner">
                        <img
                          src={resolveNftImageUrl(av.image)}
                          alt={av.name}
                          className="w-full h-full object-cover"
                          onError={(e) => {
                            (e.target as HTMLImageElement).src = NFT_PLACEHOLDER_IMAGE;
                          }}
                        />
                        <div className="absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded-full bg-black/70 text-[8px] font-bold text-white border border-white/20">
                          {av.chain || 'Base'}
                        </div>
                        {isSelected && (
                          <div className="absolute top-1.5 right-1.5 w-5 h-5 rounded-full bg-[#22C55E] text-white flex items-center justify-center font-bold text-xs shadow-md">
                            ✓
                          </div>
                        )}
                      </div>
                      <div className="space-y-0.5">
                        <h4 className={`text-xs font-game truncate ${isLush ? 'text-[#0F172A]' : 'text-white'}`}>{av.name}</h4>
                        <span className="text-[10px] font-game text-[#F59E0B] block truncate">{av.collection}</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* TAB 2: OFFICIAL BOARD THEMES */}
          {activeTab === 'themes' && (
            <div className="space-y-3 animate-in fade-in duration-150 max-h-[440px] overflow-y-auto pr-1">
              {BOARD_THEMES.map((bd) => {
                const isSelected = selectedBoard === bd.id;
                return (
                  <div
                    key={bd.id}
                    onClick={() => {
                      playSound('button');
                      setSelectedBoard(bd.id);
                      if (bd.defaultPiecesId) setSelectedPieces(bd.defaultPiecesId);
                      if (bd.sampleSkinUrl && !customBoardImage) setEquippedSkinUrl(bd.sampleSkinUrl);
                      toast.success(`Loaded ${bd.name} theme!`);
                    }}
                    className={`p-3.5 rounded-2xl border-2 flex items-center justify-between cursor-pointer transition-all hover:scale-102 ${
                      isSelected 
                        ? isLush ? 'bg-[#DCFCE7] border-[#22C55E] shadow-md' : 'bg-[#132238] border-[#38BDF8] shadow-lg' 
                        : isLush ? 'bg-[#F8FAFC] border-[#E2E8F0] hover:border-[#22C55E]/50' : 'bg-[#080E1C] border-[#1E293B] opacity-85 hover:opacity-100'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      {/* Theme Palette Swatch */}
                      <div className="w-10 h-10 rounded-xl border-2 flex overflow-hidden flex-shrink-0 shadow-sm" style={{ borderColor: bd.border }}>
                        <div className="w-1/2 h-full" style={{ backgroundColor: bd.darkSquare }} />
                        <div className="w-1/2 h-full" style={{ backgroundColor: bd.lightSquare }} />
                      </div>
                      <div className="space-y-0.5">
                        <div className="flex items-center gap-2">
                          <h4 className={`text-xs font-game ${isLush ? 'text-[#0F172A]' : 'text-white'}`}>{bd.name}</h4>
                          <span className="text-[9px] font-mono px-1.5 py-0.2 rounded bg-black/10 dark:bg-white/10 text-[#22C55E] font-bold">{bd.badge}</span>
                        </div>
                        <p className={`text-[10px] line-clamp-1 ${isLush ? 'text-[#64748B]' : 'text-[#94A3B8]'}`}>{bd.desc}</p>
                      </div>
                    </div>
                    <div className={`w-6 h-6 rounded-full flex items-center justify-center ${
                      isSelected ? 'bg-[#22C55E] text-white font-bold' : 'border border-gray-400/40'
                    }`}>
                      {isSelected && <Check className="w-3.5 h-3.5" />}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* TAB 3: 3D PIECES & TOKEN SETS */}
          {activeTab === 'pieces' && (
            <div className="space-y-3 animate-in fade-in duration-150 max-h-[440px] overflow-y-auto pr-1">
              {PIECES_OPTIONS.map((pc) => {
                const isSelected = selectedPieces === pc.id;
                return (
                  <div
                    key={pc.id}
                    onClick={() => {
                      playSound('button');
                      setSelectedPieces(pc.id);
                      toast.success(`Selected ${pc.name} set!`);
                    }}
                    className={`p-3.5 rounded-2xl border-2 flex items-center justify-between cursor-pointer transition-all hover:scale-102 ${
                      isSelected 
                        ? isLush ? 'bg-[#DCFCE7] border-[#22C55E] shadow-md' : 'bg-[#132238] border-[#38BDF8] shadow-lg' 
                        : isLush ? 'bg-[#F8FAFC] border-[#E2E8F0] hover:border-[#22C55E]/50' : 'bg-[#080E1C] border-[#1E293B] opacity-85 hover:opacity-100'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-black/10 dark:bg-white/10 flex items-center justify-center flex-shrink-0 shadow-inner">
                        {pc.icon === 'gold' ? (
                          <Crown className="w-5 h-5 text-amber-500" />
                        ) : pc.icon === 'crystal' ? (
                          <Gem className="w-5 h-5 text-cyan-500" />
                        ) : pc.icon === 'pudgy' ? (
                          <Shield className="w-5 h-5 text-blue-500" />
                        ) : pc.icon === 'voxel' ? (
                          <Cpu className="w-5 h-5 text-purple-500" />
                        ) : (
                          <Layers className="w-5 h-5 text-[#22C55E]" />
                        )}
                      </div>
                      <div className="space-y-0.5">
                        <h4 className={`text-xs font-game ${isLush ? 'text-[#0F172A]' : 'text-white'}`}>{pc.name}</h4>
                        <p className={`text-[10px] ${isLush ? 'text-[#64748B]' : 'text-[#94A3B8]'}`}>{pc.desc} • {pc.colorName}</p>
                      </div>
                    </div>
                    <div className={`w-6 h-6 rounded-full flex items-center justify-center ${
                      isSelected ? 'bg-[#22C55E] text-white font-bold' : 'border border-gray-400/40'
                    }`}>
                      {isSelected && <Check className="w-3.5 h-3.5" />}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* TAB 4: CUSTOM IMAGE UPLOAD SANDBOX */}
          {activeTab === 'upload' && (
            <div className="space-y-4 animate-in fade-in duration-150">
              <div>
                <h3 className={`text-sm font-game uppercase ${isLush ? 'text-[#0F172A]' : 'text-white'}`}>
                  Custom Board Inlay Uploader
                </h3>
                <p className={`text-[11px] ${isLush ? 'text-[#64748B]' : 'text-[#94A3B8]'}`}>
                  Upload your community PFP or wallpaper to test how it looks on the live game board
                </p>
              </div>

              {/* Hidden File Input */}
              <input 
                type="file" 
                ref={fileInputRef} 
                onChange={handleImageFileUpload} 
                accept="image/png,image/jpeg,image/webp" 
                className="hidden" 
              />

              {/* Drag & Drop Upload Zone */}
              <div 
                onClick={() => fileInputRef.current?.click()}
                className={`p-6 rounded-2xl border-2 border-dashed flex flex-col items-center justify-center text-center cursor-pointer transition-all hover:scale-101 ${
                  isLush 
                    ? 'bg-[#F8FAFC] border-slate-300 hover:border-[#22C55E]' 
                    : 'bg-[#080E1C] border-[#1E293B] hover:border-[#38BDF8]'
                }`}
              >
                <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-[#22C55E] to-[#00E5FF] p-0.5 flex items-center justify-center mb-2">
                  <div className="w-full h-full bg-[#080C14] rounded-[14px] flex items-center justify-center">
                    <Upload className="w-6 h-6 text-[#22C55E]" />
                  </div>
                </div>
                <h4 className="text-xs font-game uppercase tracking-wide">Click or Drag & Drop Image</h4>
                <p className={`text-[10px] mt-1 ${isLush ? 'text-[#64748B]' : 'text-[#94A3B8]'}`}>
                  Supports PNG, JPG, WebP up to 5MB
                </p>
              </div>

              {/* Opacity Slider for Skin */}
              <div className="space-y-1.5 pt-1">
                <div className="flex items-center justify-between text-xs font-mono">
                  <span>Board Skin Opacity:</span>
                  <span className="font-bold text-[#22C55E]">{customImageOpacity}%</span>
                </div>
                <input 
                  type="range" 
                  min="20" 
                  max="100" 
                  step="5"
                  value={customImageOpacity}
                  onChange={(e) => setCustomImageOpacity(parseInt(e.target.value, 10))}
                  className="w-full h-2 bg-slate-200 dark:bg-slate-700 rounded-lg appearance-none cursor-pointer accent-[#22C55E]" 
                />
              </div>

              {/* Quick Sample Presets */}
              <div className="space-y-2 pt-2">
                <span className={`text-[10px] font-game uppercase tracking-wider block ${isLush ? 'text-[#64748B]' : 'text-[#94A3B8]'}`}>
                  Or Try Sample NFT Artworks:
                </span>
                <div className="grid grid-cols-4 gap-2">
                  {[
                    { name: 'Lil Pudgy', img: '/images/nfts/lil_pudgy.png' },
                    { name: 'CryptoPunk', img: '/images/nfts/cryptopunk.png' },
                    { name: 'Based Fella', img: '/images/nfts/based_fella.png' },
                    { name: 'NexPlay Logo', img: '/NEXPLAY_logo.jpg' },
                  ].map((s) => (
                    <button
                      key={s.name}
                      onClick={() => {
                        playSound('button');
                        setCustomBoardImage(s.img);
                        setEquippedSkinUrl(s.img);
                        toast.success(`Applied ${s.name} artwork to board!`);
                      }}
                      className="p-1 rounded-xl border border-black/10 dark:border-white/10 overflow-hidden hover:scale-105 transition-transform"
                    >
                      <img src={s.img} alt={s.name} className="w-full aspect-square object-cover rounded-lg" />
                      <span className="text-[9px] font-bold truncate block mt-0.5">{s.name}</span>
                    </button>
                  ))}
                </div>
              </div>

            </div>
          )}

          {/* Bottom Deploy CTA */}
          <div className="pt-2 border-t border-black/5 dark:border-white/5 space-y-2">
            <Button
              variant="game-green"
              size="lg"
              fullWidth
              onClick={handleDeployLoadout}
              icon={<Check className="w-5 h-5" />}
            >
              DEPLOY LOADOUT TO ARENA
            </Button>

            <button
              onClick={() => {
                setSelectedBoard('obsidian-gold');
                setSelectedPieces('cyber-metal');
                setCustomBoardImage(null);
                setEquippedSkinUrl('');
                toast.success('Reset loadout to standard preset');
              }}
              className={`w-full py-2.5 rounded-2xl border text-xs font-game uppercase tracking-wider transition-all hover:scale-102 flex items-center justify-center gap-1.5 ${
                isLush 
                  ? 'bg-white border-[#E2E8F0] text-[#64748B] hover:bg-slate-50' 
                  : 'bg-[#131C31] border-[#1E293B] text-[#94A3B8] hover:text-white'
              }`}
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset to Defaults</span>
            </button>
          </div>

        </div>

      </div>

      {/* ======================================================== */}
      {/* NFT BOARD SKINS SHOWCASE GALLERY MODAL                    */}
      {/* ======================================================== */}
      {isGalleryModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-in fade-in duration-200 select-none">
          <div className={`w-full max-w-2xl rounded-3xl p-6 space-y-5 shadow-2xl relative border max-h-[90vh] overflow-y-auto ${
            isLush ? 'bg-white border-[#E2E8F0] text-[#0F172A]' : 'bg-[#0B1120] border-[#1E293B] text-white'
          }`}>
            <div className={`flex items-center justify-between border-b pb-3 ${
              isLush ? 'border-slate-200' : 'border-[#1E293B]'
            }`}>
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-[#22C55E] to-[#00E5FF] p-0.5 flex items-center justify-center">
                  <Sparkles className="w-5 h-5 text-black" />
                </div>
                <div>
                  <h3 className={`text-base font-game uppercase tracking-wide ${isLush ? 'text-[#0F172A]' : 'text-white'}`}>
                    NFT Board Skins & Themes Gallery
                  </h3>
                  <p className={`text-[11px] ${isLush ? 'text-[#64748B]' : 'text-[#94A3B8]'}`}>
                    Showcase & test curated Web3 board themes on all 3 games
                  </p>
                </div>
              </div>
              <button
                onClick={() => setIsGalleryModalOpen(false)}
                className={`p-1.5 rounded-xl border ${isLush ? 'bg-slate-100 border-slate-200' : 'bg-[#131C31] border-[#1E293B]'}`}
              >
                ✕
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {BOARD_THEMES.map((theme) => {
                const isEquipped = selectedBoard === theme.id;
                return (
                  <div
                    key={theme.id}
                    className={`p-4 rounded-2xl border-2 space-y-3 transition-all ${
                      isEquipped
                        ? isLush ? 'bg-[#DCFCE7] border-[#22C55E]' : 'bg-[#132238] border-[#22C55E]'
                        : isLush ? 'bg-[#F8FAFC] border-[#E2E8F0]' : 'bg-[#080E1C] border-[#1E293B]'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      {theme.sampleSkinUrl ? (
                        <div className="w-12 h-12 rounded-xl overflow-hidden border border-white/20 flex-shrink-0">
                          <img src={theme.sampleSkinUrl} alt={theme.name} className="w-full h-full object-cover" />
                        </div>
                      ) : (
                        <div className="w-12 h-12 rounded-xl border-2 flex overflow-hidden flex-shrink-0" style={{ borderColor: theme.border }}>
                          <div className="w-1/2 h-full" style={{ backgroundColor: theme.darkSquare }} />
                          <div className="w-1/2 h-full" style={{ backgroundColor: theme.lightSquare }} />
                        </div>
                      )}
                      <div className="flex-1 min-w-0">
                        <h4 className={`text-xs font-game uppercase truncate ${isLush ? 'text-[#0F172A]' : 'text-white'}`}>{theme.name}</h4>
                        <span className="text-[10px] font-mono font-bold text-[#22C55E] block truncate">{theme.badge}</span>
                      </div>
                    </div>

                    <p className={`text-[11px] leading-relaxed line-clamp-2 ${isLush ? 'text-[#475569]' : 'text-[#94A3B8]'}`}>
                      {theme.desc}
                    </p>

                    <div className="grid grid-cols-2 gap-2 pt-1">
                      <button
                        onClick={() => {
                          playSound('button');
                          setSelectedBoard(theme.id);
                          if (theme.defaultPiecesId) setSelectedPieces(theme.defaultPiecesId);
                          if (theme.sampleSkinUrl) setEquippedSkinUrl(theme.sampleSkinUrl);
                          setIsGalleryModalOpen(false);
                          toast.success(`Loaded ${theme.name} in 3D Sandbox!`);
                        }}
                        className={`py-1.5 px-2 rounded-xl border text-[10px] font-game uppercase tracking-wider transition-all text-center ${
                          isLush ? 'bg-white border-[#E2E8F0] text-[#0F172A]' : 'bg-[#131C31] border-[#1E293B] text-white'
                        }`}
                      >
                        Test Preview
                      </button>

                      <button
                        onClick={() => {
                          playSound('button');
                          setSelectedBoard(theme.id);
                          if (theme.defaultPiecesId) setSelectedPieces(theme.defaultPiecesId);
                          if (theme.sampleSkinUrl) setEquippedSkinUrl(theme.sampleSkinUrl);
                          setIsGalleryModalOpen(false);
                          handleDeployLoadout();
                        }}
                        className="py-1.5 px-2 game-pill-btn game-pill-green text-[10px] font-bold shadow-sm text-center"
                      >
                        {isEquipped ? 'Equipped' : 'Equip Theme'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Multi-Chain Discovery Modal */}
      <MultiChainDiscoveryModal
        isOpen={isDiscoveryModalOpen}
        onClose={() => setIsDiscoveryModalOpen(false)}
        onSelectNFT={(nft: WalletNFTItem) => {
          setSelectedAvatarId(nft.id);
          setEquippedSkinUrl(nft.image);
          setCustomBoardImage(null);
          toast.success(`Equipped ${nft.name} on board preview!`);
        }}
        liveUser={liveUser}
      />

      {/* Sticky Action Footer when Changes are Pending */}
      {hasUnsavedChanges && (
        <div className={`fixed bottom-0 left-0 right-0 z-40 px-4 py-3 border-t shadow-2xl transition-all duration-300 pb-[calc(1rem+env(safe-area-inset-bottom))] ${
          isLush 
            ? 'bg-[#F0FDF4]/95 backdrop-blur-md border-[#BBF7D0] text-[#0F172A]' 
            : 'bg-[#0E1626]/95 backdrop-blur-md border-[#1E293B] text-white'
        }`}>
          <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <span className="w-2.5 h-2.5 rounded-full bg-[#16A34A] animate-pulse" />
              <div>
                <p className="text-xs font-game uppercase tracking-wide">
                  Unsaved Loadout Changes
                </p>
                <p className={`text-[11px] ${isLush ? 'text-[#15803D]' : 'text-[#94A3B8]'}`}>
                  Previewing in sandbox. Deploy to apply to your arena matches.
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2.5 w-full sm:w-auto">
              <button
                onClick={() => {
                  playSound('button');
                  if (deployedConfig) {
                    setSelectedBoard(deployedConfig.board);
                    setSelectedPieces(deployedConfig.pieces);
                    setEquippedSkinUrl(deployedConfig.skinUrl);
                    setCustomBoardImage(null);
                    setCustomImageOpacity(deployedConfig.opacity);
                    if (deployedConfig.avatarId) setSelectedAvatarId(deployedConfig.avatarId);
                  }
                }}
                className={`flex-1 sm:flex-none px-4 py-2 rounded-xl border text-xs font-game uppercase tracking-wider transition-colors ${
                  isLush
                    ? 'bg-white border-[#BBF7D0] text-[#15803D] hover:bg-[#DCFCE7]'
                    : 'bg-[#131C31] border-[#1E293B] text-white hover:bg-[#1E293B]'
                }`}
              >
                Reset Preview
              </button>
              <button
                onClick={handleDeployLoadout}
                className="flex-1 sm:flex-none px-5 py-2 rounded-xl bg-gradient-to-r from-[#16A34A] to-[#22C55E] text-white text-xs font-bold uppercase tracking-wider shadow-md hover:scale-[1.02] transition-transform flex items-center justify-center gap-1.5"
              >
                <Check className="w-4 h-4" />
                <span>Deploy Active Loadout</span>
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
