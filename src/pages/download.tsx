import React, { useState, useEffect } from 'react';
import Head from 'next/head';
import { useRouter } from 'next/router';
import { useTheme } from '@/providers/ThemeProvider';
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
  Info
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
    <div className={`min-h-screen pb-16 font-sans ${isLush ? 'bg-[#06110a] text-slate-100' : 'bg-[#07090e] text-slate-100'}`}>
      <Head>
        <title>Download NexPlay Mobile App | Android APK & PWA</title>
        <meta name="description" content="Download the native Android APK for NexPlay with 120 FPS hardware acceleration and sub-50ms multiplayer latency." />
      </Head>

      {/* Header */}
      <header className={`sticky top-0 z-30 border-b backdrop-blur-xl px-4 py-3.5 flex items-center justify-between ${
        isLush ? 'bg-[#0a1811]/90 border-emerald-800/40' : 'bg-slate-950/90 border-slate-800/60'
      }`}>
        <div className="flex items-center gap-3">
          <button
            onClick={() => router.push('/')}
            className={`p-2 rounded-xl border transition-all active:scale-95 ${
              isLush ? 'bg-emerald-950/60 border-emerald-700/50 hover:bg-emerald-900/60 text-emerald-300' : 'bg-slate-900/80 border-slate-800 hover:bg-slate-800 text-slate-300'
            }`}
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div>
            <div className="flex items-center gap-2">
              <Smartphone className={`w-5 h-5 ${isLush ? 'text-emerald-400' : 'text-cyan-400'}`} />
              <h1 className="font-black text-lg tracking-tight">Download NexPlay App</h1>
            </div>
            <p className="text-xs text-slate-400">Native Android APK & Mobile Installation</p>
          </div>
        </div>
      </header>

      {/* Main Container */}
      <main className="max-w-2xl mx-auto px-4 py-6 space-y-6">
        
        {/* Hero Card */}
        <div className={`relative overflow-hidden rounded-3xl border p-6 text-center space-y-4 shadow-2xl ${
          isLush 
            ? 'bg-gradient-to-br from-emerald-950/70 via-emerald-900/30 to-slate-950 border-emerald-700/40' 
            : 'bg-gradient-to-br from-cyan-950/60 via-slate-900/70 to-purple-950/40 border-slate-800'
        }`}>
          <div className="w-16 h-16 mx-auto rounded-3xl bg-gradient-to-tr from-[#22C55E] to-[#00E5FF] p-1 shadow-lg">
            <img
              src="/NEXPLAY_logo.jpg"
              alt="NexPlay App Icon"
              className="w-full h-full object-cover rounded-[20px]"
            />
          </div>

          <div className="space-y-1">
            <h2 className="text-2xl font-black text-white">NexPlay for Android</h2>
            <p className="text-xs text-slate-300 max-w-md mx-auto leading-relaxed">
              Experience the best mobile gaming experience with native 120 FPS rendering, zero-lag WebRTC voice channels, and continuous on-chain NFT gating.
            </p>
          </div>

          {/* Primary APK Download Button */}
          <div className="pt-2 flex flex-col sm:flex-row items-center justify-center gap-3">
            <a
              href="/downloads/nexplay.apk"
              download="NexPlay.apk"
              className={`w-full sm:w-auto px-6 py-3.5 rounded-2xl font-game font-bold text-sm flex items-center justify-center gap-2.5 shadow-xl transition-all active:scale-95 ${
                isLush 
                  ? 'bg-gradient-to-r from-emerald-500 to-green-600 text-black hover:brightness-110 shadow-emerald-900/40' 
                  : 'bg-gradient-to-r from-cyan-500 to-blue-600 text-white hover:brightness-110 shadow-cyan-900/40'
              }`}
            >
              <Download className="w-5 h-5" />
              <span>Download Android APK (30 MB)</span>
            </a>

            <button
              onClick={() => router.push('/')}
              className="w-full sm:w-auto px-5 py-3.5 rounded-2xl border border-slate-700 hover:bg-slate-800 text-xs font-semibold text-slate-300 transition-colors"
            >
              Open Web App
            </button>
          </div>

          <div className="flex items-center justify-center gap-4 text-[11px] text-slate-400 font-mono pt-1">
            <span className="flex items-center gap-1">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
              <span>Verified & Safe</span>
            </span>
            <span>•</span>
            <span>v2.4.0 (Latest Release)</span>
            <span>•</span>
            <span>Base L2 Native</span>
          </div>
        </div>

        {/* QR Code Card for Desktop Users */}
        <div className={`p-5 rounded-3xl border flex flex-col sm:flex-row items-center gap-5 ${
          isLush ? 'bg-[#0d2319]/80 border-emerald-800/40' : 'bg-slate-900/80 border-slate-800'
        }`}>
          <div className="p-3 bg-white rounded-2xl shrink-0 shadow-md">
            <QRCode value={currentUrl} size={110} />
          </div>
          <div className="space-y-1.5 text-center sm:text-left">
            <div className="flex items-center justify-center sm:justify-start gap-1.5 text-xs font-bold text-slate-200">
              <QrCode className="w-4 h-4 text-cyan-400" />
              <span>Scan to Download on Mobile</span>
            </div>
            <p className="text-xs text-slate-400 leading-relaxed">
              Open your phone camera or QR scanner to download and install the NexPlay Android APK directly to your device.
            </p>
          </div>
        </div>

        {/* Installation Instructions */}
        <div className="space-y-3">
          <h3 className="text-sm font-bold text-slate-200 flex items-center gap-2">
            <Info className="w-4 h-4 text-emerald-400" />
            <span>How to Install the APK on Android (3 Steps)</span>
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
            <div className={`p-4 rounded-2xl border space-y-2 ${isLush ? 'bg-[#0d2319]/60 border-emerald-800/30' : 'bg-slate-900/60 border-slate-800'}`}>
              <div className="w-6 h-6 rounded-lg bg-emerald-500/20 text-emerald-400 flex items-center justify-center font-bold font-mono text-xs">
                1
              </div>
              <h4 className="font-bold text-slate-100">Tap Download</h4>
              <p className="text-slate-400 leading-relaxed text-[11px]">
                Click the <strong>Download Android APK</strong> button above to save <code className="text-cyan-300">NexPlay.apk</code> to your phone.
              </p>
            </div>

            <div className={`p-4 rounded-2xl border space-y-2 ${isLush ? 'bg-[#0d2319]/60 border-emerald-800/30' : 'bg-slate-900/60 border-slate-800'}`}>
              <div className="w-6 h-6 rounded-lg bg-cyan-500/20 text-cyan-400 flex items-center justify-center font-bold font-mono text-xs">
                2
              </div>
              <h4 className="font-bold text-slate-100">Open & Allow Source</h4>
              <p className="text-slate-400 leading-relaxed text-[11px]">
                Tap the downloaded file in your notification bar. If prompted, toggle on <em>Allow from this source</em> (Chrome / Files).
              </p>
            </div>

            <div className={`p-4 rounded-2xl border space-y-2 ${isLush ? 'bg-[#0d2319]/60 border-emerald-800/30' : 'bg-slate-900/60 border-slate-800'}`}>
              <div className="w-6 h-6 rounded-lg bg-amber-500/20 text-amber-400 flex items-center justify-center font-bold font-mono text-xs">
                3
              </div>
              <h4 className="font-bold text-slate-100">Tap Install & Launch</h4>
              <p className="text-slate-400 leading-relaxed text-[11px]">
                Tap <strong>Install</strong>. Once complete, launch NexPlay from your home screen and start competing!
              </p>
            </div>
          </div>
        </div>

      </main>
    </div>
  );
}
