// High-Performance Procedural Web Audio API & Haptics Engine for NexPlay

type SoundType = 
  | 'move' 
  | 'capture' 
  | 'check' 
  | 'checkmate'
  | 'win' 
  | 'defeat' 
  | 'dice' 
  | 'yardLaunch' 
  | 'crowning' 
  | 'clockTick' 
  | 'button' 
  | 'countdown'
  | 'tab'
  | 'menuOpen'
  | 'menuClose'
  | 'vsClash'
  | 'coin'
  | 'cardSelect'
  | 'lowTimeTick';

class AudioManager {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private soundEnabled: boolean = true;
  private hapticsEnabled: boolean = true;
  private uiClickSoundEnabled: boolean = false; // Muted by default per user specification
  private volume: number = 0.25; // Soft 25% default volume
  private lastPlayTime: number = 0;
  private lastCaptureTime: number = 0;

  constructor() {
    if (typeof window !== 'undefined') {
      const storedSound = localStorage.getItem('bsf_sound_enabled');
      this.soundEnabled = storedSound !== null ? storedSound === 'true' : true;

      const storedHaptics = localStorage.getItem('bsf_haptics_enabled');
      this.hapticsEnabled = storedHaptics !== null ? storedHaptics === 'true' : false;

      const storedVol = localStorage.getItem('bsf_sfx_volume');
      this.volume = storedVol ? Number(storedVol) / 100 : 0.25;

      const storedUiClicks = localStorage.getItem('bsf_ui_click_sound_enabled');
      this.uiClickSoundEnabled = storedUiClicks === 'true';
    }
  }

  private getAudioContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
      if (AudioContextClass) {
        this.ctx = new AudioContextClass();
      }
    }
    if (this.ctx) {
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      if (!this.masterGain) {
        this.masterGain = this.ctx.createGain();
        this.masterGain.gain.setValueAtTime(this.volume, this.ctx.currentTime);
        this.masterGain.connect(this.ctx.destination);
      }
    }
    return this.ctx;
  }

  public isSoundEnabled(): boolean {
    return this.soundEnabled;
  }

  public setSoundEnabled(enabled: boolean): void {
    this.soundEnabled = enabled;
    if (typeof window !== 'undefined') {
      localStorage.setItem('bsf_sound_enabled', String(enabled));
    }
  }

  public setVolume(vol: number): void {
    this.volume = Math.max(0, Math.min(1, vol / 100));
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setValueAtTime(this.volume, this.ctx.currentTime);
    }
    if (typeof window !== 'undefined') {
      localStorage.setItem('bsf_sfx_volume', String(vol));
    }
  }

  public getVolume(): number {
    return Math.round(this.volume * 100);
  }

  public toggleSound(): boolean {
    const next = !this.soundEnabled;
    this.setSoundEnabled(next);
    return next;
  }

  public isHapticsEnabled(): boolean {
    return this.hapticsEnabled;
  }

  public setHapticsEnabled(enabled: boolean): void {
    this.hapticsEnabled = enabled;
    if (typeof window !== 'undefined') {
      localStorage.setItem('bsf_haptics_enabled', String(enabled));
    }
  }

  /**
   * Trigger device vibration haptics
   */
  public triggerHaptic(pattern: number | number[] = 15): void {
    if (!this.hapticsEnabled || typeof window === 'undefined') return;
    try {
      if ('vibrate' in navigator && typeof navigator.vibrate === 'function') {
        navigator.vibrate(pattern);
      }
    } catch {
      // Ignore vibration errors on unsupported devices
    }
  }

  /**
   * Play procedural synthesized sound effect (Exclusively for in-game actions)
   */
  public play(type: SoundType): void {
    if (!this.soundEnabled) return;

    // Strict rule: completely mute all UI navigation, button taps, tabs, card selections, and modal opens
    const UI_SOUNDS: SoundType[] = ['button', 'tab', 'cardSelect', 'menuOpen', 'menuClose', 'coin', 'vsClash'];
    if (UI_SOUNDS.includes(type)) {
      return;
    }

    // Only allow in-game match audio (move, capture, check, win, defeat, dice, etc.)
    if (typeof window !== 'undefined') {
      const path = window.location.pathname;
      const isInMatch = path.includes('/play') || path.includes('/match') || path.includes('/battle/');
      if (!isInMatch && !['win', 'defeat', 'dice', 'move', 'capture', 'check', 'checkmate'].includes(type)) {
        return;
      }
    }

    const nowMs = Date.now();
    if (type === 'capture') {
      if (nowMs - this.lastCaptureTime < 220) return;
      this.lastCaptureTime = nowMs;
    }
    if (nowMs - this.lastPlayTime < 60) return; // Debounce rapid triggers
    this.lastPlayTime = nowMs;

    const ctx = this.getAudioContext();
    if (!ctx || !this.masterGain) return;

    const dest = this.masterGain;
    const now = ctx.currentTime;

    try {
      switch (type) {
        case 'tab': {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(500, now);
          osc.frequency.exponentialRampToValueAtTime(700, now + 0.04);

          gain.gain.setValueAtTime(0.08, now);
          gain.gain.exponentialRampToValueAtTime(0.001, now + 0.04);

          osc.connect(gain);
          gain.connect(dest);
          osc.start(now);
          osc.stop(now + 0.04);
          break;
        }

        case 'menuOpen': {
          this.triggerHaptic(15);
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(320, now);
          osc.frequency.exponentialRampToValueAtTime(780, now + 0.12);

          gain.gain.setValueAtTime(0.25, now);
          gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);

          osc.connect(gain);
          gain.connect(dest);
          osc.start(now);
          osc.stop(now + 0.12);
          break;
        }

        case 'menuClose': {
          this.triggerHaptic(10);
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(650, now);
          osc.frequency.exponentialRampToValueAtTime(240, now + 0.09);

          gain.gain.setValueAtTime(0.2, now);
          gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);

          osc.connect(gain);
          gain.connect(dest);
          osc.start(now);
          osc.stop(now + 0.09);
          break;
        }

        case 'cardSelect': {
          this.triggerHaptic(18);
          [520, 780].forEach((freq, idx) => {
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            const start = now + idx * 0.04;
            osc.type = 'triangle';
            osc.frequency.setValueAtTime(freq, start);
            gain.gain.setValueAtTime(0.22, start);
            gain.gain.exponentialRampToValueAtTime(0.001, start + 0.08);

            osc.connect(gain);
            gain.connect(dest);
            osc.start(start);
            osc.stop(start + 0.08);
          });
          break;
        }

        case 'coin': {
          this.triggerHaptic([10, 20]);
          [987.77, 1318.51].forEach((freq, idx) => {
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            const start = now + idx * 0.06;
            osc.type = 'sine';
            osc.frequency.setValueAtTime(freq, start);
            gain.gain.setValueAtTime(0.3, start);
            gain.gain.exponentialRampToValueAtTime(0.001, start + 0.25);

            osc.connect(gain);
            gain.connect(dest);
            osc.start(start);
            osc.stop(start + 0.25);
          });
          break;
        }

        case 'vsClash': {
          this.triggerHaptic([60, 40, 80]);
          // Metal impact clash & low boom
          const oscLow = ctx.createOscillator();
          const oscHigh = ctx.createOscillator();
          const gain = ctx.createGain();

          oscLow.type = 'sawtooth';
          oscLow.frequency.setValueAtTime(110, now);
          oscLow.frequency.exponentialRampToValueAtTime(30, now + 0.4);

          oscHigh.type = 'triangle';
          oscHigh.frequency.setValueAtTime(1400, now);
          oscHigh.frequency.exponentialRampToValueAtTime(350, now + 0.25);

          gain.gain.setValueAtTime(0.6, now);
          gain.gain.exponentialRampToValueAtTime(0.001, now + 0.4);

          oscLow.connect(gain);
          oscHigh.connect(gain);
          gain.connect(dest);

          oscLow.start(now);
          oscHigh.start(now);
          oscLow.stop(now + 0.4);
          oscHigh.stop(now + 0.4);
          break;
        }

        case 'lowTimeTick': {
          this.triggerHaptic(25);
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'sawtooth';
          osc.frequency.setValueAtTime(880, now);
          osc.frequency.exponentialRampToValueAtTime(220, now + 0.08);

          gain.gain.setValueAtTime(0.3, now);
          gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);

          osc.connect(gain);
          gain.connect(dest);
          osc.start(now);
          osc.stop(now + 0.08);
          break;
        }

        case 'move': {
          // Tactile wooden / mechanical piece placement
          this.triggerHaptic(12);
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(420, now);
          osc.frequency.exponentialRampToValueAtTime(80, now + 0.08);

          gain.gain.setValueAtTime(0.35, now);
          gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);

          osc.connect(gain);
          gain.connect(dest);
          osc.start(now);
          osc.stop(now + 0.08);
          break;
        }

        case 'capture': {
          // Tactile, warm piece impact with deep acoustic sub-body
          this.triggerHaptic(18);
          const osc1 = ctx.createOscillator();
          const osc2 = ctx.createOscillator();
          const gain = ctx.createGain();

          // Warm fundamental impact (sine wave from 440 Hz down to 90 Hz)
          osc1.type = 'sine';
          osc1.frequency.setValueAtTime(440, now);
          osc1.frequency.exponentialRampToValueAtTime(90, now + 0.12);

          // Deep subtle acoustic sub-thump (sine wave from 110 Hz down to 35 Hz)
          osc2.type = 'sine';
          osc2.frequency.setValueAtTime(110, now);
          osc2.frequency.exponentialRampToValueAtTime(35, now + 0.14);

          // Calibrated pleasant peak gain (0.22 instead of 0.50)
          gain.gain.setValueAtTime(0.22, now);
          gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);

          osc1.connect(gain);
          osc2.connect(gain);
          gain.connect(dest);

          osc1.start(now);
          osc2.start(now);
          osc1.stop(now + 0.14);
          osc2.stop(now + 0.14);
          break;
        }

        case 'check': {
          // Sharp double-tone warning chime
          this.triggerHaptic([40, 30, 60]);
          [620, 880].forEach((freq, i) => {
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            const startTime = now + i * 0.08;

            osc.type = 'triangle';
            osc.frequency.setValueAtTime(freq, startTime);
            osc.frequency.exponentialRampToValueAtTime(freq * 1.2, startTime + 0.12);

            gain.gain.setValueAtTime(0.4, startTime);
            gain.gain.exponentialRampToValueAtTime(0.001, startTime + 0.15);

            osc.connect(gain);
            gain.connect(dest);
            osc.start(startTime);
            osc.stop(startTime + 0.15);
          });
          break;
        }

        case 'checkmate':
        case 'win': {
          // Triumphant C-Major Harmonic Arpeggio Fanfare
          this.triggerHaptic([50, 40, 50, 40, 120]);
          const notes = [523.25, 659.25, 783.99, 1046.50, 1318.51]; // C5, E5, G5, C6, E6
          notes.forEach((freq, idx) => {
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            const startTime = now + idx * 0.09;
            const duration = 0.55;

            osc.type = idx === notes.length - 1 ? 'triangle' : 'sine';
            osc.frequency.setValueAtTime(freq, startTime);

            gain.gain.setValueAtTime(0.28, startTime);
            gain.gain.exponentialRampToValueAtTime(0.001, startTime + duration);

            osc.connect(gain);
            gain.connect(dest);
            osc.start(startTime);
            osc.stop(startTime + duration);
          });
          break;
        }

        case 'defeat': {
          // Descending minor chord resonance
          this.triggerHaptic([60, 50, 80]);
          const notes = [440.00, 415.30, 369.99, 329.63]; // A, G#, F#, E
          notes.forEach((freq, idx) => {
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            const startTime = now + idx * 0.12;
            const duration = 0.45;

            osc.type = 'sawtooth';
            osc.frequency.setValueAtTime(freq, startTime);

            // Filter to make it warm and solemn
            const filter = ctx.createBiquadFilter();
            filter.type = 'lowpass';
            filter.frequency.setValueAtTime(600, startTime);

            gain.gain.setValueAtTime(0.2, startTime);
            gain.gain.exponentialRampToValueAtTime(0.001, startTime + duration);

            osc.connect(filter);
            filter.connect(gain);
            gain.connect(dest);

            osc.start(startTime);
            osc.stop(startTime + duration);
          });
          break;
        }

        case 'dice': {
          // Dynamic dice rattle and tumbling impact
          this.triggerHaptic([15, 20, 25, 30]);
          const bufferSize = Math.floor(ctx.sampleRate * 0.35);
          const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
          const data = buffer.getChannelData(0);

          for (let i = 0; i < bufferSize; i++) {
            data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.8));
          }

          const noise = ctx.createBufferSource();
          noise.buffer = buffer;

          const filter = ctx.createBiquadFilter();
          filter.type = 'bandpass';
          filter.frequency.setValueAtTime(1400, now);
          filter.Q.setValueAtTime(3, now);

          const noiseGain = ctx.createGain();
          noiseGain.gain.setValueAtTime(0.4, now);
          noiseGain.gain.exponentialRampToValueAtTime(0.01, now + 0.35);

          noise.connect(filter);
          filter.connect(noiseGain);
          noiseGain.connect(dest);

          noise.start(now);
          break;
        }

        case 'yardLaunch': {
          // Upward sliding pop
          this.triggerHaptic(25);
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();

          osc.type = 'sine';
          osc.frequency.setValueAtTime(300, now);
          osc.frequency.exponentialRampToValueAtTime(950, now + 0.15);

          gain.gain.setValueAtTime(0.35, now);
          gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);

          osc.connect(gain);
          gain.connect(dest);
          osc.start(now);
          osc.stop(now + 0.15);
          break;
        }

        case 'crowning': {
          // Regal triumphant high pitch arpeggio
          this.triggerHaptic([30, 20, 50]);
          [784, 988, 1175, 1568].forEach((freq, idx) => {
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            const startTime = now + idx * 0.07;

            osc.type = 'triangle';
            osc.frequency.setValueAtTime(freq, startTime);

            gain.gain.setValueAtTime(0.3, startTime);
            gain.gain.exponentialRampToValueAtTime(0.001, startTime + 0.3);

            osc.connect(gain);
            gain.connect(dest);
            osc.start(startTime);
            osc.stop(startTime + 0.3);
          });
          break;
        }

        case 'clockTick': {
          // Subtle low-volume wooden click
          this.triggerHaptic(8);
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();

          osc.type = 'sine';
          osc.frequency.setValueAtTime(1200, now);
          osc.frequency.exponentialRampToValueAtTime(400, now + 0.03);

          gain.gain.setValueAtTime(0.15, now);
          gain.gain.exponentialRampToValueAtTime(0.001, now + 0.03);

          osc.connect(gain);
          gain.connect(dest);
          osc.start(now);
          osc.stop(now + 0.03);
          break;
        }

        case 'button': {
          // Soft subtle click when explicitly enabled
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();

          osc.type = 'sine';
          osc.frequency.setValueAtTime(600, now);
          osc.frequency.exponentialRampToValueAtTime(200, now + 0.03);

          gain.gain.setValueAtTime(0.08, now);
          gain.gain.exponentialRampToValueAtTime(0.001, now + 0.03);

          osc.connect(gain);
          gain.connect(dest);
          osc.start(now);
          osc.stop(now + 0.03);
          break;
        }

        case 'countdown': {
          this.triggerHaptic(20);
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();

          osc.type = 'triangle';
          osc.frequency.setValueAtTime(550, now);

          gain.gain.setValueAtTime(0.3, now);
          gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);

          osc.connect(gain);
          gain.connect(dest);
          osc.start(now);
          osc.stop(now + 0.1);
          break;
        }
      }
    } catch {
      // Fail silently if audio context encounters restriction
    }
  }
}

// Global audio engine singleton
export const audioManager = new AudioManager();

// Helper export matching previous interface with extended capabilities
export const playSound = (type: SoundType) => {
  audioManager.play(type);
};

export const setMasterSfxVolume = (vol: number) => {
  audioManager.setVolume(vol);
};

export const getMasterSfxVolume = (): number => {
  return audioManager.getVolume();
};
