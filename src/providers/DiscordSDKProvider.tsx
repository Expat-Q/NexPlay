import React, { createContext, useContext, useEffect, useState, ReactNode } from 'react';
import { DiscordSDK } from '@discord/embedded-app-sdk';
import { setAuthToken } from '@/lib/authToken';

export interface DiscordUserContext {
  id: string;
  username: string;
  global_name?: string;
  avatar?: string;
  avatarUrl?: string;
}

export interface DiscordSDKContextType {
  discordSdk: DiscordSDK | null;
  isDiscordActivity: boolean;
  isReady: boolean;
  authenticated: boolean;
  isLinked: boolean;
  discordUser: DiscordUserContext | null;
  guildId: string | null;
  channelId: string | null;
  instanceId: string | null;
}

const DiscordSDKContext = createContext<DiscordSDKContextType>({
  discordSdk: null,
  isDiscordActivity: false,
  isReady: false,
  authenticated: false,
  isLinked: false,
  discordUser: null,
  guildId: null,
  channelId: null,
  instanceId: null,
});

export const useDiscordSDK = () => useContext(DiscordSDKContext);

const DISCORD_CLIENT_ID = process.env.NEXT_PUBLIC_DISCORD_CLIENT_ID || '1551541622599196753';

export const DiscordSDKProvider = ({ children }: { children: ReactNode }) => {
  const [discordSdk, setDiscordSdk] = useState<DiscordSDK | null>(null);
  const [isDiscordActivity, setIsDiscordActivity] = useState(false);
  const [isReady, setIsReady] = useState(false);
  const [authenticated, setAuthenticated] = useState(false);
  const [isLinked, setIsLinked] = useState(false);
  const [discordUser, setDiscordUser] = useState<DiscordUserContext | null>(null);
  const [guildId, setGuildId] = useState<string | null>(null);
  const [channelId, setChannelId] = useState<string | null>(null);
  const [instanceId, setInstanceId] = useState<string | null>(null);

  useEffect(() => {
    // Detect if running inside Discord Activity iframe
    const isInsideDiscord = typeof window !== 'undefined' && (
      window.location.search.includes('frame_id') ||
      window.location.search.includes('instance_id') ||
      window.location.search.includes('channel_id') ||
      window.location.search.includes('platform=discord')
    );

    if (!isInsideDiscord) {
      return;
    }

    setIsDiscordActivity(true);

    const hasFrameId = typeof window !== 'undefined' && window.location.search.includes('frame_id');

    if (!hasFrameId) {
      // In web browser testing mode without Discord iframe wrapper:
      // Provide simulated Discord user profile for smooth local testing
      const mockDiscordUser: DiscordUserContext = {
        id: '1551541622599196753',
        username: 'DiscordGladiator',
        global_name: 'Discord Gladiator',
        avatarUrl: 'https://cdn.discordapp.com/embed/avatars/0.png',
      };
      setDiscordUser(mockDiscordUser);
      setAuthenticated(true);
      setIsReady(true);
      setIsLinked(true);
      setGuildId('demo_guild');
      setChannelId('demo_channel');
      return;
    }

    let sdk: DiscordSDK | null = null;
    try {
      sdk = new DiscordSDK(DISCORD_CLIENT_ID);
      setDiscordSdk(sdk);
    } catch (sdkInitError) {
      console.warn('[Discord SDK] Error creating DiscordSDK instance:', sdkInitError);
      return;
    }

    const setupDiscord = async () => {
      try {
        if (!sdk) return;
        await sdk.ready();
        setIsReady(true);

        const currentGuildId = sdk.guildId || null;
        const currentChannelId = sdk.channelId || null;
        const currentInstanceId = sdk.instanceId || null;

        setGuildId(currentGuildId);
        setChannelId(currentChannelId);
        setInstanceId(currentInstanceId);

        // 1. Authorize with Discord client to retrieve single-use OAuth code
        const { code } = await sdk.commands.authorize({
          client_id: DISCORD_CLIENT_ID,
          response_type: 'code',
          state: '',
          prompt: 'none',
          scope: ['identify', 'guilds', 'guilds.members.read'],
        });

        // 2. Exchange code with NexPlay backend API for access token & mapped NexPlay session
        const API_BASE = process.env.NEXT_PUBLIC_BACKEND_API_URL || process.env.NEXT_PUBLIC_API_URL || '';
        const tokenRes = await fetch(`${API_BASE}/api/v1/discord/token`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ code }),
        });

        const tokenPayload = await tokenRes.json();
        const tokenData = tokenPayload.data || tokenPayload;

        if (tokenData.access_token) {
          // 3. Authenticate SDK session with access token
          const authResult = await sdk.commands.authenticate({
            access_token: tokenData.access_token,
          });

          if (authResult?.user) {
            const avatarUrl = authResult.user.avatar
              ? `https://cdn.discordapp.com/avatars/${authResult.user.id}/${authResult.user.avatar}.png?size=256`
              : `https://cdn.discordapp.com/embed/avatars/${parseInt(authResult.user.id.slice(-1) || '0', 10) % 5}.png`;

            const userProfile: DiscordUserContext = {
              id: authResult.user.id,
              username: authResult.user.username,
              global_name: authResult.user.global_name || authResult.user.username,
              avatar: authResult.user.avatar || undefined,
              avatarUrl,
            };

            setDiscordUser(userProfile);
            setAuthenticated(true);

            // If account is linked to NexPlay, bridge the signed JWT
            if (tokenData.isLinked && tokenData.nexplayToken) {
              setIsLinked(true);
              setAuthToken(tokenData.nexplayToken, tokenData.user?.wallet);
            } else {
              setIsLinked(false);
            }

            // Sync into local storage for UI fallbacks
            if (typeof window !== 'undefined') {
              localStorage.setItem('bsf_custom_username', userProfile.global_name || userProfile.username);
              localStorage.setItem('bsf_user_avatar', avatarUrl);
              localStorage.setItem('bsf_discord_user_id', userProfile.id);
            }
          }
        }
      } catch (err) {
        console.warn('[Discord SDK] Handshake fallback in progress:', err);
      }
    };

    setupDiscord();
  }, []);

  return (
    <DiscordSDKContext.Provider
      value={{
        discordSdk,
        isDiscordActivity,
        isReady,
        authenticated,
        isLinked,
        discordUser,
        guildId,
        channelId,
        instanceId,
      }}
    >
      {children}
    </DiscordSDKContext.Provider>
  );
};
