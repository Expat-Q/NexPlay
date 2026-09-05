import React from 'react';
import Head from 'next/head';
import { useRouter } from 'next/router';
import { useTheme } from '@/providers/ThemeProvider';
import { 
  ArrowLeft, 
  Sparkles, 
  Coins, 
  Gamepad2, 
  Pickaxe, 
  Cpu, 
  Trophy, 
  ShieldCheck, 
  Layers, 
  ChevronRight, 
  BookOpen 
} from 'lucide-react';

export default function DocsPage() {
  const router = useRouter();
  const { theme } = useTheme();
  const isLush = theme === 'lush';

  const roadmapItems = [
    {
      id: 'token',
      icon: Coins,
      title: '$NEX Token Deployment',
      badge: 'Base L2 Native',
      phase: 'Phase 1: Q3 2026',
      color: 'from-amber-500 to-yellow-500',
      description: 'The native utility, staking, and governance token powering the entire NexPlay ecosystem.',
      details: [
        'Tournament Staking & Entry Fees: Discounted buy-ins when paid in $NEX.',
        'Wager Liquidity Pools: Yield farming opportunities for platform liquidity providers.',
        'Prize Pool Multipliers: Holding or staking $NEX boosts tournament payout percentages.',
        'DAO Governance: Community voting on new game integrations and platform fee distributions.',
        'Smart Contract Architecture: Built on OpenZeppelin ERC20Votes & ERC20Permit with deflationary burn mechanisms.'
      ]
    },
    {
      id: 'nft',
      icon: Sparkles,
      title: 'Genesis NFT Collection',
      badge: '10,000 Cyberpunk Assets',
      phase: 'Phase 1: Q3 2026',
      color: 'from-purple-500 to-indigo-500',
      description: 'Exclusive utility NFTs unlocking VIP tournaments, continuous gating, cosmetic customizations, and hash multipliers.',
      details: [
        'Continuous Tournament Gating: Strict on-chain holding verification enforced at join, check-in, match start, and score submission.',
        'Dynamic In-Game Avatars & Skins: 3D character models and premium board cosmetics.',
        'Move Mining Multiplier: Tiered hash multipliers (1.2x - 3.0x) for in-game move mining rewards.',
        'Marketplace Integration: Real-time floor pricing and embedded trading on Base L2.'
      ]
    },
    {
      id: 'games',
      icon: Gamepad2,
      title: 'Next-Gen Game Suite Expansion',
      badge: 'Poker, Racing & Fighting',
      phase: 'Phase 2: Q4 2026',
      color: 'from-emerald-500 to-teal-500',
      description: 'Expanding NexPlay beyond board games to high-stakes provably fair poker, 3D WebGL / WebGPU racing, and arcade fighting.',
      details: [
        'Provably Fair Texas Holdem: Cryptographic mental poker (SRA/Shamir commutative encryption) with real-time multi-table tournaments.',
        '3D WebGL/WebGPU Racing: High-speed arcade kart racing with server-authoritative Rapier3D physics and rollback netcode.',
        'Arcade Fighting Video Games: Real-time 2.5D combo fighters featuring GGPO frame state synchronization over WebRTC.'
      ]
    },
    {
      id: 'mining',
      icon: Pickaxe,
      title: 'Proof-of-Gameplay (PoG) Move Mining',
      badge: 'Mine $NEX While Playing',
      phase: 'Phase 3: Q1 2027',
      color: 'from-blue-500 to-cyan-500',
      description: 'Every valid competitive move executed in games mines $NEX tokens through cryptographic state channel proofs.',
      details: [
        'Move-Level Proofs: Client engine signs keccak256 hashes of match ID, move sequence, and game state.',
        'Merkle Voucher Aggregation: Game server aggregates episodic moves into gasless EIP-712 reward vouchers.',
        'Gasless Claims: Redeem vouchers against the $NEX Rewards Vault on Base via Account Abstraction.',
        'Anti-Cheat Neural Guard: Behavioral biometric heuristic analysis filtering out automated bot scripts.'
      ]
    },
    {
      id: 'compute',
      icon: Cpu,
      title: 'Move Block Solving & Compute Routing',
      badge: 'Decentralized Edge Validation',
      phase: 'Phase 4: Q2 2027',
      color: 'from-pink-500 to-rose-500',
      description: 'Complex gameplay moves double as verification proofs for decentralized compute, puzzle solving, and mini-state rollups.',
      details: [
        'Gamified ZK-Proof Generation: Puzzles and endgame positions mapped to Zero-Knowledge (ZK-STARK) verification steps.',
        'Edge Validation: Client nodes cooperatively validate state transitions of concurrent tournament matches.',
        'Layer 3 Settlement Blocks: Aggregated match rollups posted periodically to Base L2.'
      ]
    },
    {
      id: 'leagues',
      icon: Trophy,
      title: 'Automated Seasonal & League Competitions',
      badge: 'Divisions & Dynamic Prizes',
      phase: 'Phase 5: Q3+ 2027',
      color: 'from-orange-500 to-amber-600',
      description: 'Structured 30-day esports seasons with tiered divisions, dynamic prize pools, and automated on-chain payouts.',
      details: [
        'Divisions: Bronze to Silver to Gold to Platinum to Diamond to NexMaster.',
        'Automated Smart Escrow Distribution: End-of-season payouts triggered automatically via multi-sig prize contracts.',
        'Guild & Clan Wars: Team score aggregations competing for seasonal protocol jackpot vaults.'
      ]
    }
  ];

  return (
    <div className={'min-h-screen ' + (isLush ? 'bg-gradient-to-b from-[#0a1811] via-[#050f0a] to-[#020704] text-emerald-100' : 'bg-gradient-to-b from-slate-950 via-slate-900 to-black text-slate-100')}>
      <Head>
        <title>Protocol Documentation & Roadmap | NexPlay</title>
        <meta name="description" content="Comprehensive protocol docs, architecture, and strategic roadmap for NexPlay on Base." />
      </Head>

      {/* Header */}
      <header className={'sticky top-0 z-30 border-b backdrop-blur-xl px-4 py-3.5 flex items-center justify-between ' + (isLush ? 'bg-[#0a1811]/90 border-emerald-800/40' : 'bg-slate-950/90 border-slate-800/60')}>
        <div className="flex items-center gap-3">
          <button
            onClick={() => router.push('/')}
            className={'p-2 rounded-xl border transition-all active:scale-95 ' + (isLush ? 'bg-emerald-950/60 border-emerald-700/50 hover:bg-emerald-900/60 text-emerald-300' : 'bg-slate-900/80 border-slate-800 hover:bg-slate-800 text-slate-300')}
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div>
            <div className="flex items-center gap-2">
              <BookOpen className={'w-5 h-5 ' + (isLush ? 'text-emerald-400' : 'text-cyan-400')} />
              <h1 className="font-black text-lg tracking-tight">NexPlay Protocol Docs</h1>
            </div>
            <p className="text-xs text-slate-400">Strategic Roadmap & Architecture</p>
          </div>
        </div>
      </header>

      {/* Main Container */}
      <main className="max-w-4xl mx-auto px-4 py-6 space-y-6">
        {/* Hero Banner */}
        <div className={'relative overflow-hidden rounded-2xl border p-6 ' + (isLush ? 'bg-gradient-to-br from-emerald-950/70 via-emerald-900/30 to-slate-950 border-emerald-700/40' : 'bg-gradient-to-br from-cyan-950/60 via-slate-900/70 to-purple-950/40 border-slate-800')}>
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-cyan-400 mb-2">
            <ShieldCheck className="w-4 h-4" />
            <span>Base L2 Native Gaming Infrastructure</span>
          </div>
          <h2 className="text-2xl sm:text-3xl font-black mb-2">
            Building the Premier Skill-Gaming Layer
          </h2>
          <p className="text-sm text-slate-300 leading-relaxed max-w-2xl">
            NexPlay unites high-performance real-time gaming engines with Base L2 smart contracts, continuous NFT verification, Proof-of-Gameplay move mining, and automated prize escrows.
          </p>
        </div>

        {/* Feature Highlights Grid */}
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-lg font-bold flex items-center gap-2">
              <Layers className="w-5 h-5 text-emerald-400" />
              Upcoming Strategic Milestones
            </h3>
            <span className="text-xs text-slate-400 font-mono">6 Core Initiatives</span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {roadmapItems.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.id}
                  className={'rounded-2xl border p-5 transition-all hover:border-slate-600 ' + (isLush ? 'bg-[#0d2319]/80 border-emerald-800/40' : 'bg-slate-900/80 border-slate-800/80')}
                >
                  <div className="flex items-start justify-between mb-3">
                    <div className={'w-10 h-10 rounded-xl bg-gradient-to-tr ' + item.color + ' flex items-center justify-center text-white shadow-lg'}>
                      <Icon className="w-5 h-5" />
                    </div>
                    <div className="text-right">
                      <span className="text-[10px] font-mono uppercase px-2 py-0.5 rounded-full bg-slate-800/80 text-cyan-300 border border-slate-700/60 block mb-1">
                        {item.badge}
                      </span>
                      <span className="text-[11px] font-medium text-slate-400 block">
                        {item.phase}
                      </span>
                    </div>
                  </div>

                  <h4 className="font-bold text-base text-slate-100 mb-1.5">{item.title}</h4>
                  <p className="text-xs text-slate-300 mb-4 leading-relaxed">{item.description}</p>

                  <div className="space-y-2 border-t border-slate-800/80 pt-3">
                    {item.details.map((detail, idx) => (
                      <div key={idx} className="flex items-start gap-2 text-xs text-slate-400 leading-snug">
                        <ChevronRight className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                        <span>{detail}</span>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Continuous NFT Gating Architecture Card */}
        <div className={'rounded-2xl border p-5 ' + (isLush ? 'bg-emerald-950/40 border-emerald-800/50' : 'bg-slate-900/60 border-slate-800')}>
          <div className="flex items-center gap-2 mb-2">
            <ShieldCheck className="w-5 h-5 text-emerald-400" />
            <h4 className="font-bold text-sm text-slate-100">Continuous Tournament Holding Gate (Active)</h4>
          </div>
          <p className="text-xs text-slate-300 leading-relaxed">
            NexPlay implements multi-stage cryptographic verification for token-gated tournaments. Holding is validated in real-time across four lifecycle gates:
            <strong className="text-emerald-300"> (1) Initial Registration</strong>, 
            <strong className="text-emerald-300"> (2) Match Check-In</strong>, 
            <strong className="text-emerald-300"> (3) Match Launch</strong>, and 
            <strong className="text-emerald-300"> (4) Score Settlement</strong>.
          </p>
        </div>
      </main>
    </div>
  );
}
