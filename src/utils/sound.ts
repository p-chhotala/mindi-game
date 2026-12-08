// Web Audio API tactile Heritage Club sound effects (zero external dependencies)

const CARD_SOUND_URL =
  '/assets/aistudio/oxidvideos-taking-playing-card-2-522516_2c94037a.mp3';

class ClubSoundEngine {
  private ctx: AudioContext | null = null;
  private muted: boolean = false;
  private cardRawBytes: ArrayBuffer | null = null;
  private cardBuffer: AudioBuffer | null = null;
  private cardDecodePromise: Promise<void> | null = null;

  constructor() {
    if (typeof window !== 'undefined') {
      const saved = window.localStorage.getItem('mindi_sound_muted');
      this.muted = saved === 'true';
      // Eagerly fetch the MP3 bytes so first card play has near-zero latency
      fetch(CARD_SOUND_URL)
        .then((res) => (res.ok ? res.arrayBuffer() : null))
        .then((buf) => {
          if (buf) this.cardRawBytes = buf;
        })
        .catch(() => {});
    }
  }

  private ensureContext(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    this.ensureCardBufferDecoded(this.ctx);
    return this.ctx;
  }

  private ensureCardBufferDecoded(ctx: AudioContext) {
    if (this.cardBuffer || this.cardDecodePromise) return;
    this.cardDecodePromise = (async () => {
      try {
        let bytes = this.cardRawBytes;
        if (!bytes) {
          const res = await fetch(CARD_SOUND_URL);
          if (!res.ok) return;
          bytes = await res.arrayBuffer();
          this.cardRawBytes = bytes;
        }
        // Slice to avoid detaching the cached ArrayBuffer
        this.cardBuffer = await ctx.decodeAudioData(bytes.slice(0));
      } catch {
        this.cardDecodePromise = null;
      }
    })();
  }

  isMuted(): boolean {
    return this.muted;
  }

  setMuted(muted: boolean) {
    this.muted = muted;
    if (typeof window !== 'undefined') {
      window.localStorage.setItem('mindi_sound_muted', String(muted));
    }
  }

  private playSynthCardFallback(ctx: AudioContext) {
    const now = ctx.currentTime;
    const bufferSize = Math.floor(ctx.sampleRate * 0.055);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.28));
    }

    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1400, now);
    filter.Q.setValueAtTime(1.1, now);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.16, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.055);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    noise.start(now);
  }

  playCardSnap(volume = 0.85) {
    if (this.muted || typeof window === 'undefined') return;
    const ctx = this.ensureContext();

    if (ctx && this.cardBuffer) {
      const source = ctx.createBufferSource();
      source.buffer = this.cardBuffer;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(volume, ctx.currentTime);
      source.connect(gain);
      gain.connect(ctx.destination);
      source.start(ctx.currentTime);
      return;
    }

    // Immediate HTML5 Audio playback while AudioBuffer finishes decoding on the first turn
    try {
      const audio = new Audio(CARD_SOUND_URL);
      audio.volume = Math.min(1, Math.max(0, volume));
      audio.play().catch(() => {
        if (ctx) this.playSynthCardFallback(ctx);
      });
    } catch {
      if (ctx) this.playSynthCardFallback(ctx);
    }
  }

  playDealRustle() {
    if (this.muted || typeof window === 'undefined') return;
    [0, 95, 190].forEach((offsetMs) => {
      setTimeout(() => this.playCardSnap(0.6), offsetMs);
    });
  }

  playTrumpReveal() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const notes = [523.25, 659.25, 783.99]; // C5 E5 G5 warm brass chime
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.07);
      gain.gain.setValueAtTime(0.001, now + idx * 0.07);
      gain.gain.linearRampToValueAtTime(0.11, now + idx * 0.07 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.07 + 0.35);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.07);
      osc.stop(now + idx * 0.07 + 0.38);
    });
  }

  playMindiCapture() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const notes = [659.25, 987.77]; // E5 -> B5 bright golden bell
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + idx * 0.09);
      gain.gain.setValueAtTime(0.001, now + idx * 0.09);
      gain.gain.linearRampToValueAtTime(0.13, now + idx * 0.09 + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.09 + 0.36);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.09);
      osc.stop(now + idx * 0.09 + 0.4);
    });
  }

  playTrickSweep() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(320, now);
    osc.frequency.exponentialRampToValueAtTime(440, now + 0.09);
    gain.gain.setValueAtTime(0.055, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.13);
  }

  playHandVictory(isKot: boolean) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const notes = isKot
      ? [523.25, 659.25, 783.99, 1046.5, 1318.5]
      : [440, 554.37, 659.25, 880];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      const t = now + idx * 0.085;
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.11, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.45);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.48);
    });
  }

  playEmotePop() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(760, now + 0.06);
    gain.gain.setValueAtTime(0.05, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.09);
  }
}

export const clubSound = new ClubSoundEngine();
