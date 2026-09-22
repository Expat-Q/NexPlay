import React, { createContext, useContext, useEffect, useState, ReactNode, useCallback } from 'react';
import { useRouter } from 'next/router';

declare global {
  interface Window {
    Telegram?: {
      WebApp?: {
        ready: () => void;
        expand: () => void;
        close: () => void;
        isExpanded: boolean;
        viewportHeight: number;
        viewportStableHeight: number;
        headerColor: string;
        backgroundColor: string;
        setHeaderColor: (color: string) => void;
        setBackgroundColor: (color: string) => void;
        enableClosingConfirmation: () => void;
        disableClosingConfirmation: () => void;
        isClosingConfirmationEnabled: boolean;
        BackButton: {
          isVisible: boolean;
          show: () => void;
          hide: () => void;
          onClick: (cb: () => void) => void;
          offClick: (cb: () => void) => void;
        };
        MainButton: {
          text: string;
          color: string;
          textColor: string;
          isVisible: boolean;
          isActive: boolean;
          isProgressVisible: boolean;
          setText: (text: string) => void;
          show: () => void;
          hide: () => void;
          enable: () => void;
          disable: () => void;
          showProgress: (leaveActive?: boolean) => void;
          hideProgress: () => void;
          onClick: (cb: () => void) => void;
          offClick: (cb: () => void) => void;
          setParams: (params: { text?: string; color?: string; text_color?: string; is_active?: boolean; is_visible?: boolean }) => void;
        };
        HapticFeedback: {
          impactOccurred: (style: 'light' | 'medium' | 'heavy' | 'rigid' | 'soft') => void;
          notificationOccurred: (type: 'error' | 'success' | 'warning') => void;
          selectionChanged: () => void;
        };
        openLink: (url: string, options?: { try_instant_view?: boolean }) => void;
        openTelegramLink: (url: string) => void;
        openInvoice: (url: string, callback?: (status: string) => void) => void;
        shareToStory?: (media_url: string, params?: Record<string, any>) => void;
        initData: string;
        initDataUnsafe: {
          query_id?: string;
          user?: {
            id: number;
            first_name: string;
            last_name?: string;
            username?: string;
            language_code?: string;
            is_premium?: boolean;
            photo_url?: string;
          };
          receiver?: any;
          chat?: {
            id: number;
            type: string;
            title: string;
            username?: string;
            photo_url?: string;
          };
          chat_type?: 'sender' | 'private' | 'group' | 'supergroup' | 'channel';
          chat_instance?: string;
          start_param?: string;
          auth_date: number;
          hash: string;
        };
        platform: string;
        version: string;
        colorScheme: 'light' | 'dark';
        themeParams: Record<string, any>;
        isVersionAtLeast: (version: string) => boolean;
        sendData: (data: string) => void;
        switchInlineQuery: (query: string, choose_chat_types?: string[]) => void;
      };
    };
  }
}

export interface TelegramUser {
  id: number;
  first_name: string;
  last_name?: string;
  username?: string;
  photo_url?: string;
  is_premium?: boolean;
}

export interface TelegramSDKContextType {
  isTelegram: boolean;
  isReady: boolean;
  tgUser: TelegramUser | null;
  startParam: string | null;
  chatInstance: string | null;
  chatType: string | null;
  hapticImpact: (style?: 'light' | 'medium' | 'heavy' | 'rigid' | 'soft') => void;
  hapticNotification: (type: 'error' | 'success' | 'warning') => void;
  hapticSelection: () => void;
  shareGameToChat: (text: string, gameUrl?: string) => void;
  openTelegramLink: (url: string) => void;
  closeMiniApp: () => void;
}

const TelegramSDKContext = createContext<TelegramSDKContextType>({
  isTelegram: false,
  isReady: false,
  tgUser: null,
  startParam: null,
  chatInstance: null,
  chatType: null,
  hapticImpact: () => {},
  hapticNotification: () => {},
  hapticSelection: () => {},
  shareGameToChat: () => {},
  openTelegramLink: () => {},
  closeMiniApp: () => {},
});

export const useTelegramSDK = () => useContext(TelegramSDKContext);

export const TelegramSDKProvider = ({ children }: { children: ReactNode }) => {
  const router = useRouter();
  const [isTelegram, setIsTelegram] = useState(false);
  const [isReady, setIsReady] = useState(false);
  const [tgUser, setTgUser] = useState<TelegramUser | null>(null);
  const [startParam, setStartParam] = useState<string | null>(null);
  const [chatInstance, setChatInstance] = useState<string | null>(null);
  const [chatType, setChatType] = useState<string | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const tg = window.Telegram?.WebApp;
    const urlParams = new URLSearchParams(window.location.search);
    const hasTgParam = urlParams.has('tgWebAppPlatform') || urlParams.has('tgWebAppData') || urlParams.has('platform') && urlParams.get('platform') === 'telegram';

    if (tg || hasTgParam) {
      setIsTelegram(true);

      if (tg) {
        try {
          tg.ready();
          tg.expand();
          tg.setHeaderColor('#070D1B');
          tg.setBackgroundColor('#070D1B');
          tg.enableClosingConfirmation();

          const unsafe = tg.initDataUnsafe;
          if (unsafe?.user) {
            setTgUser(unsafe.user);

            const displayName = unsafe.user.username 
              ? `@${unsafe.user.username}` 
              : `${unsafe.user.first_name} ${unsafe.user.last_name || ''}`.trim();

            localStorage.setItem('bsf_tg_user_id', String(unsafe.user.id));
            localStorage.setItem('bsf_custom_username', displayName);
            if (unsafe.user.photo_url) {
              localStorage.setItem('bsf_user_avatar', unsafe.user.photo_url);
            }
          }

          if (unsafe?.start_param) {
            setStartParam(unsafe.start_param);
            // Handle deep link routing if start_param is provided (e.g. tourney_123 or match_456)
            handleStartParamRouting(unsafe.start_param);
          }

          if (unsafe?.chat_instance) {
            setChatInstance(unsafe.chat_instance);
          }

          if (unsafe?.chat_type) {
            setChatType(unsafe.chat_type);
          }

          setIsReady(true);
        } catch (err) {
          console.warn('[Telegram SDK] Init error:', err);
        }
      }
    }
  }, []);

  const handleStartParamRouting = (param: string) => {
    if (!param) return;
    if (param.startsWith('tourney_')) {
      const tourneyId = param.replace('tourney_', '');
      router.push(`/tournaments/${tourneyId}`);
    } else if (param.startsWith('match_')) {
      const matchId = param.replace('match_', '');
      router.push(`/game/chess/play?matchId=${matchId}&platform=telegram`);
    } else if (param.startsWith('challenge_')) {
      const challengeId = param.replace('challenge_', '');
      router.push(`/battle/${challengeId}`);
    }
  };

  // Sync Telegram BackButton with Next.js navigation
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const tg = window.Telegram?.WebApp;
    if (!tg?.BackButton) return;

    const handleBack = () => {
      if (window.history.length > 1) {
        router.back();
      } else {
        router.push('/');
      }
    };

    if (router.pathname !== '/' && router.pathname !== '/game') {
      tg.BackButton.show();
      tg.BackButton.onClick(handleBack);
    } else {
      tg.BackButton.hide();
    }

    return () => {
      tg.BackButton.offClick(handleBack);
    };
  }, [router.pathname]);

  const hapticImpact = useCallback((style: 'light' | 'medium' | 'heavy' | 'rigid' | 'soft' = 'medium') => {
    if (typeof window !== 'undefined' && window.Telegram?.WebApp?.HapticFeedback) {
      try {
        window.Telegram.WebApp.HapticFeedback.impactOccurred(style);
      } catch (e) {
        // Fallback or ignore
      }
    }
  }, []);

  const hapticNotification = useCallback((type: 'error' | 'success' | 'warning') => {
    if (typeof window !== 'undefined' && window.Telegram?.WebApp?.HapticFeedback) {
      try {
        window.Telegram.WebApp.HapticFeedback.notificationOccurred(type);
      } catch (e) {
        // Fallback or ignore
      }
    }
  }, []);

  const hapticSelection = useCallback(() => {
    if (typeof window !== 'undefined' && window.Telegram?.WebApp?.HapticFeedback) {
      try {
        window.Telegram.WebApp.HapticFeedback.selectionChanged();
      } catch (e) {
        // Fallback or ignore
      }
    }
  }, []);

  const shareGameToChat = useCallback((text: string, gameUrl?: string) => {
    const appUrl = gameUrl || (typeof window !== 'undefined' ? window.location.href : 'https://t.me/NexPlayGameBot/app');
    const shareUrl = `https://t.me/share/url?url=${encodeURIComponent(appUrl)}&text=${encodeURIComponent(text)}`;
    if (typeof window !== 'undefined') {
      if (window.Telegram?.WebApp?.openTelegramLink) {
        window.Telegram.WebApp.openTelegramLink(shareUrl);
      } else {
        window.open(shareUrl, '_blank');
      }
    }
  }, []);

  const openTelegramLink = useCallback((url: string) => {
    if (typeof window !== 'undefined') {
      if (window.Telegram?.WebApp?.openTelegramLink) {
        window.Telegram.WebApp.openTelegramLink(url);
      } else {
        window.open(url, '_blank');
      }
    }
  }, []);

  const closeMiniApp = useCallback(() => {
    if (typeof window !== 'undefined' && window.Telegram?.WebApp?.close) {
      window.Telegram.WebApp.close();
    }
  }, []);

  return (
    <TelegramSDKContext.Provider
      value={{
        isTelegram,
        isReady,
        tgUser,
        startParam,
        chatInstance,
        chatType,
        hapticImpact,
        hapticNotification,
        hapticSelection,
        shareGameToChat,
        openTelegramLink,
        closeMiniApp,
      }}
    >
      {children}
    </TelegramSDKContext.Provider>
  );
};
