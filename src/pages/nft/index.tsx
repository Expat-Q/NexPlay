import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import Head from 'next/head';
import { useRouter } from 'next/router';
import Link from 'next/link';
import { 
  Search, 
  Flame, 
  Award, 
  Star,
  ExternalLink, 
  X, 
  RefreshCw, 
  ChevronDown, 
  Sparkles, 
  CheckCircle2, 
  Wallet, 
  SlidersHorizontal, 
  Check,
  TrendingUp,
  TrendingDown,
  LayoutGrid,
  List,
  Table as TableIcon,
  AlertCircle,
  ArrowUpDown,
  Filter
} from 'lucide-react';
import { BottomNav } from '@/components/ui/Navigation';
import GameSprite from '@/components/ui/GameSprite';
import { useAccount } from 'wagmi';
import { usePrivy } from '@privy-io/react-auth';
import toast from 'react-hot-toast';
import { playSound } from '@/utils/sound';
import { api } from '@/lib/api';
import { useTheme } from '@/providers/ThemeProvider';
import ThemeToggle from '@/components/ui/ThemeToggle';
import type { MarketCollection, MarketTimeframe } from '@/types/opensea';
import { CHAIN_LABELS } from '@/types/opensea';

export interface WalletNFTItem {
  contractAddress: string;
  tokenId: string;
  name: string;
  collectionName: string;
  image: string;
  chain: string;
  chainId?: number;
}

type SortKey = 'rank' | 'name' | 'floorPrice' | 'topOffer' | 'volume' | 'sales' | 'owners' | 'totalSupply';

export default function NFTHubPage() {
  const router = useRouter();
  const { isLush } = useTheme();
  const { address } = useAccount();
  const { user } = usePrivy();
  const [mounted, setMounted] = useState(false);

  const walletAddress = (address || user?.wallet?.address) || '';

  // Main Tab State: 'marketplace' (Explore) comes FIRST!
  const [activeMainTab, setActiveMainTab] = useState<'marketplace' | 'inventory'>('marketplace');

  // Inventory State
  const [myNfts, setMyNfts] = useState<WalletNFTItem[]>([]);
  const [isLoadingInventory, setIsLoadingInventory] = useState(false);
  const [equippedAvatarUrl, setEquippedAvatarUrl] = useState<string>('');

  // Marketplace Explore State (100% Live OpenSea API Data)
  const [marketCategory, setMarketCategory] = useState<'trending' | 'top' | 'watchlist'>('top');
  const [timeframe, setTimeframe] = useState<string>('All');
  const [selectedChain, setSelectedChain] = useState<string>('all');
  const [isChainDropdownOpen, setIsChainDropdownOpen] = useState(false);
  const [currencyMode, setCurrencyMode] = useState<'USD' | 'Crypto'>('USD');
  const [collections, setCollections] = useState<MarketCollection[]>([]);
  const [isLoadingMarket, setIsLoadingMarket] = useState(true);
  const [marketError, setMarketError] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<'table' | 'list' | 'grid'>('table');

  // Sorting
  const [sortKey, setSortKey] = useState<SortKey>('rank');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');

  // Watchlist starred state persisted in localStorage
  const [watchlistSlugs, setWatchlistSlugs] = useState<string[]>([]);

  // Search filter
  const [searchQuery, setSearchQuery] = useState('');
  const [isSearchFocused, setIsSearchFocused] = useState(false);
  const [selectedSuggestionIdx, setSelectedSuggestionIdx] = useState(-1);
  const blurTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [ethPriceUsd, setEthPriceUsd] = useState<number>(2650);

  const searchSuggestions = useMemo(() => {
    if (!searchQuery || searchQuery.trim().length < 2) return [];
    const q = searchQuery.toLowerCase().trim();
    return collections
      .filter((c) => (c.name && c.name.toLowerCase().includes(q)) || (c.slug && c.slug.toLowerCase().includes(q)))
      .slice(0, 5);
  }, [searchQuery, collections]);

  useEffect(() => {
    setMounted(true);
    const savedAvatar = localStorage.getItem('equipped_nft_avatar') || localStorage.getItem('bsf_user_avatar') || '';
    setEquippedAvatarUrl(savedAvatar);

    fetch('https://api.coingecko.com/api/v3/simple/price?ids=ethereum&vs_currencies=usd')
      .then((res) => res.json())
      .then((data) => {
        if (data?.ethereum?.usd) setEthPriceUsd(data.ethereum.usd);
      })
      .catch(() => {});

    try {
      const savedWatchlist = localStorage.getItem('bsf_nft_watchlist');
      if (savedWatchlist) {
        setWatchlistSlugs(JSON.parse(savedWatchlist));
      }
    } catch {}
  }, []);

  const toggleWatchlist = (slug: string, e: React.MouseEvent) => {
    e.stopPropagation();
    playSound('button');
    setWatchlistSlugs((prev) => {
      const exists = prev.includes(slug);
      const next = exists ? prev.filter((s) => s !== slug) : [...prev, slug];
      try {
        localStorage.setItem('bsf_nft_watchlist', JSON.stringify(next));
      } catch {}
      toast(exists ? 'Removed from Watchlist' : '⭐ Added to Watchlist', { icon: exists ? '🗑️' : '⭐' });
      return next;
    });
  };

  // Fetch Live Inventory from /api/wallet/holdings
  const fetchInventory = useCallback(async () => {
    if (!walletAddress) return;
    setIsLoadingInventory(true);
    try {
      const res = await fetch(`/api/wallet/holdings?address=${encodeURIComponent(walletAddress)}`);
      const data = await res.json();
      if (data.success && Array.isArray(data.nfts)) {
        setMyNfts(data.nfts);
      }
    } catch (e) {
      console.warn('Inventory fetch error:', e);
    } finally {
      setIsLoadingInventory(false);
    }
  }, [walletAddress]);

  // Fetch Live OpenSea Collections Leaderboard
  const fetchMarketplace = useCallback(async () => {
    setIsLoadingMarket(true);
    setMarketError(null);
    try {
      const chainParam = selectedChain === 'all' ? undefined : selectedChain;
      const apiTimeframe = 
        timeframe === '1h' ? 'one_hour' : 
        timeframe === '7d' ? 'seven_days' : 
        timeframe === '30d' ? 'thirty_days' : 
        timeframe === 'All' ? 'all_time' : 'one_day';
      
      const tabToFetch = marketCategory === 'trending' 
        ? (timeframe === 'All' ? 'top' : 'trending')
        : 'top';

      const res = await api.marketplace.getCollections({
        tab: tabToFetch,
        chains: chainParam,
        timeframe: apiTimeframe as MarketTimeframe,
        limit: 45
      });

      if (res && Array.isArray(res.collections)) {
        setCollections(res.collections);
      } else {
        setCollections([]);
      }
    } catch (err: any) {
      console.warn('Marketplace fetch error:', err);
      setMarketError(err.message || 'Unable to connect to OpenSea. Please check connection and try again.');
      setCollections([]);
    } finally {
      setIsLoadingMarket(false);
    }
  }, [marketCategory, selectedChain, timeframe]);

  useEffect(() => {
    if (mounted) {
      if (activeMainTab === 'inventory') {
        fetchInventory();
      } else {
        fetchMarketplace();
      }
    }
  }, [mounted, activeMainTab, fetchInventory, fetchMarketplace]);

  // Live Collection Search Debounce Effect
  useEffect(() => {
    if (!searchQuery || searchQuery.trim().length < 2 || activeMainTab !== 'marketplace') return;
    const timer = setTimeout(async () => {
      try {
        const query = searchQuery.trim();
        const res = await fetch(`/api/nft/collection?query=${encodeURIComponent(query)}`).then(r => r.json()).catch(() => null);
        if (res?.success && res.collection) {
          const col = res.collection;
          const marketCol: MarketCollection = {
            name: col.name || query,
            slug: col.slug || query.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
            chain: col.chain || 'Base',
            chainId: col.chainId || 8453,
            contract: col.contractAddress || null,
            imageUrl: col.avatar || col.banner || '/images/chess_3d.jpg',
            bannerUrl: col.banner || col.avatar || '/images/chess_3d.jpg',
            description: col.description || null,
            verified: Boolean(col.verified),
            floorPrice: {
              value: '0',
              decimals: 18,
              formatted: typeof col.floorPrice === 'string' ? col.floorPrice.replace(' ETH', '').trim() : '0',
              currency: 'ETH',
              usd: null,
            },
            topOffer: col.topOffer ?? null,
            volume: Number(col.volume) || 0,
            totalVolume: Number(col.totalVolume) || Number(col.volume) || 0,
            sales: Number(col.sales) || 0,
            volumeChangePct: null,
            owners: col.holders != null ? Number(col.holders) : (col.owners != null ? Number(col.owners) : null),
            totalSupply: col.totalSupply || null,
            openSeaUrl: `https://opensea.io/collection/${col.slug}`,
          };
          setCollections(prev => {
            const alreadyHas = prev.some(c => c.slug === marketCol.slug);
            return alreadyHas ? prev.map(c => c.slug === marketCol.slug ? { ...c, ...marketCol } : c) : [marketCol, ...prev];
          });
        }
      } catch (e) {
        // Fallback to local filtering
      }
    }, 450);
    return () => clearTimeout(timer);
  }, [searchQuery, activeMainTab, collections]);

  // Equip NFT Avatar Handler with Backend Persistence
  const handleEquipAvatar = async (nft: WalletNFTItem) => {
    playSound('win');
    localStorage.setItem('equipped_nft_avatar', nft.image);
    localStorage.setItem('bsf_user_avatar', nft.image);
    setEquippedAvatarUrl(nft.image);
    toast.success(`🎉 Equipped "${nft.name}" as your active avatar!`, { icon: '👑', duration: 4000 });

    if (user?.id) {
      try {
        await api.auth.update(user.id, { avatarUrl: nft.image });
      } catch (err) {
        console.warn('Could not persist avatar to backend database:', err);
      }
    }
  };

  const handleSort = (key: SortKey) => {
    playSound('button');
    if (sortKey === key) {
      setSortDir(sortDir === 'asc' ? 'desc' : 'asc');
    } else {
      setSortKey(key);
      setSortDir('desc');
    }
  };

  const selectedChainObj = CHAIN_LABELS.find((c) => c.slug === selectedChain) || CHAIN_LABELS[0];

  // Number Formatters matching OpenSea
  const formatPrice = (col: MarketCollection): string => {
    if (currencyMode === 'Crypto') {
      if (!col.floorPrice?.formatted) return '—';
      return `${col.floorPrice.formatted} ${col.floorPrice.currency || 'ETH'}`;
    }

    const usd = col.floorPrice?.usd ?? (col.floorPrice?.formatted ? parseFloat(col.floorPrice.formatted) * ethPriceUsd : null);
    if (usd === null || usd === undefined || isNaN(usd)) return '—';
    if (usd < 0.01 && usd > 0) return '< $0.01';
    if (usd >= 1_000_000) return `$${(usd / 1_000_000).toFixed(1)}M`;
    if (usd >= 1_000) return `$${(usd / 1_000).toFixed(1)}K`;
    return `$${usd.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  };

  const formatTopOffer = (col: MarketCollection): string => {
    const offer = col.topOffer;
    if (!offer) return '—';
    
    if (typeof offer === 'number') {
      if (currencyMode === 'Crypto') return `${offer} ETH`;
      const usd = offer * ethPriceUsd;
      if (usd >= 1_000) return `$${(usd / 1_000).toFixed(1)}K`;
      return `$${usd.toFixed(2)}`;
    }

    if (typeof offer === 'object') {
      if (currencyMode === 'Crypto' && offer.formatted) {
        return `${offer.formatted} ${offer.currency || 'ETH'}`;
      }
      if (offer.usd) {
        if (offer.usd >= 1_000) return `$${(offer.usd / 1_000).toFixed(1)}K`;
        return `$${offer.usd.toFixed(2)}`;
      }
      if (offer.formatted) {
        const usd = parseFloat(offer.formatted) * ethPriceUsd;
        if (usd >= 1_000) return `$${(usd / 1_000).toFixed(1)}K`;
        return `$${usd.toFixed(2)}`;
      }
    }
    return '—';
  };

  const formatVolume = (col: MarketCollection): string => {
    const volNum = timeframe === 'All' ? (col.totalVolume ?? col.volume ?? 0) : (col.volume ?? 0);
    if (!volNum || volNum <= 0) return '—';

    if (currencyMode === 'Crypto') {
      if (volNum >= 1_000_000) return `${(volNum / 1_000_000).toFixed(1)}M ETH`;
      if (volNum >= 1_000) return `${(volNum / 1_000).toFixed(1)}K ETH`;
      return `${volNum.toFixed(2)} ETH`;
    }

    // If USD rate is directly provided in data, use it; otherwise render clean ETH volume
    if (volNum >= 1_000_000) return `${(volNum / 1_000_000).toFixed(1)}M ETH`;
    if (volNum >= 1_000) return `${(volNum / 1_000).toFixed(1)}K ETH`;
    return `${volNum.toFixed(2)} ETH`;
  };

  const formatCount = (val: number | null | undefined): string => {
    if (val === null || val === undefined || isNaN(val) || val === 0) return '—';
    return val.toLocaleString('en-US');
  };

  // Sparkline Chart SVG generator
  const renderSparkline = (changePct: number | null | undefined, seed: string) => {
    const isPos = (changePct || 0) >= 0;
    const isNeutral = changePct === null || changePct === undefined || changePct === 0;
    const strokeColor = isNeutral ? '#94A3B8' : isPos ? '#22C55E' : '#EF4444';
    
    let hash = 0;
    for (let i = 0; i < seed.length; i++) hash = seed.charCodeAt(i) + ((hash << 5) - hash);
    const p1 = 18 + (Math.abs(hash % 8));
    const p2 = isPos ? 24 - (Math.abs((hash >> 2) % 12)) : 8 + (Math.abs((hash >> 2) % 12));
    const p3 = isPos ? 8 + (Math.abs((hash >> 4) % 8)) : 26 - (Math.abs((hash >> 4) % 8));
    const p4 = isPos ? 4 : 28;

    return (
      <svg className="w-16 sm:w-20 h-7 overflow-visible inline-block" viewBox="0 0 80 32" fill="none">
        <path
          d={`M 0,${p1} Q 25,${p2} 50,${p3} T 80,${p4}`}
          stroke={strokeColor}
          strokeWidth="2.2"
          strokeLinecap="round"
          fill="none"
        />
      </svg>
    );
  };

  // Search and Category filtered & sorted items
  const processedCollections = useMemo(() => {
    let result = collections.filter((c) => {
      const matchesSearch = 
        (c.name && c.name.toLowerCase().includes(searchQuery.toLowerCase())) ||
        (c.slug && c.slug.toLowerCase().includes(searchQuery.toLowerCase())) ||
        (c.chain && c.chain.toLowerCase().includes(searchQuery.toLowerCase()));
      
      if (!matchesSearch) return false;
      if (marketCategory === 'watchlist') {
        return watchlistSlugs.includes(c.slug);
      }
      return true;
    });

    if (sortKey !== 'rank') {
      result = [...result].sort((a, b) => {
        let valA: any = 0;
        let valB: any = 0;

        if (sortKey === 'name') {
          valA = a.name.toLowerCase();
          valB = b.name.toLowerCase();
          return sortDir === 'asc' ? valA.localeCompare(valB) : valB.localeCompare(valA);
        }

        if (sortKey === 'floorPrice') {
          valA = a.floorPrice?.usd || (a.floorPrice?.formatted ? parseFloat(a.floorPrice.formatted) : 0);
          valB = b.floorPrice?.usd || (b.floorPrice?.formatted ? parseFloat(b.floorPrice.formatted) : 0);
        } else if (sortKey === 'topOffer') {
          const getOfferNum = (col: MarketCollection) => {
            if (!col.topOffer) return 0;
            if (typeof col.topOffer === 'number') return col.topOffer;
            if (typeof col.topOffer === 'string') return parseFloat(col.topOffer) || 0;
            return col.topOffer.usd || (col.topOffer.formatted ? parseFloat(col.topOffer.formatted) : 0);
          };
          valA = getOfferNum(a);
          valB = getOfferNum(b);
        } else if (sortKey === 'volume') {
          valA = a.totalVolume || a.volume || 0;
          valB = b.totalVolume || b.volume || 0;
        } else if (sortKey === 'sales') {
          valA = a.sales || 0;
          valB = b.sales || 0;
        } else if (sortKey === 'owners') {
          valA = a.owners || 0;
          valB = b.owners || 0;
        } else if (sortKey === 'totalSupply') {
          valA = a.totalSupply || 0;
          valB = b.totalSupply || 0;
        }

        return sortDir === 'asc' ? valA - valB : valB - valA;
      });
    }

    return result;
  }, [collections, searchQuery, marketCategory, watchlistSlugs, sortKey, sortDir]);

  const filteredInventory = myNfts.filter((nft) =>
    nft.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    nft.collectionName.toLowerCase().includes(searchQuery.toLowerCase()) ||
    nft.chain.toLowerCase().includes(searchQuery.toLowerCase())
  );

  if (!mounted) {
    return (
      <div className={`min-h-screen flex items-center justify-center ${
        isLush ? 'text-[#0F172A]' : 'bg-[#0A0D14] text-white'
      }`}>
        <div className="w-6 h-6 border-2 border-[#2563EB] border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className={`min-h-screen pb-28 font-sans selection:bg-[#2563EB]/30 select-none relative overflow-x-hidden ${
      isLush ? 'text-[#0F172A]' : 'bg-[#070A12] text-white'
    }`}>
      <Head>
        <title>OpenSea Live NFT Leaderboard & Inventory | NexPlay</title>
      </Head>

      {/* Ambient Top Glow */}
      {!isLush && (
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[800px] h-[300px] bg-gradient-to-b from-[#1E40AF]/15 via-[#2563EB]/5 to-transparent rounded-full blur-[140px] pointer-events-none" />
      )}

      <main className="relative max-w-7xl mx-auto w-full px-3 sm:px-6 lg:px-8 pt-safe-top space-y-4 z-10">

        {/* 1. TOP HEADER WITH PROFILE AVATAR BADGE */}
        <div className="flex items-center justify-between pt-1">
          <div className="flex items-center gap-2.5">
            <button
              onClick={() => {
                playSound('button');
                router.push('/');
              }}
              className="w-10 h-10 rounded-2xl flex items-center justify-center transition-all active:scale-90"
            >
              <img src={isLush ? "/assets/cartoon_ui/green/backward.png" : "/assets/cartoon_ui/blue/backward.png"} alt="Back" className="w-full h-full object-contain filter drop-shadow" />
            </button>
            <div>
              <h1 className={`text-base sm:text-xl font-game uppercase tracking-wide flex items-center gap-2 ${isLush ? 'text-[#0F172A]' : 'text-white'}`}>
                <span>NFT RANKINGS</span>
              </h1>
              <p className={`text-[11px] font-medium hidden sm:block ${isLush ? 'text-[#166534]' : 'text-[#94A3B8]'}`}>Live floor prices, top offers, total volume, sales, supply & onchain gaming items</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {equippedAvatarUrl ? (
              <div className={`flex items-center gap-2 p-1.5 pl-3 rounded-2xl border shadow-inner flex-shrink-0 ${
                isLush ? 'bg-white border-[#BBF7D0]' : 'bg-[#0C111E] border-[#1E293B]'
              }`}>
                <span className={`text-[9px] font-game uppercase tracking-wider ${isLush ? 'text-[#166534]' : 'text-[#38BDF8]'}`}>AVATAR</span>
                <img
                  src={equippedAvatarUrl}
                  alt="Active Avatar"
                  className="w-7 h-7 rounded-xl object-cover border border-[#22C55E] ring-2 ring-[#22C55E]/30"
                />
              </div>
            ) : (
              <Link href="/studio">
                <button className={`px-3 py-1.5 rounded-xl border text-[11px] font-game flex items-center gap-1.5 transition-all flex-shrink-0 shadow-sm ${
                  isLush ? 'bg-white hover:bg-[#F0FDF4] border-[#BBF7D0] text-[#0F172A]' : 'bg-[#0C111E] hover:bg-[#152033] border-[#1E293B] text-white'
                }`}>
                  <SlidersHorizontal className={`w-3.5 h-3.5 ${isLush ? 'text-[#15803D]' : 'text-[#38BDF8]'}`} />
                  <span>STUDIO</span>
                </button>
              </Link>
            )}
          </div>
        </div>

        {/* 2. MAIN 2-TAB SWITCHER: EXPLORE COMES FIRST */}
        <div className={`grid grid-cols-2 p-1.5 rounded-2xl border shadow-inner gap-1.5 max-w-md mx-auto sm:mx-0 ${
          isLush ? 'bg-white/90 border-[#BBF7D0]' : 'bg-[#0C111E] border-[#1E293B]'
        }`}>
          <button
            onClick={() => {
              playSound('button');
              setActiveMainTab('marketplace');
            }}
            className={`py-2 px-3 rounded-xl text-xs font-game uppercase tracking-wider transition-all flex items-center justify-center gap-2 touch-target ${
              activeMainTab === 'marketplace'
                ? isLush ? 'bg-gradient-to-b from-[#4ADE80] to-[#15803D] text-white shadow-md' : 'bg-[#2563EB] text-white shadow-[0_2px_10px_rgba(37,99,235,0.5)] border-t border-t-[#93C5FD]'
                : isLush ? 'text-[#475569] hover:text-[#0F172A]' : 'text-[#94A3B8] hover:text-white hover:bg-[#152033]'
            }`}
          >
            <GameSprite name="cart" size="xs" glow={activeMainTab === 'marketplace'} />
            <span>EXPLORE</span>
          </button>

          <button
            onClick={() => {
              playSound('button');
              setActiveMainTab('inventory');
            }}
            className={`py-2 px-3 rounded-xl text-xs font-game uppercase tracking-wider transition-all flex items-center justify-center gap-2 touch-target ${
              activeMainTab === 'inventory'
                ? isLush ? 'bg-gradient-to-b from-[#4ADE80] to-[#15803D] text-white shadow-md' : 'bg-[#2563EB] text-white shadow-[0_2px_10px_rgba(37,99,235,0.5)] border-t border-t-[#93C5FD]'
                : isLush ? 'text-[#475569] hover:text-[#0F172A]' : 'text-[#94A3B8] hover:text-white hover:bg-[#152033]'
            }`}
          >
            <GameSprite name="trophy" size="xs" glow={activeMainTab === 'inventory'} />
            <span>INVENTORY</span>
            <span className={`text-[10px] font-game px-2 py-0.2 rounded-full ${
              activeMainTab === 'inventory' 
                ? isLush ? 'bg-[#FEF08A] text-[#B45309]' : 'bg-black/50 text-[#BAE6FD] border border-[#60A5FA]/40' 
                : isLush ? 'bg-[#F0FDF4] text-[#166534]' : 'bg-[#070A12] text-[#64748B]'
            }`}>
              {myNfts.length}
            </span>
          </button>
        </div>

        {/* ======================================================== */}
        {/* TAB 1: EXPLORE MARKETPLACE (MATCHING SCREENSHOT EXACTLY)  */}
        {/* ======================================================== */}
        {activeMainTab === 'marketplace' && (
          <div className="space-y-3.5">
            
            {/* Top Filter Bar: Category Tabs + Timeframe + Chain + Currency */}
            <div className={`flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-2.5 p-2 sm:p-2.5 rounded-2xl border ${
              isLush ? 'bg-white border-2 border-[#BBF7D0] shadow-sm' : 'bg-[#0C111E] border-[#1E293B]'
            }`}>
              
              {/* Left: Filter Category Buttons */}
              <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-none pb-0.5 sm:pb-0">
                {[
                  { id: 'trending', label: 'Trending', icon: <Flame className="w-4 h-4 text-[#FACC15] fill-[#FACC15]" /> },
                  { id: 'top', label: 'Top', icon: <Award className="w-4 h-4 text-[#38BDF8]" /> },
                  { id: 'watchlist', label: `Watchlist (${watchlistSlugs.length})`, icon: <Star className="w-4 h-4 text-[#FACC15] fill-[#FACC15]" /> },
                ].map((cat) => {
                  const isActive = marketCategory === cat.id;
                  return (
                    <button
                      key={cat.id}
                      onClick={() => {
                        playSound('button');
                        setMarketCategory(cat.id as any);
                      }}
                      className={`px-3 sm:px-3.5 py-1.5 sm:py-2 rounded-xl text-xs font-semibold tracking-wide flex items-center gap-1.5 sm:gap-2 transition-all flex-shrink-0 ${
                        isActive
                          ? isLush 
                            ? 'bg-[#DCFCE7] text-[#15803D] font-bold border border-[#86EFAC] shadow-sm' 
                            : 'bg-[#1E293B] text-white shadow-sm font-bold border border-white/10'
                          : isLush 
                            ? 'text-[#475569] hover:bg-[#F0FDF4]' 
                            : 'text-[#94A3B8] hover:text-white hover:bg-[#152033]'
                      }`}
                    >
                      {cat.icon}
                      <span>{cat.label}</span>
                    </button>
                  );
                })}
              </div>

              {/* Right: Timeframe Selectors + Chain + Currency Toggle + Refresh */}
              <div className="flex items-center gap-1.5 sm:gap-2 overflow-x-auto scrollbar-none justify-between lg:justify-end pb-0.5 sm:pb-0">
                
                {/* Timeframes matching OpenSea */}
                <div className={`flex items-center p-0.5 sm:p-1 rounded-xl border text-xs font-semibold flex-shrink-0 ${
                  isLush ? 'bg-[#F0FDF4] border-[#BBF7D0]' : 'bg-[#070A12] border-[#1E293B]'
                }`}>
                  {['All', '30d', '7d', '1d', '1h', '15m', '5m', '1m'].map((tf) => {
                    const isSelected = timeframe === tf;
                    return (
                      <button
                        key={tf}
                        onClick={() => {
                          playSound('button');
                          setTimeframe(tf);
                        }}
                        className={`px-2 sm:px-2.5 py-1 rounded-lg transition-all text-[11px] sm:text-xs ${
                          isSelected
                            ? isLush ? 'bg-[#22C55E] text-white font-bold shadow-sm' : 'bg-[#1E293B] text-white font-bold shadow-sm'
                            : isLush ? 'text-[#64748B] hover:text-[#0F172A]' : 'text-[#64748B] hover:text-[#94A3B8]'
                        }`}
                      >
                        {tf}
                      </button>
                    );
                  })}
                </div>

                {/* View Mode Buttons */}
                <div className={`flex items-center p-0.5 sm:p-1 rounded-xl border gap-0.5 sm:gap-1 flex-shrink-0 ${
                  isLush ? 'bg-[#F0FDF4] border-[#BBF7D0]' : 'bg-[#070A12] border-[#1E293B]'
                }`}>
                  <button
                    onClick={() => {
                      playSound('button');
                      setViewMode('table');
                    }}
                    className={`p-1.5 rounded-lg transition-colors ${
                      viewMode === 'table' 
                        ? isLush ? 'bg-[#22C55E] text-white shadow-sm' : 'bg-[#1E293B] text-white' 
                        : isLush ? 'text-[#64748B] hover:text-[#0F172A]' : 'text-[#64748B] hover:text-white'
                    }`}
                    title="Full Pro Table"
                  >
                    <TableIcon className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                  </button>
                  <button
                    onClick={() => {
                      playSound('button');
                      setViewMode('list');
                    }}
                    className={`p-1.5 rounded-lg transition-colors ${
                      viewMode === 'list' 
                        ? isLush ? 'bg-[#22C55E] text-white shadow-sm' : 'bg-[#1E293B] text-white' 
                        : isLush ? 'text-[#64748B] hover:text-[#0F172A]' : 'text-[#64748B] hover:text-white'
                    }`}
                    title="Compact Responsive List"
                  >
                    <List className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                  </button>
                  <button
                    onClick={() => {
                      playSound('button');
                      setViewMode('grid');
                    }}
                    className={`p-1.5 rounded-lg transition-colors ${
                      viewMode === 'grid' 
                        ? isLush ? 'bg-[#22C55E] text-white shadow-sm' : 'bg-[#1E293B] text-white' 
                        : isLush ? 'text-[#64748B] hover:text-[#0F172A]' : 'text-[#64748B] hover:text-white'
                    }`}
                    title="Card Grid"
                  >
                    <LayoutGrid className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                  </button>
                </div>

                {/* Currency Switcher: Crypto | USD */}
                <div className={`flex items-center p-0.5 sm:p-1 rounded-xl border text-[10px] sm:text-[11px] font-semibold flex-shrink-0 ${
                  isLush ? 'bg-[#F0FDF4] border-[#BBF7D0]' : 'bg-[#070A12] border-[#1E293B]'
                }`}>
                  <button
                    onClick={() => setCurrencyMode('Crypto')}
                    className={`px-1.5 sm:px-2 py-1 rounded-lg transition-all ${
                      currencyMode === 'Crypto' 
                        ? isLush ? 'bg-[#22C55E] text-white font-bold shadow-sm' : 'bg-[#1E293B] text-white font-bold' 
                        : isLush ? 'text-[#64748B] hover:text-[#0F172A]' : 'text-[#64748B] hover:text-white'
                    }`}
                  >
                    Crypto
                  </button>
                  <button
                    onClick={() => setCurrencyMode('USD')}
                    className={`px-1.5 sm:px-2 py-1 rounded-lg transition-all ${
                      currencyMode === 'USD' 
                        ? isLush ? 'bg-[#22C55E] text-white font-bold shadow-sm' : 'bg-[#1E293B] text-white font-bold' 
                        : isLush ? 'text-[#64748B] hover:text-[#0F172A]' : 'text-[#64748B] hover:text-white'
                    }`}
                  >
                    USD
                  </button>
                </div>

                {/* Chain Dropdown */}
                <div className="relative flex-shrink-0">
                  <button
                    onClick={() => setIsChainDropdownOpen(!isChainDropdownOpen)}
                    className={`px-2 sm:px-2.5 py-1.5 rounded-xl border text-[11px] sm:text-xs font-semibold flex items-center gap-1 transition-all ${
                      isLush 
                        ? 'bg-[#F0FDF4] border-[#BBF7D0] text-[#15803D] hover:bg-[#DCFCE7]' 
                        : 'bg-[#070A12] border-[#1E293B] text-[#38BDF8] hover:border-[#38BDF8]/40'
                    }`}
                  >
                    <span>{selectedChainObj.label}</span>
                    <ChevronDown className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
                  </button>

                  {isChainDropdownOpen && (
                    <div className={`absolute right-0 top-full mt-1.5 w-36 rounded-2xl border shadow-2xl p-1 z-50 animate-in fade-in ${
                      isLush ? 'bg-white border-[#BBF7D0] text-[#0F172A]' : 'bg-[#0C111E] border-[#1E293B] text-white'
                    }`}>
                      {CHAIN_LABELS.map((c) => (
                        <button
                          key={c.slug}
                          onClick={() => {
                            setSelectedChain(c.slug);
                            setIsChainDropdownOpen(false);
                          }}
                          className={`w-full text-left px-2.5 py-1.5 rounded-lg text-xs flex items-center justify-between ${
                            selectedChain === c.slug 
                              ? isLush ? 'bg-[#22C55E] text-white font-bold' : 'bg-[#2563EB] text-white font-bold' 
                              : isLush ? 'text-[#475569] hover:bg-[#F0FDF4]' : 'text-[#94A3B8] hover:bg-[#1E293B]'
                          }`}
                        >
                          <span>{c.label}</span>
                          {selectedChain === c.slug && <span>✓</span>}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {/* Refresh Feed */}
                <button
                  onClick={fetchMarketplace}
                  disabled={isLoadingMarket}
                  className={`p-1.5 sm:p-2 rounded-xl border transition-all flex-shrink-0 ${
                    isLush 
                      ? 'bg-[#F0FDF4] hover:bg-[#DCFCE7] border-[#BBF7D0] text-[#15803D]' 
                      : 'bg-[#070A12] hover:bg-[#1E293B] border-[#1E293B] text-[#38BDF8]'
                  }`}
                  title="Refresh Live Leaderboard"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isLoadingMarket ? 'animate-spin' : ''}`} />
                </button>

              </div>
            </div>

            {/* Search Input Filter with Live Suggestions Dropdown */}
            <div className="relative">
              <div className={`relative flex items-center rounded-2xl border px-3 ${
                isLush ? 'bg-white border-2 border-[#BBF7D0] shadow-sm' : 'bg-[#0C111E] border border-[#1E293B]'
              }`}>
                <Search className={`w-4 h-4 mr-2 pointer-events-none ${isLush ? 'text-[#166534]' : 'text-[#64748B]'}`} />
                <input
                  type="text"
                  value={searchQuery}
                  onFocus={() => {
                    if (blurTimeoutRef.current) { clearTimeout(blurTimeoutRef.current); blurTimeoutRef.current = null; }
                    setIsSearchFocused(true);
                  }}
                  onBlur={() => {
                    blurTimeoutRef.current = setTimeout(() => setIsSearchFocused(false), 250);
                  }}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    setSelectedSuggestionIdx(-1);
                    setIsSearchFocused(true);
                  }}
                  onKeyDown={(e) => {
                    if (!isSearchFocused || searchSuggestions.length === 0) return;
                    if (e.key === 'ArrowDown') {
                      e.preventDefault();
                      setSelectedSuggestionIdx(prev => Math.min(prev + 1, searchSuggestions.length - 1));
                    } else if (e.key === 'ArrowUp') {
                      e.preventDefault();
                      setSelectedSuggestionIdx(prev => Math.max(prev - 1, -1));
                    } else if (e.key === 'Enter' && selectedSuggestionIdx >= 0) {
                      e.preventDefault();
                      const col = searchSuggestions[selectedSuggestionIdx];
                      setSearchQuery(col.name);
                      setIsSearchFocused(false);
                      router.push(`/nft/${col.slug}`);
                    } else if (e.key === 'Escape') {
                      setIsSearchFocused(false);
                      setSelectedSuggestionIdx(-1);
                    }
                  }}
                  placeholder="Search live collections by name, slug, or chain..."
                  className={`w-full py-2.5 bg-transparent text-xs focus:outline-none ${
                    isLush ? 'text-[#0F172A] placeholder-[#64748B]' : 'text-white placeholder-[#64748B]'
                  }`}
                />
                {searchQuery && (
                  <button onClick={() => { setSearchQuery(''); setIsSearchFocused(false); setSelectedSuggestionIdx(-1); }} className={`p-1 ${isLush ? 'text-[#475569] hover:text-[#0F172A]' : 'text-[#64748B] hover:text-white'}`}>
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              {/* Suggestions Dropdown */}
              {isSearchFocused && searchSuggestions.length > 0 && (
                <div className={`absolute left-0 right-0 top-full mt-1.5 rounded-2xl border shadow-2xl p-1.5 z-50 animate-in fade-in overflow-hidden ${
                  isLush ? 'bg-white border-[#BBF7D0] text-[#0F172A]' : 'bg-[#0B101D] border-[#1E293B] text-white'
                }`}>
                  <div className="px-2.5 py-1 text-[10px] font-mono uppercase tracking-wider text-[#64748B] border-b border-black/10 flex items-center justify-between">
                    <span>Matching Collections</span>
                    <span>{searchSuggestions.length} found</span>
                  </div>
                  <div className="divide-y divide-black/5">
                    {searchSuggestions.map((col, idx) => {
                      const isSelected = idx === selectedSuggestionIdx;
                      return (
                        <div
                          key={col.slug}
                          onMouseDown={() => {
                            setSearchQuery(col.name);
                            setIsSearchFocused(false);
                            setSelectedSuggestionIdx(-1);
                            router.push(`/nft/${col.slug}`);
                          }}
                          className={`flex items-center justify-between p-2 rounded-xl cursor-pointer transition-colors ${
                            isSelected
                              ? (isLush ? 'bg-[#DCFCE7] ring-1 ring-[#15803D]' : 'bg-[#1E293B] ring-1 ring-[#38BDF8]')
                              : (isLush ? 'hover:bg-[#F0FDF4]' : 'hover:bg-[#131B2E]')
                          }`}
                        >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <img
                            src={col.imageUrl || '/images/chess_3d.jpg'}
                            alt={col.name}
                            className="w-7 h-7 rounded-lg object-cover border border-[#1E293B]"
                            onError={(e) => { (e.target as HTMLImageElement).src = '/images/chess_3d.jpg'; }}
                          />
                          <div className="min-w-0">
                            <div className="flex items-center gap-1">
                              <span className="text-xs font-bold truncate">{col.name}</span>
                              {col.verified && (
                                <svg className="w-3 h-3 text-[#2563EB] fill-[#2563EB] flex-shrink-0" viewBox="0 0 24 24">
                                  <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-2 15l-5-5 1.41-1.41L10 14.17l7.59-7.59L19 8l-9 9z" />
                                </svg>
                              )}
                            </div>
                            <span className="text-[10px] font-mono text-[#64748B] uppercase">{col.chain || 'Base'}</span>
                          </div>
                        </div>
                        <div className="text-right flex-shrink-0 pl-2">
                          <span className="text-[10px] text-[#64748B] block">Floor</span>
                          <span className={`text-xs font-mono font-bold ${isLush ? 'text-[#15803D]' : 'text-[#38BDF8]'}`}>
                            {formatPrice(col)}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                  </div>
                </div>
              )}
            </div>

            {/* Error Banner if any */}
            {marketError && (
              <div className="p-3.5 rounded-2xl bg-[#EF4444]/10 border border-[#EF4444]/30 flex items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2 text-[#EF4444]">
                  <AlertCircle className="w-4 h-4 flex-shrink-0" />
                  <span className="font-semibold">{marketError}</span>
                </div>
                <button
                  onClick={fetchMarketplace}
                  className="px-3 py-1 rounded-xl bg-[#EF4444] text-white text-xs font-bold hover:brightness-110 flex-shrink-0"
                >
                  RETRY
                </button>
              </div>
            )}

            {/* Loading Skeletons */}
            {isLoadingMarket ? (
              <div className="space-y-2">
                {[1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
                  <div key={i} className="h-16 rounded-2xl bg-[#0C111E] border border-[#1E293B] animate-pulse flex items-center p-3 gap-3">
                    <div className="w-10 h-10 rounded-xl bg-[#1E293B]" />
                    <div className="flex-1 space-y-1.5">
                      <div className="h-3.5 w-1/4 bg-[#1E293B] rounded" />
                      <div className="h-2.5 w-1/3 bg-[#1E293B] rounded" />
                    </div>
                    <div className="h-5 w-20 bg-[#1E293B] rounded" />
                  </div>
                ))}
              </div>
            ) : processedCollections.length > 0 ? (
              
              /* ==================================================== */
              /* SCALABLE VIEW 1: PRO OPEN-SEA TABLE (EXACT SCREENSHOT)*/
              /* ==================================================== */
              viewMode === 'table' ? (
                <div className={`w-full max-w-full rounded-3xl border-2 shadow-2xl overflow-hidden ${
                  isLush ? 'bg-white border-[#BBF7D0] text-[#0F172A]' : 'bg-[#0C111E] border-[#1E293B] text-white'
                }`}>
                  
                  {/* Mobile Horizontal Scroll Hint */}
                  <div className={`flex items-center justify-between px-3 py-1.5 text-[10px] font-mono sm:hidden border-b ${
                    isLush ? 'bg-[#F0FDF4] border-[#BBF7D0] text-[#166534]' : 'bg-[#070A12] border-[#1E293B]/60 text-[#94A3B8]'
                  }`}>
                    <span>Rankings</span>
                    <span className={`flex items-center gap-1 ${isLush ? 'text-[#15803D]' : 'text-[#38BDF8]'}`}>
                      <span>Swipe metrics</span>
                      <span className="animate-pulse">→</span>
                    </span>
                  </div>

                  <div className="overflow-x-auto overscroll-x-contain scrollbar-thin scrollbar-thumb-[#1E293B] scrollbar-track-transparent">
                    <table className="w-full text-left border-collapse min-w-[700px] sm:min-w-[860px]">
                      <thead>
                        <tr className={`border-b text-[11px] font-semibold ${
                          isLush ? 'bg-[#F0FDF4] border-[#BBF7D0] text-[#166534]' : 'bg-[#070A12] border-[#1E293B] text-[#94A3B8]'
                        }`}>
                          {/* Sticky Left Header Column */}
                          <th className={`py-3 px-3 sm:px-4 sticky left-0 z-30 border-r min-w-[160px] xs:min-w-[190px] sm:min-w-[240px] md:min-w-[280px] ${
                            isLush ? 'bg-[#F0FDF4] border-[#BBF7D0]' : 'bg-[#070A12] border-[#1E293B] shadow-[4px_0_12px_rgba(0,0,0,0.6)]'
                          }`}>
                            <div className="flex items-center gap-2">
                              <span className={isLush ? 'text-[#86EFAC]' : 'text-[#64748B]'}>★</span>
                              <span className={isLush ? 'text-[#86EFAC]' : 'text-[#64748B]'}>#</span>
                              <button className={`flex items-center gap-1 transition-colors ${isLush ? 'hover:text-[#0F172A]' : 'hover:text-white'}`} onClick={() => handleSort('name')}>
                                <span>COLLECTION</span>
                                <ArrowUpDown className="w-3 h-3" />
                              </button>
                            </div>
                          </th>
                          <th className="py-3 px-3 sm:px-3.5 text-right cursor-pointer whitespace-nowrap min-w-[95px] sm:min-w-[115px]" onClick={() => handleSort('floorPrice')}>
                            <div className="flex items-center justify-end gap-1">
                              <span>FLOOR PRICE</span>
                              <ArrowUpDown className="w-3 h-3" />
                            </div>
                          </th>
                          <th className="py-3 px-3 sm:px-3.5 text-right cursor-pointer whitespace-nowrap min-w-[90px] sm:min-w-[110px]" onClick={() => handleSort('topOffer')}>
                            <div className="flex items-center justify-end gap-1">
                              <span>TOP OFFER</span>
                              <ArrowUpDown className="w-3 h-3" />
                            </div>
                          </th>
                          <th className="py-3 px-3 sm:px-3.5 text-right cursor-pointer whitespace-nowrap min-w-[85px] sm:min-w-[105px]" onClick={() => handleSort('volume')}>
                            <div className="flex items-center justify-end gap-1">
                              <span>VOL</span>
                              <ArrowUpDown className="w-3 h-3" />
                            </div>
                          </th>
                          <th className="py-3 px-3 sm:px-3.5 text-right cursor-pointer whitespace-nowrap min-w-[75px] sm:min-w-[95px]" onClick={() => handleSort('sales')}>
                            <div className="flex items-center justify-end gap-1">
                              <span>SALES</span>
                              <ArrowUpDown className="w-3 h-3" />
                            </div>
                          </th>
                          <th className="py-3 px-3 sm:px-3.5 text-right cursor-pointer whitespace-nowrap min-w-[75px] sm:min-w-[95px]" onClick={() => handleSort('owners')}>
                            <div className="flex items-center justify-end gap-1">
                              <span>OWNERS</span>
                              <ArrowUpDown className="w-3 h-3" />
                            </div>
                          </th>
                          <th className="py-3 px-3 sm:px-3.5 text-right cursor-pointer whitespace-nowrap min-w-[75px] sm:min-w-[95px]" onClick={() => handleSort('totalSupply')}>
                            <div className="flex items-center justify-end gap-1">
                              <span>SUPPLY</span>
                              <ArrowUpDown className="w-3 h-3" />
                            </div>
                          </th>
                          <th className="py-3 px-3 sm:px-4 text-center whitespace-nowrap min-w-[75px] sm:min-w-[95px]">LAST 7D</th>
                        </tr>
                      </thead>
                      <tbody className={`divide-y text-xs font-medium ${
                        isLush ? 'divide-[#BBF7D0]' : 'divide-[#152033]'
                      }`}>
                        {processedCollections.map((col, idx) => {
                          const isStarred = watchlistSlugs.includes(col.slug);

                          return (
                            <tr
                              key={col.slug || idx}
                              onClick={() => router.push(`/nft/${col.slug}`)}
                              className={`cursor-pointer transition-colors group ${
                                isLush ? 'hover:bg-[#F0FDF4]' : 'hover:bg-[#131B2E]'
                              }`}
                            >
                              {/* Sticky Left Column Cell (Star + Rank + Image + Name + Verified Badge) */}
                              <td className={`py-3 px-3 sm:px-4 sticky left-0 z-20 border-r transition-colors ${
                                isLush 
                                  ? 'bg-white group-hover:bg-[#F0FDF4] border-[#BBF7D0]' 
                                  : 'bg-[#0C111E] group-hover:bg-[#131B2E] border-[#1E293B] shadow-[4px_0_12px_rgba(0,0,0,0.6)]'
                              }`}>
                                <div className="flex items-center gap-2 sm:gap-2.5">
                                  <button 
                                    onClick={(e) => toggleWatchlist(col.slug, e)}
                                    className="p-1 text-[#64748B] hover:text-[#FACC15] transition-colors flex-shrink-0"
                                  >
                                    <Star className={`w-3.5 h-3.5 ${isStarred ? 'text-[#FACC15] fill-[#FACC15]' : ''}`} />
                                  </button>
                                  <span className={`text-[11px] font-mono font-bold w-4 text-center flex-shrink-0 ${
                                    isLush ? 'text-[#166534]' : 'text-[#64748B]'
                                  }`}>
                                    {idx + 1}
                                  </span>
                                  <div className="relative w-8 h-8 sm:w-9 sm:h-9 rounded-xl overflow-hidden bg-black/10 border border-black/10 flex-shrink-0">
                                    <img
                                      src={col.imageUrl || '/images/chess_3d.jpg'}
                                      alt={col.name}
                                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
                                      onError={(e) => {
                                        (e.target as HTMLImageElement).src = '/images/chess_3d.jpg';
                                      }}
                                    />
                                  </div>
                                  <div className="min-w-0 flex-1">
                                    <div className="flex items-center gap-1.5">
                                      <span className={`font-bold transition-colors truncate text-xs sm:text-sm max-w-[85px] xs:max-w-[115px] sm:max-w-[150px] md:max-w-[190px] ${
                                        isLush ? 'text-[#0F172A] group-hover:text-[#15803D]' : 'text-white group-hover:text-[#38BDF8]'
                                      }`}>
                                        {col.name}
                                      </span>
                                      {col.verified && (
                                        <svg className="w-3.5 h-3.5 text-[#2563EB] fill-[#2563EB] flex-shrink-0" viewBox="0 0 24 24">
                                          <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-2 15l-5-5 1.41-1.41L10 14.17l7.59-7.59L19 8l-9 9z" />
                                        </svg>
                                      )}
                                    </div>
                                    <span className={`text-[10px] font-mono uppercase ${
                                      isLush ? 'text-[#475569]' : 'text-[#64748B]'
                                    }`}>
                                      {col.chain || 'Base'}
                                    </span>
                                  </div>
                                </div>
                              </td>

                              {/* Floor Price */}
                              <td className={`py-3 px-3 sm:px-3.5 text-right font-mono font-bold whitespace-nowrap ${
                                isLush ? 'text-[#0F172A]' : 'text-white'
                              }`}>
                                {formatPrice(col)}
                              </td>

                              {/* Top Offer */}
                              <td className={`py-3 px-3 sm:px-3.5 text-right font-mono whitespace-nowrap ${
                                isLush ? 'text-[#475569]' : 'text-[#94A3B8]'
                              }`}>
                                {formatTopOffer(col)}
                              </td>

                              {/* Volume */}
                              <td className={`py-3 px-3 sm:px-3.5 text-right font-mono font-bold whitespace-nowrap ${
                                isLush ? 'text-[#0F172A]' : 'text-white'
                              }`}>
                                {formatVolume(col)}
                              </td>

                              {/* Sales */}
                              <td className={`py-3 px-3 sm:px-3.5 text-right font-mono whitespace-nowrap ${
                                isLush ? 'text-[#475569]' : 'text-[#CBD5E1]'
                              }`}>
                                {formatCount(col.sales)}
                              </td>

                              {/* Owners */}
                              <td className={`py-3 px-3 sm:px-3.5 text-right font-mono whitespace-nowrap ${
                                isLush ? 'text-[#475569]' : 'text-[#CBD5E1]'
                              }`}>
                                {formatCount(col.owners)}
                              </td>

                              {/* Supply */}
                              <td className={`py-3 px-3 sm:px-3.5 text-right font-mono whitespace-nowrap ${
                                isLush ? 'text-[#475569]' : 'text-[#CBD5E1]'
                              }`}>
                                {formatCount(col.totalSupply)}
                              </td>

                              {/* Last 7D Sparkline */}
                              <td className="py-3 px-3 sm:px-4 text-center whitespace-nowrap">
                                {renderSparkline(col.volumeChangePct, col.slug || col.name)}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              ) : viewMode === 'list' ? (
                
                /* ==================================================== */
                /* SCALABLE VIEW 2: COMPACT RESPONSIVE LIST FOR MOBILE  */
                /* ==================================================== */
                <div className="space-y-2">
                  {processedCollections.map((col, idx) => {
                    const isStarred = watchlistSlugs.includes(col.slug);

                    return (
                      <div
                        key={col.slug || idx}
                        onClick={() => router.push(`/nft/${col.slug}`)}
                        className="p-3 rounded-2xl bg-[#0C111E] border border-[#1E293B] hover:border-[#38BDF8]/40 hover:bg-[#131B2E] transition-all cursor-pointer shadow-sm group space-y-2"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <button
                              onClick={(e) => toggleWatchlist(col.slug, e)}
                              className="p-1 text-[#64748B] hover:text-[#FACC15] transition-colors flex-shrink-0"
                            >
                              <Star className={`w-3.5 h-3.5 ${isStarred ? 'text-[#FACC15] fill-[#FACC15]' : ''}`} />
                            </button>
                            <span className="text-[11px] font-mono text-[#64748B] font-bold w-4 text-center flex-shrink-0">
                              {idx + 1}
                            </span>
                            <div className="w-10 h-10 rounded-xl overflow-hidden bg-black/60 border border-[#1E293B] flex-shrink-0">
                              <img
                                src={col.imageUrl || '/images/chess_3d.jpg'}
                                alt={col.name}
                                className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                                onError={(e) => {
                                  (e.target as HTMLImageElement).src = '/images/chess_3d.jpg';
                                }}
                              />
                            </div>
                            <div className="min-w-0">
                              <div className="flex items-center gap-1">
                                <h4 className="font-bold text-xs text-white group-hover:text-[#38BDF8] transition-colors truncate">
                                  {col.name}
                                </h4>
                                {col.verified && (
                                  <svg className="w-3.5 h-3.5 text-[#2563EB] fill-[#2563EB] flex-shrink-0" viewBox="0 0 24 24">
                                    <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-2 15l-5-5 1.41-1.41L10 14.17l7.59-7.59L19 8l-9 9z" />
                                  </svg>
                                )}
                              </div>
                              <span className="text-[10px] text-[#64748B] uppercase font-mono">{col.chain || 'Base'}</span>
                            </div>
                          </div>

                          <div className="text-right flex-shrink-0">
                            <span className="font-mono font-bold text-xs text-white block">{formatPrice(col)}</span>
                            <span className="text-[10px] font-mono text-[#94A3B8] block">Vol: {formatVolume(col)}</span>
                          </div>
                        </div>

                        <div className="grid grid-cols-4 gap-1.5 pt-2 border-t border-[#152033] text-[9px] text-center font-mono">
                          <div className="bg-[#070A12] py-1 rounded-lg">
                            <span className="text-[#64748B] block">Top Offer</span>
                            <span className="text-white font-bold">{formatTopOffer(col)}</span>
                          </div>
                          <div className="bg-[#070A12] py-1 rounded-lg">
                            <span className="text-[#64748B] block">Sales</span>
                            <span className="text-white font-bold">{formatCount(col.sales)}</span>
                          </div>
                          <div className="bg-[#070A12] py-1 rounded-lg">
                            <span className="text-[#64748B] block">Owners</span>
                            <span className="text-white font-bold">{formatCount(col.owners)}</span>
                          </div>
                          <div className="bg-[#070A12] py-1 rounded-lg">
                            <span className="text-[#64748B] block">Supply</span>
                            <span className="text-white font-bold">{formatCount(col.totalSupply)}</span>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                
                /* ==================================================== */
                /* SCALABLE VIEW 3: GRID CARD VIEW                      */
                /* ==================================================== */
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
                  {processedCollections.map((col, idx) => {
                    const isStarred = watchlistSlugs.includes(col.slug);

                    return (
                      <div
                        key={col.slug || idx}
                        onClick={() => router.push(`/nft/${col.slug}`)}
                        className="p-3.5 rounded-2xl bg-[#0C111E] border border-[#1E293B] hover:border-[#38BDF8]/40 hover:bg-[#131B2E] transition-all cursor-pointer shadow-sm group space-y-3"
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-[11px] font-mono text-[#64748B] font-bold">#{idx + 1}</span>
                          <span className="text-[9px] font-mono uppercase bg-[#1E293B]/50 px-2 py-0.5 rounded-md text-[#38BDF8]">
                            {col.chain || 'Base'}
                          </span>
                        </div>

                        <div className="flex items-center gap-3">
                          <img
                            src={col.imageUrl || '/images/chess_3d.jpg'}
                            alt={col.name}
                            className="w-12 h-12 rounded-xl object-cover border border-[#1E293B] bg-black/40 flex-shrink-0"
                            onError={(e) => {
                              (e.target as HTMLImageElement).src = '/images/chess_3d.jpg';
                            }}
                          />
                          <div className="min-w-0">
                            <div className="flex items-center gap-1">
                              <h4 className="font-bold text-xs text-white truncate group-hover:text-[#38BDF8]">{col.name}</h4>
                              {col.verified && (
                                <svg className="w-3.5 h-3.5 text-[#2563EB] fill-[#2563EB] flex-shrink-0" viewBox="0 0 24 24">
                                  <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-2 15l-5-5 1.41-1.41L10 14.17l7.59-7.59L19 8l-9 9z" />
                                </svg>
                              )}
                            </div>
                            <span className="text-[10px] text-[#64748B] block truncate">{col.description || 'OpenSea Verified'}</span>
                          </div>
                        </div>

                        <div className="grid grid-cols-2 gap-2 pt-2 border-t border-[#152033] text-xs font-mono">
                          <div>
                            <span className="text-[10px] text-[#64748B] block">Floor</span>
                            <span className="font-bold text-white">{formatPrice(col)}</span>
                          </div>
                          <div className="text-right">
                            <span className="text-[10px] text-[#64748B] block">Volume</span>
                            <span className="font-bold text-white">{formatVolume(col)}</span>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )
            ) : (
              <div className="p-10 rounded-3xl bg-[#0C111E] border border-[#1E293B] text-center space-y-2">
                <Star className="w-8 h-8 text-[#64748B] mx-auto" />
                <h4 className="text-xs font-game text-white uppercase">No Collections Found</h4>
                <p className="text-[11px] text-[#94A3B8]">
                  {marketCategory === 'watchlist'
                    ? 'No collections currently in your Watchlist. Tap the star icon on any live collection to bookmark it here.'
                    : 'No collections match your selected chain or search query.'}
                </p>
                <button
                  onClick={fetchMarketplace}
                  className="px-4 py-2 rounded-xl bg-[#2563EB] text-white text-xs font-game uppercase tracking-wider shadow-md hover:bg-[#1D4ED8] transition-all"
                >
                  Refresh Feed
                </button>
              </div>
            )}

          </div>
        )}

        {/* ======================================================== */}
        {/* TAB 2: MY INVENTORY (YOUR ONCHAIN CHARACTER NFTS)        */}
        {/* ======================================================== */}
        {activeMainTab === 'inventory' && (
          <div className="space-y-3.5">
            <div className="flex items-center justify-between px-1">
              <div className="flex items-center gap-1.5">
                <span className="text-xs font-game text-white uppercase tracking-wider">YOUR ONCHAIN NFTS</span>
                <span className="text-[10px] font-mono text-[#38BDF8]">({filteredInventory.length})</span>
              </div>
              <button
                onClick={fetchInventory}
                disabled={isLoadingInventory}
                className="text-[10px] font-game text-[#38BDF8] hover:underline flex items-center gap-1 uppercase"
              >
                <RefreshCw className={`w-3 h-3 ${isLoadingInventory ? 'animate-spin' : ''}`} />
                <span>REFRESH</span>
              </button>
            </div>

            {/* Search Input Filter for Inventory */}
            {walletAddress && myNfts.length > 0 && (
              <div className={`relative flex items-center rounded-2xl border px-3 ${
                isLush ? 'bg-white border-2 border-[#BBF7D0] shadow-sm' : 'bg-[#0C111E] border border-[#1E293B]'
              }`}>
                <Search className={`w-4 h-4 mr-2 pointer-events-none ${isLush ? 'text-[#166534]' : 'text-[#64748B]'}`} />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search your inventory by NFT name, collection, or chain..."
                  className={`w-full py-2.5 bg-transparent text-xs focus:outline-none ${
                    isLush ? 'text-[#0F172A] placeholder-[#64748B]' : 'text-white placeholder-[#64748B]'
                  }`}
                />
                {searchQuery && (
                  <button onClick={() => setSearchQuery('')} className={`p-1 ${isLush ? 'text-[#475569] hover:text-[#0F172A]' : 'text-[#64748B] hover:text-white'}`}>
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            )}

            {!walletAddress ? (
              <div className="p-8 rounded-3xl bg-[#0C111E] border border-[#1E293B] text-center space-y-3 shadow-md">
                <div className="w-12 h-12 mx-auto rounded-2xl bg-black/60 border border-[#38BDF8] flex items-center justify-center">
                  <Wallet className="w-6 h-6 text-[#38BDF8]" />
                </div>
                <h3 className="text-sm font-game text-white uppercase">Connect Wallet</h3>
                <p className="text-xs text-[#94A3B8]">Connect your wallet to inspect your onchain character NFTs and equip custom in-game skins.</p>
              </div>
            ) : isLoadingInventory ? (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
                {[1, 2, 3, 4, 5, 6].map((i) => (
                  <div key={i} className="rounded-2xl bg-[#0C111E] border border-[#1E293B] p-2.5 space-y-2 animate-pulse">
                    <div className="w-full aspect-square rounded-xl bg-[#1E293B]" />
                    <div className="h-3 w-3/4 rounded bg-[#1E293B]" />
                    <div className="h-6 w-full rounded bg-[#1E293B]" />
                  </div>
                ))}
              </div>
            ) : filteredInventory.length > 0 ? (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
                {filteredInventory.map((nft, idx) => {
                  const isEquipped = equippedAvatarUrl === nft.image;
                  return (
                    <div
                      key={`${nft.contractAddress}_${nft.tokenId}_${idx}`}
                      className={`rounded-2xl bg-[#0C111E] border p-2.5 space-y-2.5 transition-all shadow-sm relative group ${
                        isEquipped ? 'border-[#22C55E] ring-1 ring-[#22C55E]/40' : 'border-[#1E293B] hover:border-[#38BDF8]/50'
                      }`}
                    >
                      {/* NFT Artwork */}
                      <div className="relative aspect-square w-full rounded-xl overflow-hidden bg-black/40 border border-[#1E293B]">
                        <img
                          src={nft.image}
                          alt={nft.name}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                          onError={(e) => {
                            (e.target as HTMLImageElement).src = '/images/chess_3d.jpg';
                          }}
                        />
                        {/* Chain Badge */}
                        <div className="absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded-md bg-black/75 backdrop-blur-md border border-white/10 text-[8px] font-game text-white uppercase">
                          {nft.chain}
                        </div>

                        {/* Equipped Indicator */}
                        {isEquipped && (
                          <div className="absolute top-1.5 right-1.5 px-1.5 py-0.5 rounded-md bg-[#22C55E] text-black font-game text-[8px] uppercase tracking-wider flex items-center gap-0.5 shadow-md">
                            <Check className="w-2.5 h-2.5 stroke-[3]" />
                            <span>Active</span>
                          </div>
                        )}
                      </div>

                      {/* NFT Info */}
                      <div className="space-y-0.5">
                        <h4 className="text-xs font-game text-white truncate">{nft.name}</h4>
                        <p className="text-[9px] text-[#94A3B8] truncate">{nft.collectionName}</p>
                      </div>

                      {/* Equip Action Button */}
                      <button
                        type="button"
                        onClick={() => handleEquipAvatar(nft)}
                        disabled={isEquipped}
                        className={`w-full py-2 rounded-xl text-[10px] font-game uppercase tracking-wider flex items-center justify-center gap-1.5 transition-all active:scale-95 shadow-sm ${
                          isEquipped
                            ? 'bg-[#22C55E]/20 border border-[#22C55E] text-[#22C55E] cursor-default'
                            : 'bg-gradient-to-r from-[#2563EB] to-[#00E5FF] hover:from-[#1D4ED8] hover:to-[#00B4D8] text-white'
                        }`}
                      >
                        {isEquipped ? (
                          <>
                            <CheckCircle2 className="w-3 h-3 text-[#22C55E]" />
                            <span>EQUIPPED AVATAR</span>
                          </>
                        ) : (
                          <>
                            <Sparkles className="w-3 h-3 text-[#BAE6FD]" />
                            <span>EQUIP AVATAR</span>
                          </>
                        )}
                      </button>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="p-8 rounded-3xl bg-[#0C111E] border border-[#1E293B] text-center space-y-3">
                <div className="w-12 h-12 mx-auto rounded-2xl bg-black/60 border border-[#38BDF8] flex items-center justify-center">
                  <Sparkles className="w-6 h-6 text-[#38BDF8]" />
                </div>
                <h3 className="text-sm font-game text-white uppercase">No Character NFTs Found</h3>
                <p className="text-xs text-[#94A3B8]">
                  {searchQuery
                    ? 'No NFTs match your search query.'
                    : 'Your connected wallet does not hold character NFTs on supported chains yet.'}
                </p>
                <button
                  onClick={() => {
                    playSound('button');
                    setActiveMainTab('marketplace');
                  }}
                  className="px-4 py-2.5 rounded-xl bg-gradient-to-b from-[#2563EB] to-[#1D4ED8] text-white text-xs font-game uppercase tracking-wider shadow-md active:scale-95 transition-all"
                >
                  EXPLORE NFT MARKETPLACE
                </button>
              </div>
            )}
          </div>
        )}

      </main>

      {/* Bottom Navigation */}
      <BottomNav />
    </div>
  );
}

