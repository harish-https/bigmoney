class SoundEngine {
  private ctx: AudioContext | null = null;
  public enabled = true;
  public volume = 0.45;

  private ensureContext(): AudioContext | null {
    if (!this.enabled || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private tone(
    freq: number,
    duration: number,
    type: OscillatorType,
    gainScale = 0.25,
    delay = 0,
    slideTo?: number,
  ): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) {
      osc.frequency.exponentialRampToValueAtTime(slideTo, now + duration);
    }
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(this.volume * gainScale, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  private noise(duration: number, filterFreq: number, gainScale = 0.2, delay = 0): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const bufferSize = Math.floor(ctx.sampleRate * duration);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    const src = ctx.createBufferSource();
    src.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = filterFreq;
    filter.Q.value = 1.4;

    const gain = ctx.createGain();
    const now = ctx.currentTime + delay;
    gain.gain.setValueAtTime(this.volume * gainScale, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(now);
    src.stop(now + duration + 0.02);
  }

  playDiceRoll(): void {
    for (let i = 0; i < 6; i++) {
      this.noise(0.055, 1100 + i * 160, 0.28, i * 0.055);
      this.tone(240 + (i % 3) * 70, 0.045, 'triangle', 0.14, i * 0.055);
    }
  }

  playKeepDie(kept: boolean): void {
    this.tone(kept ? 660 : 440, 0.09, 'sine', 0.18, 0, kept ? 880 : 350);
  }

  playTurnChime(): void {
    this.tone(587.33, 0.14, 'triangle', 0.2, 0);
    this.tone(880, 0.24, 'triangle', 0.22, 0.1);
  }

  playKaChing(): void {
    this.tone(1318.51, 0.08, 'triangle', 0.24, 0);
    this.tone(2093.0, 0.28, 'sine', 0.26, 0.06);
    this.noise(0.11, 2600, 0.18, 0.08);
  }

  playShuffle(): void {
    for (let i = 0; i < 5; i++) {
      this.noise(0.055, 1900 + i * 240, 0.2, i * 0.07);
    }
  }

  playWhoosh(): void {
    this.noise(0.22, 950, 0.22, 0);
    this.tone(240, 0.2, 'sine', 0.14, 0, 520);
  }

  playStamp(): void {
    this.tone(110, 0.12, 'triangle', 0.34, 0, 65);
    this.noise(0.08, 700, 0.26, 0.01);
  }

  playVinylScratch(): void {
    this.tone(420, 0.09, 'sawtooth', 0.18, 0, 740);
    this.tone(740, 0.12, 'sawtooth', 0.16, 0.08, 310);
    this.noise(0.1, 2800, 0.14, 0.02);
  }

  playPageFlutter(): void {
    for (let i = 0; i < 4; i++) {
      this.noise(0.05, 2500 + i * 350, 0.18, i * 0.06);
    }
  }

  playBillRustle(): void {
    this.noise(0.09, 2400, 0.22, 0);
    this.noise(0.08, 3000, 0.16, 0.05);
  }

  playCoinBurst(): void {
    const notes = [880, 1108.73, 1318.5, 1760];
    notes.forEach((n, idx) => {
      this.tone(n, 0.18, 'sine', 0.22, idx * 0.055);
    });
  }

  playCardFlip(): void {
    this.noise(0.07, 1700, 0.2, 0);
    this.tone(360, 0.08, 'triangle', 0.14, 0.01, 520);
  }

  playBizNewsSting(): void {
    this.tone(293.66, 0.18, 'sawtooth', 0.22, 0);
    this.tone(277.18, 0.18, 'sawtooth', 0.22, 0.15);
    this.tone(261.63, 0.36, 'sawtooth', 0.26, 0.3, 196);
  }

  playVictoryFanfare(): void {
    const fanfare = [
      { f: 523.25, d: 0.14, t: 0 },
      { f: 659.25, d: 0.14, t: 0.13 },
      { f: 783.99, d: 0.14, t: 0.26 },
      { f: 1046.5, d: 0.45, t: 0.39 },
    ];
    for (const n of fanfare) {
      this.tone(n.f, n.d, 'triangle', 0.28, n.t);
    }
  }
}

export const soundEngine = new SoundEngine();
