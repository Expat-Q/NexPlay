import React, { useState } from 'react';
import Head from 'next/head';
import { useRouter } from 'next/router';
import { useTheme } from '@/providers/ThemeProvider';
import { 
  ArrowLeft, 
  Bot, 
  Sparkles, 
  ShieldCheck, 
  Swords, 
  Trophy, 
  Users, 
  Settings, 
  ExternalLink,
  Copy,
  Check,
  Zap,
  Gamepad2,
  Crown,
  Flame,
  MessageSquare
} from 'lucide-react';
import toast from 'react-hot-toast';

const DISCORD_BOT_INVITE_URL = 'https://discord.com/oauth2/authorize?client_id=1551541622599196753&permissions=277025507392&scope=bot%20applications.commands';
const NEXPLAY_DISCORD_COMMUNITY_URL = 'https://discord.gg/nexplay';

const COMMAND_GROUPS = [
  {
    category: '🎮 Gameplay & Duels',
    color: 'from-cyan-500/20 to-blue-500/5 border-cyan-500/30',
    commands: [
      {
        name: '/nexplay',
        desc: 'Launch the NexPlay interactive gaming portal directly in your chat.',
        badge: 'PORTAL'
      },
      {
        name: '/play',
        desc: 'Solo practice against tactical AI bots across Chess, Checkers & Ludo.',
        badge: 'SOLO / AI'
      },
      {
        name: '/live [game]',
        desc: 'Queue for real-time live multiplayer matchmaking with on-chain Base Elo.',
        badge: 'RANKED'
      },
      {
        name: '/challenge @user [game]',
        desc: 'Challenge any server member to an instant 1v1 live duel with custom time controls.',
        badge: '1v1 DUEL'
      },
      {
        name: '/daily',
        desc: 'Claim daily login streak & XP rewards (synced with the web roulette).',
        badge: 'REWARDS'
      }
    ]
  },
  {
    category: '🏆 Community Tournaments',
    color: 'from-amber-500/20 to-yellow-500/5 border-amber-500/30',
    commands: [
      {
        name: '/tournaments',
        desc: 'View active community brackets, check-ins, and live match progressions.',
        badge: 'BRACKETS'
      },
      {
        name: '/host-tournaments',
        desc: 'Host 4, 8, 16, or 32-player single-elimination cups (Host role required).',
        badge: 'ADMIN / HOST'
      }
    ]
  },
  {
    category: '📊 Rankings & Profile',
    color: 'from-emerald-500/20 to-teal-500/5 border-emerald-500/30',
    commands: [
      {
        name: '/leaderboards [game]',
        desc: 'View your server-isolated power rankings or toggle the global Base leaderboard.',
        badge: 'LEADERBOARD'
      },
      {
        name: '/stats',
        desc: 'View your verified combat record, winrate, level, and linked Base wallet.',
        badge: 'PROFILE'
      },
      {
        name: '/register',
        desc: 'Link your Web3 wallet and profile to sync XP and NFT skins with Discord.',
        badge: 'WALLET SYNC'
      }
    ]
  },
  {
    category: '⚙️ Server Administration',
    color: 'from-purple-500/20 to-pink-500/5 border-purple-500/30',
    commands: [
      {
        name: '/setup',
        desc: 'Configure game arena channels, tournament host roles, and auto-milestone roles.',
        badge: 'ADMIN ONLY'
      },
      {
        name: '/help',
        desc: 'Interactive tutorial and guide on NexPlay Bot features and command syntax.',
        badge: 'GUIDE'
      }
    ]
  }
];

export default function DiscordGuidePage() {
  const router = useRouter();
  const { isLush } = useTheme();
  const [copiedCmd, setCopiedCmd] = useState<string | null>(null);

  const handleCopy = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedCmd(id);
    toast.success(`Copied "${text}" to clipboard!`, { icon: '📋' });
    setTimeout(() => setCopiedCmd(null), 2000);
  };

  return (
    <div className={`min-h-screen pb-16 font-sans select-none ${
      isLush ? 'bg-[#06120B] text-slate-100' : 'bg-[#050811] text-slate-100'
    }`}>
      <Head>
        <title>NexPlay Discord Bot | Setup Guide & Commands</title>
        <meta name="description" content="Official setup guide, command reference, and invite link for the NexPlay Web3 Discord Gaming Bot." />
      </Head>

      {/* Cyber Grid Background */}
      <div className="fixed inset-0 z-0 pointer-events-none overflow-hidden opacity-10">
        <div 
          className="absolute inset-0" 
          style={{
            backgroundImage: `linear-gradient(to right, #ffffff 1px, transparent 1px), linear-gradient(to bottom, #ffffff 1px, transparent 1px)`,
            backgroundSize: '40px 40px'
          }} 
        />
      </div>

      {/* Top Header */}
      <header className={`sticky top-0 z-30 border-b backdrop-blur-xl px-5 sm:px-8 py-3.5 flex items-center justify-between ${
        isLush ? 'bg-[#091D13]/90 border-[#22C55E]/30' : 'bg-[#0B1120]/90 border-white/10'
      }`}>
        <div className="flex items-center gap-3">
          <button
            onClick={() => router.push('/')}
            className="p-2 rounded-xl border border-white/15 bg-white/5 hover:bg-white/10 text-white transition-all active:scale-95"
            title="Back to NexPlay Home"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#5865F2] flex items-center justify-center text-white shadow-md">
              <Bot className="w-5 h-5" />
            </div>
            <div>
              <h1 className="font-black text-base sm:text-lg tracking-tight text-white flex items-center gap-2">
                NexPlay Discord Hub
                <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
                  BOT V2.0
                </span>
              </h1>
              <p className="text-xs text-[#94A3B8]">Setup Guide, Command List & Community Access</p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <a
            href={NEXPLAY_DISCORD_COMMUNITY_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="hidden sm:flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl border border-[#5865F2]/40 bg-[#5865F2]/20 hover:bg-[#5865F2]/30 text-white text-xs font-bold transition-all shadow-md active:scale-95"
          >
            <span>Join Discord</span>
            <ExternalLink className="w-3.5 h-3.5 text-[#5865F2]" />
          </a>
        </div>
      </header>

      {/* Main Container */}
      <main className="max-w-4xl mx-auto px-4 sm:px-6 py-6 space-y-8 relative z-10">
        
        {/* Hero Banner */}
        <div className="relative overflow-hidden rounded-3xl border border-white/15 p-6 sm:p-8 bg-gradient-to-br from-[#5865F2]/20 via-black/60 to-emerald-950/30 backdrop-blur-2xl shadow-2xl space-y-6">
          <div className="flex flex-col sm:flex-row items-center sm:items-start gap-5 text-center sm:text-left">
            <div className="w-20 h-20 rounded-2xl bg-gradient-to-tr from-[#5865F2] to-[#22C55E] p-1 shadow-[0_0_30px_rgba(88,101,242,0.4)] flex-shrink-0">
              <div className="w-full h-full rounded-[14px] bg-[#0A0F1D] flex items-center justify-center p-2.5">
                <img 
                  src="/NEXPLAY_logo.jpg" 
                  alt="NexPlay Logo" 
                  className="w-full h-full object-contain rounded-lg"
                />
              </div>
            </div>

            <div className="space-y-1.5 flex-1">
              <h2 className="text-2xl sm:text-3xl font-black uppercase tracking-tight text-white font-display italic">
                NexPlay for Discord
              </h2>
              <p className="text-sm font-bold text-emerald-400">
                The gaming layer for NFT & Discord communities.
              </p>
              <p className="text-xs sm:text-sm text-[#94A3B8] max-w-xl leading-relaxed">
                Bring multiplayer Chess, Checkers & Ludo tournaments directly into your server with automated Elo tracking, milestone roles, and verified NFT champion skins.
              </p>
            </div>
          </div>

          {/* Action CTAs */}
          <div className="flex flex-col sm:flex-row items-center gap-3.5 pt-2">
            <a
              href={DISCORD_BOT_INVITE_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full sm:w-auto px-6 py-3.5 rounded-2xl font-black text-sm text-white bg-gradient-to-r from-[#5865F2] to-[#4752C4] hover:brightness-110 flex items-center justify-center gap-2.5 shadow-[0_0_25px_rgba(88,101,242,0.5)] border border-[#5865F2]/60 transition-all active:scale-95"
            >
              <Bot className="w-5 h-5" />
              <span>Invite Bot to Your Server</span>
              <ExternalLink className="w-4 h-4 opacity-80" />
            </a>

            <a
              href={NEXPLAY_DISCORD_COMMUNITY_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full sm:w-auto px-6 py-3.5 rounded-2xl font-bold text-sm text-white bg-white/5 hover:bg-white/10 border border-white/15 flex items-center justify-center gap-2.5 transition-all active:scale-95"
            >
              <Users className="w-5 h-5 text-emerald-400" />
              <span>Join Official NexPlay Discord</span>
            </a>
          </div>
        </div>

        {/* 3-Step Setup Guide */}
        <section className="space-y-4">
          <div className="flex items-center gap-2">
            <Settings className="w-5 h-5 text-emerald-400" />
            <h3 className="text-xl font-black uppercase tracking-tight text-white">
              Quick 3-Step Server Setup
            </h3>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {/* Step 1 */}
            <div className="rounded-2xl p-4 bg-white/[0.03] border border-white/10 space-y-2 backdrop-blur-md">
              <div className="w-7 h-7 rounded-lg bg-[#5865F2]/20 text-[#5865F2] border border-[#5865F2]/30 flex items-center justify-center font-mono font-bold text-xs">
                01
              </div>
              <h4 className="text-sm font-bold text-white">Invite the Bot</h4>
              <p className="text-xs text-[#94A3B8] leading-relaxed">
                Click <strong className="text-white">Invite Bot</strong> and authorize NexPlay with slash commands & role permissions.
              </p>
            </div>

            {/* Step 2 */}
            <div className="rounded-2xl p-4 bg-white/[0.03] border border-white/10 space-y-2 backdrop-blur-md">
              <div className="w-7 h-7 rounded-lg bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 flex items-center justify-center font-mono font-bold text-xs">
                02
              </div>
              <h4 className="text-sm font-bold text-white">Run /setup</h4>
              <p className="text-xs text-[#94A3B8] leading-relaxed">
                As an Admin, run <code className="text-emerald-300 bg-black/40 px-1 py-0.5 rounded">/setup</code> to designate your game channel, tournament host role & milestone rewards.
              </p>
            </div>

            {/* Step 3 */}
            <div className="rounded-2xl p-4 bg-white/[0.03] border border-white/10 space-y-2 backdrop-blur-md">
              <div className="w-7 h-7 rounded-lg bg-amber-500/20 text-amber-300 border border-amber-500/30 flex items-center justify-center font-mono font-bold text-xs">
                03
              </div>
              <h4 className="text-sm font-bold text-white">Challenge & Play</h4>
              <p className="text-xs text-[#94A3B8] leading-relaxed">
                Members type <code className="text-amber-300 bg-black/40 px-1 py-0.5 rounded">/challenge @user</code> or <code className="text-amber-300 bg-black/40 px-1 py-0.5 rounded">/play</code> to duel with live Elo.
              </p>
            </div>
          </div>
        </section>

        {/* /setup Command Reference Box */}
        <section className="rounded-2xl p-5 bg-black/40 border border-emerald-500/30 space-y-3 shadow-lg">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-emerald-400" />
              <span className="text-xs font-mono font-bold uppercase text-emerald-400 tracking-wider">
                Admin Setup Syntax Example
              </span>
            </div>
            <button
              onClick={() => handleCopy('/setup game_channel:#arena announcement_channel:#results host_role:@TournamentHost gladiator_role:@Gladiator centurion_role:@Centurion', 'setup_cmd')}
              className="flex items-center gap-1 text-xs font-mono text-[#94A3B8] hover:text-white transition-colors"
            >
              {copiedCmd === 'setup_cmd' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copiedCmd === 'setup_cmd' ? 'Copied' : 'Copy'}</span>
            </button>
          </div>

          <div className="p-3 rounded-xl bg-[#070B14] border border-white/10 font-mono text-xs text-emerald-300 overflow-x-auto whitespace-pre">
/setup game_channel:#arena announcement_channel:#results host_role:@Host gladiator_role:@Gladiator centurion_role:@Centurion
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1 text-xs text-[#94A3B8]">
            <div>• <strong className="text-white">Gladiator Role:</strong> Auto-awarded upon 1st victory in server.</div>
            <div>• <strong className="text-white">Centurion Role:</strong> Auto-awarded upon 10th victory in server.</div>
          </div>
        </section>

        {/* Complete Slash Command Directory */}
        <section className="space-y-4">
          <div className="flex items-center gap-2">
            <Swords className="w-5 h-5 text-emerald-400" />
            <h3 className="text-xl font-black uppercase tracking-tight text-white">
              Slash Command Reference
            </h3>
          </div>

          <div className="space-y-5">
            {COMMAND_GROUPS.map((group, gIdx) => (
              <div key={gIdx} className="space-y-2.5">
                <h4 className="text-xs font-mono font-bold uppercase tracking-wider text-[#CBD5E1]">
                  {group.category}
                </h4>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {group.commands.map((cmd, cIdx) => (
                    <div
                      key={cIdx}
                      className="p-3.5 rounded-2xl bg-white/[0.03] hover:bg-white/[0.05] border border-white/10 transition-all backdrop-blur-md flex flex-col justify-between space-y-1.5"
                    >
                      <div className="flex items-center justify-between">
                        <code className="text-sm font-mono font-black text-white bg-black/40 px-2 py-0.5 rounded border border-white/10">
                          {cmd.name}
                        </code>
                        <span className="text-[9px] font-mono font-bold text-emerald-400 bg-emerald-500/15 px-2 py-0.5 rounded border border-emerald-500/20">
                          {cmd.badge}
                        </span>
                      </div>
                      <p className="text-xs text-[#94A3B8] leading-snug">
                        {cmd.desc}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Bottom Community CTA Card */}
        <div className="rounded-3xl p-6 sm:p-8 bg-gradient-to-r from-emerald-950/40 via-black to-[#5865F2]/20 border border-white/15 text-center space-y-4 backdrop-blur-xl">
          <h3 className="text-2xl font-black uppercase tracking-tight text-white font-display">
            Ready to Play or Integrate?
          </h3>
          <p className="text-xs sm:text-sm text-[#94A3B8] max-w-md mx-auto">
            Join thousands of players and Web3 communities playing Chess, Checkers & Ludo with verified on-chain Elo.
          </p>

          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <a
              href={DISCORD_BOT_INVITE_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="px-6 py-3 rounded-xl font-bold text-sm bg-[#5865F2] hover:bg-[#4752C4] text-white transition-all shadow-lg active:scale-95 flex items-center gap-2"
            >
              <Bot className="w-4 h-4" />
              <span>Add to Discord</span>
            </a>

            <a
              href={NEXPLAY_DISCORD_COMMUNITY_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="px-6 py-3 rounded-xl font-bold text-sm bg-white/10 hover:bg-white/15 border border-white/15 text-white transition-all active:scale-95 flex items-center gap-2"
            >
              <Users className="w-4 h-4 text-emerald-400" />
              <span>Join Community</span>
            </a>

            <button
              onClick={() => router.push('/')}
              className="px-6 py-3 rounded-xl font-bold text-sm bg-gradient-to-r from-emerald-500 to-teal-600 text-black hover:brightness-110 transition-all shadow-lg active:scale-95 flex items-center gap-2"
            >
              <Gamepad2 className="w-4 h-4" />
              <span>Play Web Arena</span>
            </button>
          </div>
        </div>

      </main>
    </div>
  );
}
