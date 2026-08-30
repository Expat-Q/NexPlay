import { useState, useEffect, useRef, useCallback } from 'react';
import { useSocket } from '@/providers/SocketProvider';
import toast from 'react-hot-toast';

interface UseWebRTCVoiceOptions {
  roomId: string;
  enabled: boolean;
}

const getIceServers = (): RTCConfiguration => {
  const customTurn = process.env.NEXT_PUBLIC_TURN_URL;
  const customUser = process.env.NEXT_PUBLIC_TURN_USERNAME;
  const customCredential = process.env.NEXT_PUBLIC_TURN_CREDENTIAL;

  const servers: RTCIceServer[] = [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
    { urls: 'stun:stun2.l.google.com:19302' },
    { urls: 'stun:global.stun.twilio.com:3478' },
  ];

  if (customTurn) {
    servers.push({
      urls: customTurn,
      username: customUser,
      credential: customCredential,
    });
  } else {
    // OpenRelay public metered TURN fallback for NAT traversal behind symmetric mobile firewalls
    servers.push({
      urls: 'turn:openrelay.metered.ca:80',
      username: 'openrelay',
      credential: 'openrelay',
    });
    servers.push({
      urls: 'turn:openrelay.metered.ca:443',
      username: 'openrelay',
      credential: 'openrelay',
    });
    servers.push({
      urls: 'turn:openrelay.metered.ca:443?transport=tcp',
      username: 'openrelay',
      credential: 'openrelay',
    });
  }

  return {
    iceServers: servers,
    iceCandidatePoolSize: 10,
  };
};

/**
 * Optimizes Opus codec parameters in the SDP:
 * - usedtx=1: Discontinuous Transmission (stops sending audio packets during silence, eliminating ringing/echo loops)
 * - stereo=0;sprop-stereo=0: Clamps to mono to prevent stereo phase cancellation feedback
 * - useinbandfec=1: Enables forward error correction for packet loss resilience
 */
const optimizeOpusSdp = (sdp?: string): string => {
  if (!sdp) return '';
  return sdp.replace(/a=fmtp:(\d+) minptime=\d+;useinbandfec=\d+/gi, (match) => {
    return `${match};usedtx=1;stereo=0;sprop-stereo=0`;
  }).replace(/a=rtpmap:(\d+) opus\/48000\/2/gi, (match) => {
    return `${match}\r\na=fmtp:$1 usedtx=1;stereo=0;sprop-stereo=0;useinbandfec=1`;
  });
};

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
  const animationFrameRef = useRef<number | null>(null);
  const pendingCandidatesRef = useRef<RTCIceCandidateInit[]>([]);
  const makingOfferRef = useRef<boolean>(false);
  const isPoliteRef = useRef<boolean>(false);
  const isMutedRef = useRef<boolean>(false);

  // Keep isMuted ref in sync
  useEffect(() => {
    isMutedRef.current = isMuted;
  }, [isMuted]);

  // Initialize hidden remote audio element attached directly to DOM (crucial for mobile/iOS/Android playback)
  useEffect(() => {
    if (typeof window !== 'undefined') {
      let audio = document.getElementById('nexplay-remote-voice-audio') as HTMLAudioElement;
      if (!audio) {
        audio = document.createElement('audio');
        audio.id = 'nexplay-remote-voice-audio';
        audio.autoplay = true;
        audio.setAttribute('playsinline', 'true');
        audio.style.display = 'none';
        document.body.appendChild(audio);
      }
      audio.volume = 0.85; // Slight attenuation to avoid physical speaker -> mic feedback
      audio.muted = false;
      remoteAudioRef.current = audio;
    }
  }, []);

  // Safe playback helper that unlocks restricted browser audio contexts
  const playRemoteAudio = useCallback((stream: MediaStream) => {
    if (!remoteAudioRef.current) return;
    const audio = remoteAudioRef.current;
    audio.srcObject = stream;
    audio.play().catch((err) => {
      console.warn('[WebRTC] Audio autoplay blocked. Unlocking on next user gesture:', err);
      const unlock = () => {
        audio.play().catch(() => {});
        document.removeEventListener('click', unlock);
        document.removeEventListener('touchstart', unlock);
      };
      document.addEventListener('click', unlock, { once: true });
      document.addEventListener('touchstart', unlock, { once: true });
    });
  }, []);

  // Voice Activity Detection (VAD)
  const setupVoiceActivityDetection = useCallback((stream: MediaStream) => {
    try {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioCtx) return;

      const audioCtx = new AudioCtx();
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
      console.warn('[WebRTC] Could not setup VAD:', err);
    }
  }, []);

  // Teardown WebRTC connection
  const cleanup = useCallback(() => {
    if (animationFrameRef.current) {
      cancelAnimationFrame(animationFrameRef.current);
      animationFrameRef.current = null;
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

  // Create and configure RTCPeerConnection with W3C Perfect Negotiation via onnegotiationneeded
  const createPeerConnection = useCallback(async () => {
    if (peerConnectionRef.current) return peerConnectionRef.current;
    if (!socket || !roomId) return null;

    const pc = new RTCPeerConnection(getIceServers());
    peerConnectionRef.current = pc;

    // Capture microphone with strict hardware Acoustic Echo Cancellation and Noise Suppression
    if (!localStreamRef.current) {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: {
            echoCancellation: true,
            noiseSuppression: true,
            autoGainControl: true,
            channelCount: 1, // Mono channel to eliminate stereophonic ringing feedback
            sampleRate: 48000,
            sampleSize: 16,
          } as MediaTrackConstraints,
          video: false,
        });
        localStreamRef.current = stream;
        setupVoiceActivityDetection(stream);
      } catch (micErr) {
        console.warn('[WebRTC] Microphone permission denied:', micErr);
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
        const offer = await pc.createOffer();
        const optimizedOffer = new RTCSessionDescription({
          type: offer.type,
          sdp: optimizeOpusSdp(offer.sdp),
        });
        await pc.setLocalDescription(optimizedOffer);
        console.log('[WebRTC] Sending optimized offer via onnegotiationneeded');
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
      setIsSpeakingRemote(true);
    };

    // Relay ICE candidates to remote peer via signaling server
    pc.onicecandidate = (event) => {
      if (event.candidate && socket) {
        socket.emit('game:voice-signal', {
          roomId,
          signal: { candidate: event.candidate.toJSON() },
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
        pc.restartIce();
      }
    };

    setConnectionState('connecting');
    return pc;
  }, [roomId, socket, playRemoteAudio, setupVoiceActivityDetection]);

  // Handle incoming signaling messages (Perfect Negotiation / Polite Peer)
  useEffect(() => {
    if (!socket || !roomId || !enabled) return;

    const handleSignal = async (data: { signal: any; sender: string }) => {
      const { signal, sender } = data || {};
      if (!signal) return;

      const isPolite = socket.id ? socket.id > sender : false;
      isPoliteRef.current = isPolite;

      try {
        let pc = peerConnectionRef.current;
        if (!pc) {
          pc = await createPeerConnection();
          if (!pc) return;
        }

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

          await pc.setRemoteDescription(desc);

          if (desc.type === 'offer') {
            const answer = await pc.createAnswer();
            const optimizedAnswer = new RTCSessionDescription({
              type: answer.type,
              sdp: optimizeOpusSdp(answer.sdp),
            });
            await pc.setLocalDescription(optimizedAnswer);
            console.log('[WebRTC] Sending optimized answer');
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
  }, [socket, roomId, enabled, createPeerConnection]);

  // Main lifecycle: when enabled, create the PC
  useEffect(() => {
    if (!enabled || !socket || !roomId) {
      if (!enabled) cleanup();
      return;
    }

    createPeerConnection().then((pc) => {
      if (pc) {
        console.log('[WebRTC] Peer connection initialized with Echo Cancellation');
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
