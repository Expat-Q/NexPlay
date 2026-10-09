import React, { useState, useEffect } from 'react';
import { Download, X, Smartphone, Sparkles, PlusSquare, Share } from 'lucide-react';
import { useTheme } from '@/providers/ThemeProvider';
import { playSound } from '@/utils/sound';

export default function PWAInstallBanner() {
  const { isLush } = useTheme();
  const [deferredPrompt, setDeferredPrompt] = useState<any>(null);
  const [showBanner, setShowBanner] = useState(false);
  const [isIOS, setIsIOS] = useState(false);
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  const [isAndroid, setIsAndroid] = useState(false);

  useEffect(() => {
    // Check if already in standalone mode (already installed)
    const isStandalone = window.matchMedia('(display-mode: standalone)').matches || (window.navigator as any).standalone;
    if (isStandalone) return;

    // Check if dismissed recently
    const dismissed = localStorage.getItem('bsf_pwa_dismissed');
    if (dismissed && Date.now() - parseInt(dismissed) < 3 * 24 * 60 * 60 * 1000) {
      return;
    }

    // User agent detection
    const userAgent = window.navigator.userAgent.toLowerCase();
    const isIosDevice = /iphone|ipad|ipod/.test(userAgent);
    const isAndroidDevice = /android/.test(userAgent);
    setIsIOS(isIosDevice);
    setIsAndroid(isAndroidDevice);

    if (isIosDevice || isAndroidDevice) {
      const timer = setTimeout(() => setShowBanner(true), 3000);
      return () => clearTimeout(timer);
    }

    // Desktop Chrome beforeinstallprompt handler
    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e);
      setShowBanner(true);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    };
  }, []);

  const handleInstallClick = async () => {
    playSound('button');
    if (isIOS) {
      setShowIOSGuide(true);
      return;
    }

    if (isAndroid) {
      // Direct APK download link or trigger download page
      window.location.href = '/downloads/nexplay.apk';
      setShowBanner(false);
      return;
    }

    if (!deferredPrompt) return;

    deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === 'accepted') {
      setShowBanner(false);
    }
    setDeferredPrompt(null);
  };

  const handleDismiss = () => {
    playSound('button');
    setShowBanner(false);
    setShowIOSGuide(false);
    localStorage.setItem('bsf_pwa_dismissed', Date.now().toString());
  };

  if (!showBanner) return null;

  return (
    <>
      <div className="fixed bottom-20 left-4 right-4 z-50 max-w-md mx-auto animate-in slide-in-from-bottom-5 duration-300">
        <div className={`p-3.5 rounded-2xl border-2 shadow-[0_8px_30px_rgba(0,0,0,0.5)] flex items-center justify-between gap-3 ${
          isLush 
            ? 'bg-white/95 border-[#86EFAC] text-[#0F172A]' 
            : 'bg-[#0E1626]/95 border-[#2F69FF]/60 text-white'
        } backdrop-blur-md`}>
          
          {/* App Icon & Details */}
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl overflow-hidden bg-gradient-to-br from-[#10B981] to-[#047857] p-1.5 flex items-center justify-center flex-shrink-0 shadow-md">
              <img src="/assets/cartoon_ui/green/gamepad.png" alt="NexPlay" className="w-full h-full object-contain" />
            </div>
            <div>
              <h4 className="text-xs font-game uppercase tracking-wide flex items-center gap-1.5">
                <span>{isAndroid ? 'DOWNLOAD ANDROID APP' : 'INSTALL NEXPLAY'}</span>
                <Sparkles className="w-3 h-3 text-[#FACC15] animate-pulse" />
              </h4>
              <p className={`text-[10px] font-sans ${isLush ? 'text-[#475569]' : 'text-[#94A3B8]'}`}>
                {isAndroid ? 'Native 120 FPS APK • Sub-50ms Latency' : 'Full-screen gaming on your home screen'}
              </p>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex items-center gap-1.5 flex-shrink-0">
            <button
              onClick={handleInstallClick}
              className={`px-3 py-2 rounded-xl text-[11px] font-game uppercase tracking-wider flex items-center gap-1.5 shadow-md active:scale-95 transition-all ${
                isLush 
                  ? 'bg-gradient-to-b from-[#4ADE80] to-[#16A34A] text-white border-t border-[#86EFAC]' 
                  : 'bg-gradient-to-b from-[#38BDF8] to-[#1D4ED8] text-white border-t border-[#93C5FD]'
              }`}
            >
              <Download className="w-3.5 h-3.5" />
              <span>{isAndroid ? 'DOWNLOAD .APK' : 'INSTALL'}</span>
            </button>

            <button
              onClick={handleDismiss}
              className={`p-1.5 rounded-lg transition-colors ${
                isLush ? 'text-[#94A3B8] hover:text-[#0F172A]' : 'text-[#64748B] hover:text-white'
              }`}
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* iOS Add to Home Screen Instructions Modal */}
      {showIOSGuide && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-end justify-center p-4 select-none animate-in fade-in duration-150">
          <div className="w-full max-w-md p-5 rounded-3xl bg-[#0E1626] border border-[#2F69FF] text-white space-y-4 animate-in slide-in-from-bottom-5 transform-gpu">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-game uppercase text-[#38BDF8] flex items-center gap-2">
                <Smartphone className="w-4 h-4" />
                <span>Install on iPhone / iPad</span>
              </h3>
              <button onClick={() => setShowIOSGuide(false)} className="text-gray-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3 text-xs text-gray-300">
              <div className="flex items-center gap-3 p-2.5 rounded-xl bg-[#080C14] border border-[#1E293B]">
                <div className="w-7 h-7 rounded-lg bg-[#1E293B] flex items-center justify-center font-bold text-white">1</div>
                <div className="flex items-center gap-1.5">
                  <span>Tap the</span>
                  <Share className="w-4 h-4 text-[#38BDF8] inline" />
                  <span className="font-bold text-white">Share button</span>
                  <span>in Safari</span>
                </div>
              </div>

              <div className="flex items-center gap-3 p-2.5 rounded-xl bg-[#080C14] border border-[#1E293B]">
                <div className="w-7 h-7 rounded-lg bg-[#1E293B] flex items-center justify-center font-bold text-white">2</div>
                <div className="flex items-center gap-1.5">
                  <span>Scroll down & tap</span>
                  <PlusSquare className="w-4 h-4 text-[#22C55E] inline" />
                  <span className="font-bold text-white">Add to Home Screen</span>
                </div>
              </div>
            </div>

            <button
              onClick={handleDismiss}
              className="w-full py-3 rounded-xl bg-gradient-to-b from-[#38BDF8] to-[#1D4ED8] text-white font-game text-xs uppercase"
            >
              GOT IT
            </button>
          </div>
        </div>
      )}
    </>
  );
}
