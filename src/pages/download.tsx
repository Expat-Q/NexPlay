import React, { useState, useEffect } from 'react';
import Head from 'next/head';
import { useRouter } from 'next/router';
import { useTheme } from '@/providers/ThemeProvider';
import ThemeToggle from '@/components/ThemeToggle';
import { 
  ArrowLeft, 
  Download, 
  Smartphone, 
  Sparkles, 
  ShieldCheck, 
  CheckCircle2, 
  ExternalLink,
  QrCode,
  Zap,
  Info,
  Gamepad2
} from 'lucide-react';
import QRCode from 'react-qr-code';

export default function DownloadPage() {
  const router = useRouter();
  const { isLush } = useTheme();

  const [currentUrl, setCurrentUrl] = useState<string>('https://nexplaygame.xyz/downloads/nexplay.apk');
  const [isAndroid, setIsAndroid] = useState<boolean>(false);
  const [isIOS, setIsIOS] = useState<boolean>(false);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const origin = window.location.origin;
      setCurrentUrl(`${origin}/downloads/nexplay.apk`);

      const ua = navigator.userAgent.toLowerCase();
      setIsAndroid(/android/.test(ua));
      setIsIOS(/iphone|ipad|ipod/.test(ua));
    }
  }, []);

  return (
    <div className={`min-h-screen pb-16 font-sans select-none relative overflow-x-hidden ${
      isLush 
        ? 'bg-gradient-to-b from-[#F0FDF4] via-[#F8FAFC] to-[#F1F5F9] text-[#0F172A]' 
        : 'bg-[#07090e] text-slate-100'
    }`}>
      <Head>
        <title>Download NexPlay Mobile App | Android APK & PWA</title>
        <meta name="description" content="Download the native Android APK for NexPlay with 120 FPS hardware acceleration and sub-50ms multiplayer latency." />
      </Head>

      {/* Subtle Game Grid Texture */}
      <div className="fixed inset-0 z-0 pointer-events-none overflow-hidden opacity-25">
        <div 
          className="absolute inset-0" 
          style={{
            backgroundImage: isLush
              ? `linear-gradient(to right, rgba(34,197,94,0.12) 1px, transparent 1px), linear-gradient(to bottom, rgba(34,197,94,0.12) 1px, transparent 1px)`
              : `linear-gradient(to right, rgba(255,255,255,0.08) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.08) 1px, transparent 1px)`,
            backgroundSize: '40px 40px'
          }} 
        />
      </div>

      {/* Header */}
      <header className={`sticky top-0 z-30 border-b backdrop-blur-xl px-4 sm:px-8 py-3.5 flex items-center justify-between transition-colors ${
        isLush 
          ? 'bg-white/90 border-[#BBF7D0] shadow-sm' 
          : 'bg-slate-950/90 border-slate-800/60'
      }`}>
        <div className="flex items-center gap-3">
          <button
            onClick={() => router.push('/')}
            className={`p-2 rounded-2xl border transition-all active:scale-95 ${
              isLush 
                ? 'bg-[#F0FDF4] hover:bg-[#DCFCE7] border-[#BBF7D0] text-[#15803D] shadow-sm' 
                : 'bg-slate-900/80 border-slate-800 hover:bg-slate-800 text-slate-300'
            }`}
            title="Back to NexPlay Home"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div>
            <div className="flex items-center gap-2">
              <Smartphone className={`w-5 h-5 ${isLush ? 'text-[#16A34A]' : 'text-cyan-400'}`} />
              <h1 className={`font-black font-game text-base sm:text-lg tracking-tight ${
                isLush ? 'text-[#0F172A]' : 'text-white'
              }`}>
                Download NexPlay App
              </h1>
            </div>
            <p className={`text-xs ${isLush ? 'text-[#475569]' : 'text-slate-400'}`}>
              Native Android APK & Mobile Installation
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <ThemeToggle />
        </div>
      </header>

      {/* Main Container */}
      <main className="max-w-2xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6 relative z-10">
        
        {/* Hero Card */}
        <div className={`relative overflow-hidden rounded-3xl border p-6 sm:p-8 text-center space-y-5 shadow-xl transition-all ${
          isLush 
            ? 'bg-gradient-to-br from-white via-[#F0FDF4] to-[#DCFCE7] border-2 border-[#86EFAC] shadow-[0_12px_36px_rgba(34,197,94,0.12)] text-[#0F172A]' 
            : 'bg-gradient-to-br from-cyan-950/60 via-slate-900/70 to-purple-950/40 border-slate-800 text-white'
        }`}>
          {/* Ambient decorative glow */}
          <div className="absolute -top-24 -right-24 w-60 h-60 rounded-full blur-[70px] pointer-events-none opacity-40 bg-gradient-to-br from-[#22C55E] to-[#00E5FF]" />

          <div className="w-20 h-20 mx-auto rounded-3xl bg-gradient-to-tr from-[#22C55E] via-[#FACC15] to-[#00E5FF] p-1 shadow-lg relative z-10">
            <img
              src="/NEXPLAY_logo.jpg"
              alt="NexPlay App Icon"
              className="w-full h-full object-cover rounded-[20px]"
            />
          </div>

          <div className="space-y-1.5 relative z-10">
            <h2 className={`text-3xl font-black font-game uppercase tracking-tight ${
              isLush ? 'text-[#0F172A]' : 'text-white'
            }`}>
              NexPlay for Android
            </h2>
            <p className="text-xs sm:text-sm font-bold text-[#16A34A]">
              120 FPS High-Performance Mobile Edition
            </p>
            <p className={`text-xs sm:text-sm max-w-md mx-auto leading-relaxed ${
              isLush ? 'text-[#475569]' : 'text-slate-300'
            }`}>
              Experience the best mobile gaming experience with native hardware acceleration, zero-lag WebRTC voice channels, and continuous on-chain NFT gating.
            </p>
          </div>

          {/* Primary APK Download Button */}
          <div className="pt-2 flex flex-col sm:flex-row items-center justify-center gap-3 relative z-10">
            <a
              href="/downloads/nexplay.apk"
              download="NexPlay.apk"
              className="w-full sm:w-auto px-7 py-4 rounded-2xl font-game font-black text-sm text-white bg-gradient-to-b from-[#4ADE80] to-[#15803D] hover:brightness-105 flex items-center justify-center gap-2.5 border-t-2 border-t-[#BBF7D0] border-x border-[#166534] shadow-[0_4px_0_#14532D,0_8px_20px_rgba(20,83,45,0.35)] transition-all active:translate-y-1 active:shadow-none"
            >
              <Download className="w-5 h-5" />
              <span>Download Android APK (30 MB)</span>
            </a>

            <button
              onClick={() => router.push('/')}
              className={`w-full sm:w-auto px-6 py-4 rounded-2xl font-game font-bold text-xs transition-all active:scale-95 ${
                isLush 
                  ? 'bg-white hover:bg-[#F0FDF4] text-[#15803D] border-2 border-[#86EFAC] shadow-[0_3px_0_#86EFAC]' 
                  : 'bg-slate-800/80 border border-slate-700 hover:bg-slate-700 text-slate-200'
              }`}
            >
              Open Web App
            </button>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-2 sm:gap-4 text-[11px] font-mono pt-1 relative z-10">
            <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full border ${
              isLush ? 'bg-white/80 border-[#86EFAC] text-[#15803D]' : 'bg-slate-900 border-slate-800 text-slate-300'
            }`}>
              <ShieldCheck className="w-3.5 h-3.5 text-[#16A34A]" />
              <span>Verified & Safe</span>
            </span>
            <span className={`inline-flex items-center px-3 py-1 rounded-full border ${
              isLush ? 'bg-white/80 border-[#86EFAC] text-[#475569]' : 'bg-slate-900 border-slate-800 text-slate-400'
            }`}>
              v2.4.0 (Latest Release)
            </span>
            <span className={`inline-flex items-center px-3 py-1 rounded-full border ${
              isLush ? 'bg-white/80 border-[#86EFAC] text-[#15803D]' : 'bg-slate-900 border-slate-800 text-slate-300'
            }`}>
              Base L2 Native
            </span>
          </div>
        </div>

        {/* QR Code Card for Desktop Users */}
        <div className={`p-5 sm:p-6 rounded-3xl border flex flex-col sm:flex-row items-center gap-5 shadow-sm transition-all ${
          isLush 
            ? 'bg-white border-2 border-[#BBF7D0]' 
            : 'bg-slate-900/80 border-slate-800'
        }`}>
          <div className="p-3 bg-white border-2 border-[#E2E8F0] rounded-2xl shrink-0 shadow-inner">
            <QRCode value={currentUrl} size={110} />
          </div>
          <div className="space-y-1.5 text-center sm:text-left">
            <div className={`flex items-center justify-center sm:justify-start gap-1.5 font-game font-bold text-sm ${
              isLush ? 'text-[#0F172A]' : 'text-slate-200'
            }`}>
              <QrCode className="w-4 h-4 text-[#16A34A]" />
              <span>Scan to Download on Mobile</span>
            </div>
            <p className={`text-xs leading-relaxed ${
              isLush ? 'text-[#475569]' : 'text-slate-400'
            }`}>
              Open your phone camera or QR scanner to download and install the NexPlay Android APK directly to your device.
            </p>
          </div>
        </div>

        {/* Installation Instructions */}
        <div className="space-y-3.5">
          <h3 className={`font-black font-game text-base flex items-center gap-2 ${
            isLush ? 'text-[#0F172A]' : 'text-slate-200'
          }`}>
            <Info className="w-4 h-4 text-[#16A34A]" />
            <span>How to Install the APK on Android (3 Steps)</span>
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 text-xs">
            {/* Step 1 */}
            <div className={`p-4 rounded-3xl border space-y-2 shadow-xs transition-all ${
              isLush 
                ? 'bg-white border-2 border-[#BBF7D0]' 
                : 'bg-slate-900/60 border-slate-800'
            }`}>
              <div className="w-7 h-7 rounded-xl bg-gradient-to-b from-[#86EFAC] to-[#15803D] text-white flex items-center justify-center font-bold font-game text-xs shadow-xs">
                1
              </div>
              <h4 className={`font-bold font-game ${isLush ? 'text-[#0F172A]' : 'text-slate-100'}`}>
                Tap Download
              </h4>
              <p className={`leading-relaxed text-[11px] ${isLush ? 'text-[#475569]' : 'text-slate-400'}`}>
                Click the <strong className={isLush ? 'text-[#0F172A]' : 'text-white'}>Download Android APK</strong> button above to save <code className={`px-1 rounded font-mono ${
                  isLush ? 'bg-[#DCFCE7] text-[#15803D]' : 'bg-black/40 text-cyan-300'
                }`}>NexPlay.apk</code> to your phone.
              </p>
            </div>

            {/* Step 2 */}
            <div className={`p-4 rounded-3xl border space-y-2 shadow-xs transition-all ${
              isLush 
                ? 'bg-white border-2 border-[#BBF7D0]' 
                : 'bg-slate-900/60 border-slate-800'
            }`}>
              <div className="w-7 h-7 rounded-xl bg-gradient-to-b from-[#38BDF8] to-[#0284C7] text-white flex items-center justify-center font-bold font-game text-xs shadow-xs">
                2
              </div>
              <h4 className={`font-bold font-game ${isLush ? 'text-[#0F172A]' : 'text-slate-100'}`}>
                Open & Allow Source
              </h4>
              <p className={`leading-relaxed text-[11px] ${isLush ? 'text-[#475569]' : 'text-slate-400'}`}>
                Tap the downloaded file in your notification bar. If prompted, toggle on <em>Allow from this source</em> (Chrome / Files).
              </p>
            </div>

            {/* Step 3 */}
            <div className={`p-4 rounded-3xl border space-y-2 shadow-xs transition-all ${
              isLush 
                ? 'bg-white border-2 border-[#BBF7D0]' 
                : 'bg-slate-900/60 border-slate-800'
            }`}>
              <div className="w-7 h-7 rounded-xl bg-gradient-to-b from-[#FDE047] to-[#D97706] text-[#78350F] flex items-center justify-center font-bold font-game text-xs shadow-xs">
                3
              </div>
              <h4 className={`font-bold font-game ${isLush ? 'text-[#0F172A]' : 'text-slate-100'}`}>
                Tap Install & Play
              </h4>
              <p className={`leading-relaxed text-[11px] ${isLush ? 'text-[#475569]' : 'text-slate-400'}`}>
                Tap <strong className={isLush ? 'text-[#0F172A]' : 'text-white'}>Install</strong>. Once complete, launch NexPlay from your home screen and start competing!
              </p>
            </div>
          </div>
        </div>

      </main>
    </div>
  );
}
