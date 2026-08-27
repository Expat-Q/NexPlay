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

  // Initialize hidden remote audio element attached directly to DOM (crucial for mobile/iOS/Android playback)
  useEffect(() => {
    if (typeof window !== 'undefined') {
      let audio = document.getElementById('bsf-remote-voice-audio') as HTMLAudioElement;
      if (!audio) {
        audio = document.createElement('audio');
        audio.id = 'bsf-remote-voice-audio';
        audio.autoplay = true;
        audio.setAttribute('playsinline', 'true');
        audio.style.display = 'none';
        document.body.appendChild(audio);
      }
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
        setIsSpeakingLocal(average > 15 && !isMuted);

        animationFrameRef.current = requestAnimationFrame(checkVolume);
      };

      checkVolume();
    } catch (err) {
      console.warn('[WebRTC] Could not setup VAD:', err);
    }
  }, [isMuted]);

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

    setIsConnected(false);
    setIsSpeakingLocal(false);
    setIsSpeakingRemote(false);
    setConnectionState('disconnected');
  }, []);

  // Start voice session
  const startVoice = useCallback(async () => {
    if (!socket || !roomId) return;

    try {
      setConnectionState('connecting');
      console.log('[WebRTC] Requesting microphone access...');

      // 1. Capture microphone
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
        video: false,
      });

      localStreamRef.current = stream;
      setupVoiceActivityDetection(stream);

      // 2. Initialize RTCPeerConnection with STUN and TURN configurations
      const pc = new RTCPeerConnection(getIceServers());
      peerConnectionRef.current = pc;

      // Add local audio tracks to peer connection
      stream.getTracks().forEach((track) => {
        pc.addTrack(track, stream);
      });

      // 3. Handle remote audio track
      pc.ontrack = (event) => {
        console.log('[WebRTC] Remote audio track received', event.streams);
        const remoteStream = event.streams && event.streams[0] ? event.streams[0] : new MediaStream([event.track]);
        playRemoteAudio(remoteStream);
        setIsSpeakingRemote(true);
      };

      // 4. Handle ICE candidates
      pc.onicecandidate = (event) => {
        if (event.candidate && socket) {
          socket.emit('game:voice-signal', {
            roomId,
            signal: { candidate: event.candidate },
          });
        }
      };

      pc.onconnectionstatechange = () => {
        console.log('[WebRTC] Connection state:', pc.connectionState);
        setConnectionState(pc.connectionState);
        if (pc.connectionState === 'connected') {
          setIsConnected(true);
        } else if (pc.connectionState === 'disconnected' || pc.connectionState === 'failed') {
          setIsConnected(false);
        }
      };

      // 5. Create and send offer
      const offer = await pc.createOffer({
        offerToReceiveAudio: true,
        offerToReceiveVideo: false,
      });
      await pc.setLocalDescription(offer);

      socket.emit('game:voice-signal', {
        roomId,
        signal: { sdp: pc.localDescription },
      });
    } catch (err: any) {
      console.error('[WebRTC] Microphone error:', err);
      toast.error('Microphone permission required for voice chat');
      setConnectionState('failed');
    }
  }, [socket, roomId, setupVoiceActivityDetection, playRemoteAudio]);

  // Handle incoming signaling messages
  useEffect(() => {
    if (!socket || !roomId) return;

    const handleSignal = async (data: { signal: any; sender: string }) => {
      const { signal } = data;
      let pc = peerConnectionRef.current;

      try {
        if (signal.sdp) {
          if (!pc) {
            // Received offer from peer, initialize receiver PC
            const newPc = new RTCPeerConnection(getIceServers());
            peerConnectionRef.current = newPc;
            pc = newPc;

            // Try to capture local audio stream if not yet captured
            if (!localStreamRef.current) {
              try {
                const stream = await navigator.mediaDevices.getUserMedia({
                  audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
                  video: false,
                });
                localStreamRef.current = stream;
                setupVoiceActivityDetection(stream);
              } catch (micErr) {
                console.warn('[WebRTC] Receiver mic permission deferred:', micErr);
              }
            }

            if (localStreamRef.current) {
              localStreamRef.current.getTracks().forEach((track) => {
                newPc.addTrack(track, localStreamRef.current!);
              });
            }

            newPc.ontrack = (event) => {
              console.log('[WebRTC] Receiver got remote track:', event.streams);
              const remoteStream = event.streams && event.streams[0] ? event.streams[0] : new MediaStream([event.track]);
              playRemoteAudio(remoteStream);
              setIsSpeakingRemote(true);
            };

            newPc.onicecandidate = (event) => {
              if (event.candidate && socket) {
                socket.emit('game:voice-signal', {
                  roomId,
                  signal: { candidate: event.candidate },
                });
              }
            };

            newPc.onconnectionstatechange = () => {
              console.log('[WebRTC Receiver] Connection state:', newPc.connectionState);
              setConnectionState(newPc.connectionState);
              if (newPc.connectionState === 'connected') {
                setIsConnected(true);
              } else if (newPc.connectionState === 'disconnected' || newPc.connectionState === 'failed') {
                setIsConnected(false);
              }
            };

            await newPc.setRemoteDescription(new RTCSessionDescription(signal.sdp));

            if (signal.sdp.type === 'offer') {
              const answer = await newPc.createAnswer();
              await newPc.setLocalDescription(answer);
              socket.emit('game:voice-signal', {
                roomId,
                signal: { sdp: newPc.localDescription },
              });
            }
          } else {
            await pc.setRemoteDescription(new RTCSessionDescription(signal.sdp));
          }
        } else if (signal.candidate && pc) {
          await pc.addIceCandidate(new RTCIceCandidate(signal.candidate)).catch((candidateErr) => {
            console.warn('[WebRTC] Error adding ICE candidate:', candidateErr);
          });
        }
      } catch (err) {
        console.warn('[WebRTC] Error processing signal:', err);
      }
    };

    socket.on('game:voice-signal', handleSignal);

    return () => {
      socket.off('game:voice-signal', handleSignal);
    };
  }, [socket, roomId, setupVoiceActivityDetection, playRemoteAudio]);

  // Main lifecycle trigger
  useEffect(() => {
    if (enabled) {
      startVoice();
    } else {
      cleanup();
    }

    return () => {
      cleanup();
    };
  }, [enabled, startVoice, cleanup]);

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
