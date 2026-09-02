import { useState, useEffect, useRef, useCallback } from 'react';
import { useSocket } from '@/providers/SocketProvider';
import toast from 'react-hot-toast';

interface UseWebRTCVoiceOptions {
  roomId: string;
  enabled: boolean;
}

let cachedIceServers: RTCIceServer[] | null = null;
let lastFetchTime = 0;

const getStaticIceServers = (): RTCConfiguration => {
  const customTurn = process.env.NEXT_PUBLIC_TURN_URL;
  const customUser = process.env.NEXT_PUBLIC_TURN_USERNAME;
  const customCredential = process.env.NEXT_PUBLIC_TURN_CREDENTIAL;

  const servers: RTCIceServer[] = [
    { urls: 'stun:stun.relay.metered.ca:80' },
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
    { urls: 'stun:stun2.l.google.com:19302' },
    { urls: 'stun:stun3.l.google.com:19302' },
    { urls: 'stun:stun4.l.google.com:19302' },
    { urls: 'stun:global.stun.twilio.com:3478' },
  ];

  if (customTurn && customUser && customCredential) {
    servers.push({
      urls: customTurn,
      username: customUser,
      credential: customCredential,
    });
  } else {
    // Metered Dedicated TURN Pool for Mobile-to-Mobile Carrier NAT Traversal
    const meteredUser = '4b845095d4b2dee229adb573';
    const meteredCredential = '1B2B4tS+zEpzL8Gt';

    servers.push({
      urls: 'turns:global.relay.metered.ca:443?transport=tcp',
      username: meteredUser,
      credential: meteredCredential,
    });
    servers.push({
      urls: 'turn:global.relay.metered.ca:443',
      username: meteredUser,
      credential: meteredCredential,
    });
    servers.push({
      urls: 'turn:global.relay.metered.ca:80?transport=tcp',
      username: meteredUser,
      credential: meteredCredential,
    });
    servers.push({
      urls: 'turn:global.relay.metered.ca:80',
      username: meteredUser,
      credential: meteredCredential,
    });
  }

  return {
    iceServers: servers,
    iceCandidatePoolSize: 10,
  };
};

async function getDynamicIceServers(): Promise<RTCConfiguration> {
  const now = Date.now();
  if (cachedIceServers && now - lastFetchTime < 1800000) {
    return { iceServers: cachedIceServers, iceCandidatePoolSize: 10 };
  }
  try {
    const res = await fetch('https://nexplaygame.metered.live/api/v1/turn/credentials?apiKey=24a32e6633768e46f0656b6f4f20d9598cf0');
    if (res.ok) {
      const dynamicServers = await res.json();
      if (Array.isArray(dynamicServers) && dynamicServers.length > 0) {
        cachedIceServers = dynamicServers;
        lastFetchTime = now;
        return { iceServers: dynamicServers, iceCandidatePoolSize: 10 };
      }
    }
  } catch (e) {
    console.warn('[WebRTC] Metered dynamic credentials fallback:', e);
  }
  return getStaticIceServers();
}

export function useWebRTCVoice({ roomId, enabled }: UseWebRTCVoiceOptions) {
  const { socket } = useSocket();
  const [isConnected, setIsConnected] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [isDeafened, setIsDeafened] = useState(false);
  const [isSpeakingLocal, setIsSpeakingLocal] = useState(false);
  const [isSpeakingRemote, setIsSpeakingRemote] = useState(false);
  const [connectionState, setConnectionState] = useState<string>('idle');

  const peerConnectionRef = useRef<RTCPeerConnection | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const remoteAudioRef = useRef<HTMLAudioElement | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const remoteAnalyserRef = useRef<AnalyserNode | null>(null);
  const animationFrameRef = useRef<number | null>(null);
  const remoteAnimationFrameRef = useRef<number | null>(null);
  const pendingCandidatesRef = useRef<RTCIceCandidateInit[]>([]);
  const makingOfferRef = useRef<boolean>(false);
  const isMutedRef = useRef<boolean>(false);
  const isDeafenedRef = useRef<boolean>(false);
  const isEnabledRef = useRef<boolean>(enabled);

  // Keep refs in sync
  useEffect(() => {
    isMutedRef.current = isMuted;
  }, [isMuted]);

  useEffect(() => {
    isDeafenedRef.current = isDeafened;
  }, [isDeafened]);

  useEffect(() => {
    isEnabledRef.current = enabled;
  }, [enabled]);

  // Initialize offscreen remote audio element attached directly to DOM (avoids mobile Safari background suspension)
  useEffect(() => {
    if (typeof window !== 'undefined') {
      let audio = document.getElementById('nexplay-remote-voice-audio') as HTMLAudioElement;
      if (!audio) {
        audio = document.createElement('audio');
        audio.id = 'nexplay-remote-voice-audio';
        audio.autoplay = true;
        audio.setAttribute('playsinline', 'true');
        audio.setAttribute('webkit-playsinline', 'true');
        // Offscreen positioning to avoid WebKit suspending display:none elements
        audio.style.position = 'fixed';
        audio.style.top = '-9999px';
        audio.style.left = '-9999px';
        audio.style.opacity = '0.001';
        audio.style.pointerEvents = 'none';
        document.body.appendChild(audio);
      }
      audio.setAttribute('playsinline', 'true');
      audio.setAttribute('webkit-playsinline', 'true');
      audio.volume = 1.0;
      audio.muted = false;
      remoteAudioRef.current = audio;
    }
  }, []);

  // Safe playback helper that unlocks restricted browser audio contexts
  const playRemoteAudio = useCallback((stream: MediaStream) => {
    if (!remoteAudioRef.current) return;
    const audio = remoteAudioRef.current;
    audio.srcObject = stream;
    audio.muted = false;
    audio.volume = 1.0;

    if (audioContextRef.current && audioContextRef.current.state === 'suspended') {
      audioContextRef.current.resume().catch(() => {});
    }

    const tryPlay = () => {
      audio.play().catch((err) => {
        console.warn('[WebRTC] Audio autoplay blocked. Waiting for user interaction:', err);
      });
    };

    tryPlay();

    const unlock = () => {
      if (audioContextRef.current && audioContextRef.current.state === 'suspended') {
        audioContextRef.current.resume().catch(() => {});
      }
      tryPlay();
    };
    window.addEventListener('click', unlock, { once: true });
    window.addEventListener('touchstart', unlock, { once: true });
  }, []);

  // Local Voice Activity Detection (VAD)
  const setupVoiceActivityDetection = useCallback((stream: MediaStream) => {
    try {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioCtx) return;

      const audioCtx = new AudioCtx();
      if (audioCtx.state === 'suspended') {
        audioCtx.resume().catch(() => {});
      }

      const analyser = audioCtx.createAnalyser();
      analyser.fftSize = 512;
      analyser.smoothingTimeConstant = 0.4;

      const source = audioCtx.createMediaStreamSource(stream);
      source.connect(analyser);

      audioContextRef.current = audioCtx;
      analyserRef.current = analyser;

      const dataArray = new Uint8Array(analyser.frequencyBinCount);

      const checkVolume = () => {
        if (!analyserRef.current) return;
        analyserRef.current.getByteFrequencyData(dataArray);

        let sum = 0;
        for (let i = 0; i < dataArray.length; i++) {
          sum += dataArray[i];
        }
        const average = sum / dataArray.length;

        // Threshold for human voice
        setIsSpeakingLocal(average > 15 && !isMutedRef.current);

        animationFrameRef.current = requestAnimationFrame(checkVolume);
      };

      checkVolume();
    } catch (err) {
      console.warn('[WebRTC] Could not setup local VAD:', err);
    }
  }, []);

  // Remote Voice Activity Detection (VAD)
  const setupRemoteVoiceActivityDetection = useCallback((stream: MediaStream) => {
    try {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioCtx) return;

      const audioCtx = audioContextRef.current || new AudioCtx();
      if (audioCtx.state === 'suspended') {
        audioCtx.resume().catch(() => {});
      }

      const analyser = audioCtx.createAnalyser();
      analyser.fftSize = 512;
      analyser.smoothingTimeConstant = 0.4;

      const source = audioCtx.createMediaStreamSource(stream);
      source.connect(analyser);

      remoteAnalyserRef.current = analyser;
      const dataArray = new Uint8Array(analyser.frequencyBinCount);
      let lastSpokeTime = 0;

      const checkRemoteVolume = () => {
        if (!remoteAnalyserRef.current) return;
        remoteAnalyserRef.current.getByteFrequencyData(dataArray);

        let sum = 0;
        for (let i = 0; i < dataArray.length; i++) {
          sum += dataArray[i];
        }
        const average = sum / dataArray.length;
        const now = Date.now();

        if (average > 12 && !isDeafenedRef.current) {
          lastSpokeTime = now;
          setIsSpeakingRemote(true);
        } else if (now - lastSpokeTime > 500) {
          setIsSpeakingRemote(false);
        }

        remoteAnimationFrameRef.current = requestAnimationFrame(checkRemoteVolume);
      };

      checkRemoteVolume();
    } catch (err) {
      console.warn('[WebRTC] Could not setup remote VAD:', err);
    }
  }, []);

  // Teardown WebRTC connection
  const cleanup = useCallback(() => {
    if (animationFrameRef.current) {
      cancelAnimationFrame(animationFrameRef.current);
      animationFrameRef.current = null;
    }

    if (remoteAnimationFrameRef.current) {
      cancelAnimationFrame(remoteAnimationFrameRef.current);
      remoteAnimationFrameRef.current = null;
    }

    if (audioContextRef.current) {
      audioContextRef.current.close().catch(() => {});
      audioContextRef.current = null;
    }

    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((t) => t.stop());
      localStreamRef.current = null;
    }

    if (peerConnectionRef.current) {
      peerConnectionRef.current.close();
      peerConnectionRef.current = null;
    }

    if (remoteAudioRef.current) {
      remoteAudioRef.current.srcObject = null;
    }

    pendingCandidatesRef.current = [];
    makingOfferRef.current = false;
    setIsConnected(false);
    setIsSpeakingLocal(false);
    setIsSpeakingRemote(false);
    setConnectionState('disconnected');
  }, []);

  // Create and configure RTCPeerConnection with W3C Perfect Negotiation
  const createPeerConnection = useCallback(async () => {
    if (peerConnectionRef.current) return peerConnectionRef.current;
    if (!socket || !roomId) return null;

    const iceConfig = await getDynamicIceServers();
    const pc = new RTCPeerConnection(iceConfig);
    peerConnectionRef.current = pc;

    // Capture microphone with ideal constraints for wide device compatibility
    if (!localStreamRef.current) {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: {
            echoCancellation: true,
            noiseSuppression: true,
            autoGainControl: true,
            channelCount: { ideal: 1 },
            sampleRate: { ideal: 48000 },
          },
          video: false,
        });
        localStreamRef.current = stream;
        setupVoiceActivityDetection(stream);
      } catch (micErr) {
        console.warn('[WebRTC] Microphone permission denied or unavailable:', micErr);
        toast.error('Microphone permission required for voice chat');
        setConnectionState('failed');
        return null;
      }
    }

    // Add local tracks to the peer connection
    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((track) => {
        pc.addTrack(track, localStreamRef.current!);
      });
    }

    // -----------------------------------------------------------------------
    // W3C Perfect Negotiation: onnegotiationneeded
    // -----------------------------------------------------------------------
    pc.onnegotiationneeded = async () => {
      try {
        makingOfferRef.current = true;
        await pc.setLocalDescription();
        console.log('[WebRTC] Sending offer via onnegotiationneeded');
        socket.emit('game:voice-signal', {
          roomId,
          signal: { sdp: pc.localDescription },
        });
      } catch (err) {
        console.error('[WebRTC] onnegotiationneeded error:', err);
      } finally {
        makingOfferRef.current = false;
      }
    };

    // Handle incoming remote tracks
    pc.ontrack = (event) => {
      console.log('[WebRTC] Remote audio track received', event.streams);
      const remoteStream = event.streams?.[0] ?? new MediaStream([event.track]);
      playRemoteAudio(remoteStream);
      setupRemoteVoiceActivityDetection(remoteStream);
    };

    // Relay ICE candidates to remote peer via signaling server
    pc.onicecandidate = (event) => {
      if (event.candidate && socket) {
        socket.emit('game:voice-signal', {
          roomId,
          signal: { candidate: event.candidate },
        });
      }
    };

    // Connection state tracking
    pc.onconnectionstatechange = () => {
      const state = pc.connectionState;
      console.log('[WebRTC] Connection state:', state);
      setConnectionState(state);
      if (state === 'connected') {
        setIsConnected(true);
      } else if (state === 'disconnected' || state === 'failed') {
        setIsConnected(false);
      }
    };

    pc.oniceconnectionstatechange = () => {
      console.log('[WebRTC] ICE connection state:', pc.iceConnectionState);
      if (pc.iceConnectionState === 'failed') {
        console.log('[WebRTC] ICE failed, restarting...');
        try {
          pc.restartIce();
        } catch (e) {
          console.warn('[WebRTC] restartIce not supported:', e);
        }
      }
    };

    setConnectionState('connecting');
    return pc;
  }, [roomId, socket, playRemoteAudio, setupVoiceActivityDetection, setupRemoteVoiceActivityDetection]);

  // Handle incoming signaling messages (Always-on room signaling listener)
  useEffect(() => {
    if (!socket || !roomId) return;

    const handleSignal = async (data: { signal: any; sender: string }) => {
      const { signal, sender } = data || {};
      if (!signal) return;

      const isPolite = socket.id ? socket.id > sender : false;

      try {
        // Peer ready handshake
        if (signal.ready) {
          console.log('[WebRTC] Peer is ready for voice chat');
          if (isEnabledRef.current) {
            let pc = peerConnectionRef.current;
            if (!pc) {
              pc = await createPeerConnection();
            }
            if (pc && !isPolite && pc.signalingState === 'stable') {
              try {
                makingOfferRef.current = true;
                await pc.setLocalDescription();
                socket.emit('game:voice-signal', {
                  roomId,
                  signal: { sdp: pc.localDescription },
                });
              } catch (e) {
                console.warn('[WebRTC] Error initiating offer after ready signal:', e);
              } finally {
                makingOfferRef.current = false;
              }
            }
          }
          return;
        }

        let pc = peerConnectionRef.current;
        if (!pc && isEnabledRef.current) {
          pc = await createPeerConnection();
        }
        if (!pc) return;

        if (signal.sdp) {
          const desc = new RTCSessionDescription(signal.sdp);
          const offerCollision =
            desc.type === 'offer' &&
            (makingOfferRef.current || pc.signalingState !== 'stable');

          const ignoreOffer = !isPolite && offerCollision;

          if (ignoreOffer) {
            console.log('[WebRTC] Impolite peer ignoring colliding offer');
            return;
          }

          if (offerCollision) {
            await Promise.all([
              pc.setLocalDescription({ type: 'rollback' } as any),
              pc.setRemoteDescription(desc),
            ]);
          } else {
            await pc.setRemoteDescription(desc);
          }

          if (desc.type === 'offer') {
            await pc.setLocalDescription();
            console.log('[WebRTC] Sending answer');
            socket.emit('game:voice-signal', {
              roomId,
              signal: { sdp: pc.localDescription },
            });
          }

          // Drain queued candidates now that remote description is set
          while (pendingCandidatesRef.current.length > 0) {
            const cand = pendingCandidatesRef.current.shift();
            if (cand) {
              try {
                await pc.addIceCandidate(new RTCIceCandidate(cand));
              } catch (e) {
                console.warn('[WebRTC] Queued candidate error:', e);
              }
            }
          }
        } else if (signal.candidate) {
          if (pc.remoteDescription && pc.remoteDescription.type) {
            await pc.addIceCandidate(new RTCIceCandidate(signal.candidate)).catch((e) => {
              console.warn('[WebRTC] Add candidate error:', e);
            });
          } else {
            pendingCandidatesRef.current.push(signal.candidate);
          }
        }
      } catch (err) {
        console.warn('[WebRTC] Signal handling error:', err);
      }
    };

    socket.on('game:voice-signal', handleSignal);

    return () => {
      socket.off('game:voice-signal', handleSignal);
    };
  }, [socket, roomId, createPeerConnection]);

  // Main lifecycle: when enabled, create the PC and broadcast ready signal
  useEffect(() => {
    if (!enabled || !socket || !roomId) {
      if (!enabled) cleanup();
      return;
    }

    createPeerConnection().then((pc) => {
      if (pc) {
        console.log('[WebRTC] Peer connection initialized for room:', roomId);
        socket.emit('game:voice-signal', {
          roomId,
          signal: { ready: true },
        });
      }
    });

    return () => {
      cleanup();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, roomId]);

  // Mute control
  const toggleMute = () => {
    if (localStreamRef.current) {
      const audioTrack = localStreamRef.current.getAudioTracks()[0];
      if (audioTrack) {
        audioTrack.enabled = isMuted; // Invert current state
        setIsMuted(!isMuted);
      }
    }
  };

  // Deafen control (Mute incoming sound)
  const toggleDeafen = () => {
    if (remoteAudioRef.current) {
      remoteAudioRef.current.muted = !isDeafened;
      setIsDeafened(!isDeafened);
    }
  };

  return {
    isConnected,
    isMuted,
    isDeafened,
    isSpeakingLocal,
    isSpeakingRemote,
    connectionState,
    toggleMute,
    toggleDeafen,
    disconnect: cleanup,
  };
}
