import type { AudioMixSettings, CueStyle, NoiseChannelId } from '../types/state';

/**
 * Pure Web Audio procedural sound engine — zero external audio files required.
 * Generates soft deep brown noise (matching the video), pink/white noise, ocean surf,
 * rain, alpine wind, campfire crackle, 5 gentle countdown taps, warm multi-reed
 * harmonica chord transition cues, Tibetan bowl, acoustic chime, and soft key sounds.
 */
class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private channelGains: Partial<Record<NoiseChannelId, GainNode>> = {};
  private active = false;
  private mix: AudioMixSettings | null = null;
  private crackleTimer: number | null = null;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AC) return null;
      this.ctx = new AC();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.0001;
      this.masterGain.connect(this.ctx.destination);
      this.initChannels();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private createNoiseBuffer(ctx: AudioContext, type: 'white' | 'pink' | 'brown', seconds = 6): AudioBuffer {
    const length = ctx.sampleRate * seconds;
    const buffer = ctx.createBuffer(2, length, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const out = buffer.getChannelData(ch);
      if (type === 'white') {
        for (let i = 0; i < length; i++) out[i] = Math.random() * 2 - 1;
      } else if (type === 'pink') {
        let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
        for (let i = 0; i < length; i++) {
          const white = Math.random() * 2 - 1;
          b0 = 0.99886 * b0 + white * 0.0555179;
          b1 = 0.99332 * b1 + white * 0.0750759;
          b2 = 0.969 * b2 + white * 0.153852;
          b3 = 0.8665 * b3 + white * 0.3104856;
          b4 = 0.55 * b4 + white * 0.5329522;
          b5 = -0.7616 * b5 - white * 0.016898;
          out[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.08;
          b6 = white * 0.115926;
        }
      } else {
        // Warm deep Brownian noise
        let lastOut = 0;
        for (let i = 0; i < length; i++) {
          const white = Math.random() * 2 - 1;
          out[i] = (lastOut + 0.02 * white) / 1.02;
          lastOut = out[i];
          out[i] *= 2.4;
        }
      }
    }
    return buffer;
  }

  private initChannels(): void {
    const ctx = this.ctx;
    const master = this.masterGain;
    if (!ctx || !master) return;

    const brownBuf = this.createNoiseBuffer(ctx, 'brown', 8);
    const pinkBuf = this.createNoiseBuffer(ctx, 'pink', 8);
    const whiteBuf = this.createNoiseBuffer(ctx, 'white', 6);

    const makeLoop = (buf: AudioBuffer) => {
      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.loop = true;
      src.start();
      return src;
    };

    // 1. Deep soft brown noise (signature sound of the video)
    const brownSrc = makeLoop(brownBuf);
    const brownFilter = ctx.createBiquadFilter();
    brownFilter.type = 'lowpass';
    brownFilter.frequency.value = 340;
    const brownGain = ctx.createGain();
    brownGain.gain.value = 0;
    brownSrc.connect(brownFilter).connect(brownGain).connect(master);
    this.channelGains.brown = brownGain;

    // 2. Pink noise
    const pinkSrc = makeLoop(pinkBuf);
    const pinkFilter = ctx.createBiquadFilter();
    pinkFilter.type = 'lowpass';
    pinkFilter.frequency.value = 1800;
    const pinkGain = ctx.createGain();
    pinkGain.gain.value = 0;
    pinkSrc.connect(pinkFilter).connect(pinkGain).connect(master);
    this.channelGains.pink = pinkGain;

    // 3. White noise
    const whiteSrc = makeLoop(whiteBuf);
    const whiteFilter = ctx.createBiquadFilter();
    whiteFilter.type = 'bandpass';
    whiteFilter.frequency.value = 2600;
    whiteFilter.Q.value = 0.6;
    const whiteGain = ctx.createGain();
    whiteGain.gain.value = 0;
    whiteSrc.connect(whiteFilter).connect(whiteGain).connect(master);
    this.channelGains.white = whiteGain;

    // 4. Ocean surf — LFO-modulated filtered brown+pink waves
    const surfSrc = makeLoop(brownBuf);
    const surfFilter = ctx.createBiquadFilter();
    surfFilter.type = 'lowpass';
    surfFilter.frequency.value = 480;
    const surfLfo = ctx.createOscillator();
    surfLfo.frequency.value = 0.11;
    const surfLfoDepth = ctx.createGain();
    surfLfoDepth.gain.value = 290;
    surfLfo.connect(surfLfoDepth).connect(surfFilter.frequency);
    surfLfo.start();
    const surfModGain = ctx.createGain();
    surfModGain.gain.value = 0.55;
    const surfAmpLfo = ctx.createOscillator();
    surfAmpLfo.frequency.value = 0.11;
    const surfAmpDepth = ctx.createGain();
    surfAmpDepth.gain.value = 0.38;
    surfAmpLfo.connect(surfAmpDepth).connect(surfModGain.gain);
    surfAmpLfo.start();
    const surfGain = ctx.createGain();
    surfGain.gain.value = 0;
    surfSrc.connect(surfFilter).connect(surfModGain).connect(surfGain).connect(master);
    this.channelGains.surf = surfGain;

    // 5. Soft rain — high-shelf gentle pink drizzle
    const rainSrc = makeLoop(pinkBuf);
    const rainHp = ctx.createBiquadFilter();
    rainHp.type = 'highpass';
    rainHp.frequency.value = 650;
    const rainLp = ctx.createBiquadFilter();
    rainLp.type = 'lowpass';
    rainLp.frequency.value = 3800;
    const rainGain = ctx.createGain();
    rainGain.gain.value = 0;
    rainSrc.connect(rainHp).connect(rainLp).connect(rainGain).connect(master);
    this.channelGains.rain = rainGain;

    // 6. Mountain ridge wind — slow resonant bandpass sweep
    const windSrc = makeLoop(pinkBuf);
    const windBp = ctx.createBiquadFilter();
    windBp.type = 'bandpass';
    windBp.frequency.value = 420;
    windBp.Q.value = 2.6;
    const windLfo = ctx.createOscillator();
    windLfo.frequency.value = 0.08;
    const windDepth = ctx.createGain();
    windDepth.gain.value = 220;
    windLfo.connect(windDepth).connect(windBp.frequency);
    windLfo.start();
    const windGain = ctx.createGain();
    windGain.gain.value = 0;
    windSrc.connect(windBp).connect(windGain).connect(master);
    this.channelGains.wind = windGain;

    // 7. Campfire base warmth + subtle procedural pops
    const fireSrc = makeLoop(brownBuf);
    const fireLp = ctx.createBiquadFilter();
    fireLp.type = 'lowpass';
    fireLp.frequency.value = 220;
    const fireGain = ctx.createGain();
    fireGain.gain.value = 0;
    fireSrc.connect(fireLp).connect(fireGain).connect(master);
    this.channelGains.campfire = fireGain;

    this.crackleTimer = window.setInterval(() => {
      if (!this.active || !this.ctx || !this.masterGain || !this.mix) return;
      const lvl = this.mix.channels.campfire;
      if (this.mix.muted || lvl <= 0.02 || this.mix.masterVolume <= 0.01) return;
      if (Math.random() > 0.45) return;
      const now = this.ctx.currentTime;
      const pop = this.ctx.createOscillator();
      pop.type = 'triangle';
      pop.frequency.setValueAtTime(1400 + Math.random() * 2400, now);
      pop.frequency.exponentialRampToValueAtTime(220, now + 0.018);
      const pg = this.ctx.createGain();
      pg.gain.setValueAtTime(0.0001, now);
      pg.gain.linearRampToValueAtTime(0.035 * lvl * this.mix.masterVolume, now + 0.003);
      pg.gain.exponentialRampToValueAtTime(0.0001, now + 0.028);
      pop.connect(pg).connect(this.masterGain);
      pop.start(now);
      pop.stop(now + 0.035);
    }, 180);
  }

  public unlock(): void {
    this.ensureContext();
  }

  public applyMix(mix: AudioMixSettings, shouldPlayAmbient: boolean, duckFactor = 1): void {
    this.mix = mix;
    if (!this.ctx && !shouldPlayAmbient) return;
    const ctx = shouldPlayAmbient ? this.ensureContext() : this.ctx;
    if (!ctx || !this.masterGain) return;

    this.active = shouldPlayAmbient;
    const now = ctx.currentTime;
    const targetMaster = shouldPlayAmbient && !mix.muted ? mix.masterVolume * 0.55 * duckFactor : 0.0001;
    this.masterGain.gain.cancelScheduledValues(now);
    this.masterGain.gain.setTargetAtTime(Math.max(0.0001, targetMaster), now, 0.35);

    (Object.keys(mix.channels) as NoiseChannelId[]).forEach((ch) => {
      const node = this.channelGains[ch];
      if (node) {
        const val = mix.channels[ch] || 0;
        node.gain.cancelScheduledValues(now);
        node.gain.setTargetAtTime(val * 0.72, now, 0.22);
      }
    });
  }

  /** Soft gentle wooden tap used for the 5-second countdown before phase transitions */
  public playCountdownTap(volume = 0.65): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(240, now + 0.055);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.11 * volume, now + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.09);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.11);
  }

  /** Signature warm harmonica chord, Tibetan bowl, or acoustic chime for phase shifts */
  public playTransitionCue(style: CueStyle, kind: 'focus' | 'break' | 'summit', volume = 0.7): void {
    if (style === 'silent' || volume <= 0.01) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    if (style === 'harmonica') {
      // Soft warm multi-reed harmonica chord (breathy filtered sawtooth/triangle blend + slow vibrato)
      const chord =
        kind === 'focus'
          ? [261.63, 329.63, 392.0, 493.88] // Cmaj7 — uplifting focus start
          : kind === 'summit'
            ? [293.66, 369.99, 440.0, 587.33] // Dmaj — radiant summit dawn
            : [220.0, 261.63, 329.63, 392.0]; // Am7 — calm restful break

      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(920, now);
      lp.frequency.linearRampToValueAtTime(1450, now + 0.45);
      lp.frequency.linearRampToValueAtTime(680, now + 3.4);
      const bus = ctx.createGain();
      bus.gain.setValueAtTime(0.0001, now);
      bus.gain.linearRampToValueAtTime(0.14 * volume, now + 0.38);
      bus.gain.setValueAtTime(0.12 * volume, now + 1.5);
      bus.gain.exponentialRampToValueAtTime(0.0001, now + 3.7);
      lp.connect(bus).connect(ctx.destination);

      chord.forEach((freq, i) => {
        for (const detune of [-5, 5]) {
          const osc = ctx.createOscillator();
          osc.type = detune < 0 ? 'sawtooth' : 'triangle';
          osc.frequency.value = freq;
          osc.detune.value = detune + i * 0.6;
          const vib = ctx.createOscillator();
          vib.frequency.value = 4.6;
          const vibGain = ctx.createGain();
          vibGain.gain.value = 1.6;
          vib.connect(vibGain).connect(osc.frequency);
          const noteGain = ctx.createGain();
          noteGain.gain.value = detune < 0 ? 0.14 : 0.24;
          osc.connect(noteGain).connect(lp);
          osc.start(now + i * 0.045);
          vib.start(now + i * 0.045);
          osc.stop(now + 3.8);
          vib.stop(now + 3.8);
        }
      });
    } else if (style === 'bowl') {
      const base = kind === 'focus' ? 256 : kind === 'summit' ? 320 : 216;
      [1, 2.71, 4.92].forEach((mult, idx) => {
        const osc = ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.value = base * mult;
        const g = ctx.createGain();
        const peak = (0.16 / (idx + 1)) * volume;
        g.gain.setValueAtTime(0.0001, now);
        g.gain.linearRampToValueAtTime(peak, now + 0.03);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 4.2 / (idx * 0.6 + 1));
        osc.connect(g).connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 4.4);
      });
    } else {
      const notes = kind === 'focus' ? [523.25, 659.25] : kind === 'summit' ? [587.33, 739.99, 880] : [493.88, 392.0];
      notes.forEach((f, idx) => {
        const osc = ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.value = f;
        const g = ctx.createGain();
        const t = now + idx * 0.18;
        g.gain.setValueAtTime(0.0001, t);
        g.gain.linearRampToValueAtTime(0.14 * volume, t + 0.015);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 1.8);
        osc.connect(g).connect(ctx.destination);
        osc.start(t);
        osc.stop(t + 1.9);
      });
    }
  }

  /** Soft gentle keystroke sound for Field Notes Writer (inspired by koiwriter.com) */
  public playSoftKey(volume = 0.25): void {
    if (volume <= 0.01) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    const pitch = 210 + Math.random() * 85;
    osc.frequency.setValueAtTime(pitch, now);
    osc.frequency.exponentialRampToValueAtTime(90, now + 0.025);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.045 * volume, now + 0.003);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.032);
    osc.connect(g).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.04);
  }

  public dispose(): void {
    if (this.crackleTimer !== null) {
      clearInterval(this.crackleTimer);
      this.crackleTimer = null;
    }
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
  }
}

export const soundEngine = new SoundEngine();
