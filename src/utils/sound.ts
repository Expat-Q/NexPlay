// Simple Web Audio API Synthesizer for Game Sound Effects
export const playSound = (type: 'move' | 'capture' | 'check' | 'win' | 'dice' | 'snooker_hit') => {
    if (typeof window === 'undefined') return;
    const AudioContext = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioContext) return;

    const ctx = new AudioContext();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.connect(gain);
    gain.connect(ctx.destination);

    const now = ctx.currentTime;

    if (type === 'move') {
        // Soft 'Pop' (UI Click)
        osc.type = 'sine';
        osc.frequency.setValueAtTime(600, now);
        osc.frequency.exponentialRampToValueAtTime(100, now + 0.1);
        gain.gain.setValueAtTime(0.3, now);
        gain.gain.exponentialRampToValueAtTime(0.01, now + 0.1);
        osc.start(now);
        osc.stop(now + 0.1);

    } else if (type === 'capture') {
        // Arcade 'Ping' / Coin sound
        osc.type = 'sine';
        osc.frequency.setValueAtTime(1200, now);
        osc.frequency.exponentialRampToValueAtTime(600, now + 0.15);
        gain.gain.setValueAtTime(0.3, now);
        gain.gain.exponentialRampToValueAtTime(0.01, now + 0.2);
        osc.start(now);
        osc.stop(now + 0.2);

    } else if (type === 'dice') {
        // Dice Rattle (Multiple short noise bursts)
        // Disconnect main osc, use noise buffer
        osc.disconnect();
        gain.disconnect();

        const bufferSize = ctx.sampleRate * 0.4; // 400ms buffer
        const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
        const data = buffer.getChannelData(0);

        // Fill with white noise
        for (let i = 0; i < bufferSize; i++) {
            data[i] = Math.random() * 2 - 1;
        }

        const noise = ctx.createBufferSource();
        noise.buffer = buffer;
        const noiseGain = ctx.createGain();
        noise.connect(noiseGain);
        noiseGain.connect(ctx.destination);

        // Envelope: Rattle envelope (shaking)
        noiseGain.gain.setValueAtTime(0.5, now);
        noiseGain.gain.exponentialRampToValueAtTime(0.01, now + 0.1);
        noiseGain.gain.setValueAtTime(0.4, now + 0.15);
        noiseGain.gain.exponentialRampToValueAtTime(0.01, now + 0.25);
        noiseGain.gain.setValueAtTime(0.3, now + 0.3);
        noiseGain.gain.exponentialRampToValueAtTime(0.01, now + 0.4);

        noise.start(now);

    } else if (type === 'snooker_hit') {
        // Hard 'Clack' (Pool Ball Hit)
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(2000, now); // Transient click
        osc.frequency.exponentialRampToValueAtTime(1200, now + 0.02);
        gain.gain.setValueAtTime(0.8, now);
        gain.gain.exponentialRampToValueAtTime(0.01, now + 0.05); // Very short
        osc.start(now);
        osc.stop(now + 0.05);

    } else if (type === 'win') {
        // Major Arpeggio
        osc.type = 'triangle';
        [523.25, 659.25, 783.99, 1046.50].forEach((freq, i) => { // C Major
            const o = ctx.createOscillator();
            const g = ctx.createGain();
            o.connect(g);
            g.connect(ctx.destination);
            o.frequency.value = freq;
            o.type = 'sine';
            g.gain.setValueAtTime(0.1, now + i * 0.1);
            g.gain.linearRampToValueAtTime(0, now + i * 0.1 + 0.6);
            o.start(now + i * 0.1);
            o.stop(now + i * 0.1 + 0.6);
        });
        return;

    } else if (type === 'check') {
        // Deep Thud
        osc.type = 'square';
        osc.frequency.setValueAtTime(150, now);
        osc.frequency.exponentialRampToValueAtTime(50, now + 0.2);
        gain.gain.setValueAtTime(0.5, now);
        gain.gain.exponentialRampToValueAtTime(0.01, now + 0.2);
        osc.start(now);
        osc.stop(now + 0.2);
    }
};
