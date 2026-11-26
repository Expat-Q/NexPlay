import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/router';
import Head from 'next/head';
import Link from 'next/link';
import { useAccount } from 'wagmi';
import {
  Trophy,
  Swords,
  ShieldCheck,
  ExternalLink,
  Users,
  Sparkles,
  Gamepad2,
  ChevronRight,
  Globe,
  Share2,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { playSound } from '@/utils/sound';
import DesktopShell from '@/components/layout/DesktopShell';
import TapeOutCircuitSeal from '@/components/tournament/TapeOutCircuitSeal';

interface RealmData {
  slug: string;
  name: string;
  tapeDomain: string;
  description: string;
  logo: string;
  banner: string;
  gatedNftContract?: string | null;
  chainId: number;
  organizer?: string;
  gameArenas: string[];
}

export default function CommunityRealmPage() {
  const router = useRouter();
  const { slug } = router.query;
  const { address, isConnected } = useAccount();

  const [realm, setRealm] = useState<RealmData | null>(null);
  const [tournaments, setTournaments] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isHolderVerified, setIsHolderVerified] = useState<boolean | null>(null);

  useEffect(() => {
    if (!slug || typeof slug !== 'string') return;

    setIsLoading(true);
    fetch(`/api/realms/${encodeURIComponent(slug)}`)
      .then((res) => res.json())
      .then((data) => {
        if (data?.realm) {
          setRealm(data.realm);
          setTournaments(data.tournaments || []);
        }
      })
      .catch((err) => {
        console.error('[RealmPage] Error fetching realm:', err);
      })
      .finally(() => {
        setIsLoading(false);
      });
  }, [slug]);

  // Check NFT holding status if realm is token-gated
  useEffect(() => {
    if (!realm?.gatedNftContract || !address) {
      setIsHolderVerified(null);
      return;
    }

    // Call verify_holding API
    fetch(`/api/tournaments/verify_holding?address=${encodeURIComponent(address)}&contract=${encodeURIComponent(realm.gatedNftContract)}`)
      .then((r) => r.json())
      .then((res) => {
        setIsHolderVerified(!!res?.isHolder);
      })
      .catch(() => {
        setIsHolderVerified(false);
      });
  }, [realm, address]);

  const handleShare = () => {
    playSound('button');
    const shareUrl = typeof window !== 'undefined' ? window.location.href : '';
    if (navigator?.clipboard) {
      navigator.clipboard.writeText(shareUrl);
      toast.success('Realm link copied to clipboard!');
    }
  };

  if (isLoading || !realm) {
    return (
      <DesktopShell>
        <div className="min-h-[70vh] flex items-center justify-center">
          <div className="text-center space-y-3">
            <div className="w-12 h-12 border-4 border-cyan-500 border-t-transparent rounded-full animate-spin mx-auto" />
            <p className="font-game text-xs uppercase tracking-wider text-gray-400">
              Loading Community Realm...
            </p>
          </div>
        </div>
      </DesktopShell>
    );
  }

  return (
    <DesktopShell>
      <Head>
        <title>{realm.name} | NexPlay .tape Realm</title>
        <meta name="description" content={realm.description} />
      </Head>

      <div className="max-w-5xl mx-auto space-y-6 pb-12 px-4 sm:px-6">
        {/* Banner Hero */}
        <div className="relative rounded-3xl overflow-hidden border-2 border-cyan-500/30 bg-black shadow-2xl">
          <div className="h-48 sm:h-64 w-full relative">
            <img
              src={realm.banner}
              alt={realm.name}
              className="w-full h-full object-cover opacity-80"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#080E1C] via-[#080E1C]/60 to-transparent" />
          </div>

          {/* Floating Realm Profile */}
          <div className="relative -mt-16 sm:-mt-20 p-6 sm:p-8 flex flex-col sm:flex-row items-start sm:items-end justify-between gap-4">
            <div className="flex items-end gap-4">
              <img
                src={realm.logo}
                alt={realm.name}
                className="w-24 h-24 sm:w-28 sm:h-28 rounded-3xl object-cover border-4 border-[#080E1C] shadow-2xl bg-black"
              />
              <div className="space-y-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <h1 className="text-xl sm:text-2xl font-black font-game text-white uppercase tracking-wide">
                    {realm.name}
                  </h1>
                  <span className="px-2.5 py-1 rounded-full text-xs font-mono font-bold bg-gradient-to-r from-emerald-500/20 to-cyan-500/20 text-cyan-300 border border-cyan-500/40">
                    🏷️ {realm.tapeDomain}
                  </span>
                </div>
                <p className="text-xs sm:text-sm text-gray-300 max-w-xl">
                  {realm.description}
                </p>
              </div>
            </div>

            {/* Actions */}
            <div className="flex items-center gap-2 self-stretch sm:self-auto">
              <button
                type="button"
                onClick={handleShare}
                className="flex-1 sm:flex-initial py-2.5 px-4 rounded-2xl bg-white/10 hover:bg-white/15 border border-white/15 text-white font-game text-xs uppercase flex items-center justify-center gap-1.5 transition active:scale-95"
              >
                <Share2 className="w-3.5 h-3.5" />
                <span>Share</span>
              </button>
              <a
                href={`https://tapeout.link/resolve?domain=${encodeURIComponent(realm.tapeDomain)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="flex-1 sm:flex-initial py-2.5 px-4 rounded-2xl bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-500/40 text-cyan-300 font-game text-xs uppercase flex items-center justify-center gap-1.5 transition active:scale-95"
              >
                <Globe className="w-3.5 h-3.5" />
                <span>DeWEB Link</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>
          </div>

          {/* Gating & Security Status Strip */}
          <div className="px-6 sm:px-8 py-3 bg-black/40 border-t border-white/10 flex items-center justify-between flex-wrap gap-2 text-xs">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-emerald-400" />
              <span className="text-gray-300">
                Settlement Chain:{' '}
                <strong className="text-white">
                  {realm.chainId === 1952 || realm.chainId === 195 || realm.chainId === 196 ? 'OKX X Layer' : 'Base'}
                </strong>
              </span>
            </div>
            {realm.gatedNftContract ? (
              <div className="flex items-center gap-2">
                <span className="text-gray-400">NFT Pass Gated:</span>
                {isHolderVerified === true ? (
                  <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/40">
                    ✓ Verified Holder
                  </span>
                ) : isHolderVerified === false ? (
                  <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-500/20 text-amber-300 border border-amber-500/40">
                    ⚠️ Pass Required ({realm.gatedNftContract.slice(0, 6)}...{realm.gatedNftContract.slice(-4)})
                  </span>
                ) : (
                  <span className="text-gray-400 text-[10px]">Connect wallet to verify</span>
                )}
              </div>
            ) : (
              <span className="text-emerald-400 font-bold text-[11px]">
                🌐 Open Community Access
              </span>
            )}
          </div>
        </div>

        {/* Game Arenas Grid */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-game text-sm uppercase tracking-wider text-white flex items-center gap-2">
              <Gamepad2 className="w-4 h-4 text-cyan-400" />
              <span>Official Realm Game Arenas</span>
            </h3>
            <TapeOutCircuitSeal variant="badge" />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {[
              {
                id: 'chess',
                name: 'Chess Arena',
                desc: 'Digital Circuit certified esports chess duels.',
                bg: 'from-blue-600/20 to-cyan-600/20',
                border: 'border-blue-500/30',
                icon: '♟️',
              },
              {
                id: 'checkers',
                name: 'Checkers 3D',
                desc: 'High-speed jumping and diagonal captures.',
                bg: 'from-emerald-600/20 to-teal-600/20',
                border: 'border-emerald-500/30',
                icon: '⚪',
              },
              {
                id: 'ludo',
                name: 'Ludo Pro',
                desc: '4-player classic roll and sprint to the home triangle.',
                bg: 'from-amber-600/20 to-yellow-600/20',
                border: 'border-amber-500/30',
                icon: '🎲',
              },
            ].map((arena) => (
              <div
                key={arena.id}
                className={`p-5 rounded-3xl bg-gradient-to-b ${arena.bg} border-2 ${arena.border} space-y-3 shadow-lg`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-2xl">{arena.icon}</span>
                  <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-black/40 text-gray-300">
                    TapeOut Ready
                  </span>
                </div>
                <div>
                  <h4 className="font-game text-sm uppercase tracking-wide text-white">
                    {arena.name}
                  </h4>
                  <p className="text-xs text-gray-400 mt-0.5">{arena.desc}</p>
                </div>
                <Link
                  href={`/game/${arena.id}/matchmaking`}
                  className="w-full py-2.5 rounded-2xl bg-white/10 hover:bg-white/20 text-white font-game text-xs uppercase tracking-wider flex items-center justify-center gap-1.5 transition active:scale-95"
                >
                  <Swords className="w-3.5 h-3.5 text-cyan-400" />
                  <span>Start 1v1 Battle</span>
                </Link>
              </div>
            ))}
          </div>
        </div>

        {/* Realm Tournaments Section */}
        <div className="space-y-3 pt-4">
          <div className="flex items-center justify-between">
            <h3 className="font-game text-sm uppercase tracking-wider text-white flex items-center gap-2">
              <Trophy className="w-4 h-4 text-amber-400" />
              <span>Active Realm Tournaments ({tournaments.length})</span>
            </h3>
            <Link
              href="/studio"
              className="font-game text-xs text-cyan-400 hover:text-cyan-300 uppercase"
            >
              + Host Realm Event
            </Link>
          </div>

          {tournaments.length === 0 ? (
            <div className="p-8 rounded-3xl bg-black/30 border border-white/10 text-center space-y-3">
              <Trophy className="w-10 h-10 text-gray-500 mx-auto" />
              <p className="text-xs text-gray-400 font-game uppercase">
                No active tournaments right now in this realm.
              </p>
              <Link
                href="/studio"
                className="inline-flex py-2 px-4 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-600 text-white font-game text-xs uppercase"
              >
                Launch First Event in {realm.name}
              </Link>
            </div>
          ) : (
            <div className="space-y-3">
              {tournaments.map((t) => (
                <div
                  key={t.id}
                  className="p-4 rounded-3xl bg-[#0B1528] border border-cyan-500/20 flex items-center justify-between gap-4"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-2xl bg-amber-500/20 flex items-center justify-center">
                      <Trophy className="w-5 h-5 text-amber-400" />
                    </div>
                    <div>
                      <h4 className="font-game text-xs sm:text-sm text-white uppercase">{t.name}</h4>
                      <p className="text-[11px] text-gray-400">
                        Format: {t.format || 'BRACKET'} • Prize Pool: {t.prizePool || '0.05 OKB'}
                      </p>
                    </div>
                  </div>
                  <Link
                    href={`/tournaments/${t.id}/bracket`}
                    className="py-2 px-3.5 rounded-xl bg-cyan-500/20 text-cyan-300 border border-cyan-500/40 text-xs font-game uppercase flex items-center gap-1"
                  >
                    <span>View Bracket</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </DesktopShell>
  );
}
