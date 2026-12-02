import {
  createSoundHoregSoundscape,
  type BackgroundSituationId,
} from './stereoSoundscapes';

export type BackgroundSituation = BackgroundSituationId;

export const ALL_BACKGROUND_SITUATIONS: ReadonlyArray<BackgroundSituation> = [
  'sound_horeg',
];

export const BACKGROUND_SITUATION_METAS: Record<
  BackgroundSituation,
  { label: string; shortLabel: string; desc: string; icon: string }
> = {
  sound_horeg: {
    label: 'Sound Horeg Malang',
    shortLabel: 'Sound Horeg',
    desc: 'Dentuman sub-bass horeg glerr bergetar & parade penari beserta massa berbendera',
    icon: '🔊',
  },
};

export type PenaltySoundName =
  | 'whistle'
  | 'kick'
  | 'whoosh'
  | 'net_goal'
  | 'save_catch'
  | 'post_hit'
  | 'shout_goal'
  | 'shout_save'
  | 'shout_miss';

const PENALTY_SOUND_PATHS: Record<PenaltySoundName, string> = {
  whistle: '/assets/audio/whistle.mp3',
  kick: '/assets/audio/kick.mp3',
  whoosh: '/assets/audio/whoosh.mp3',
  net_goal: '/assets/audio/net_goal.mp3',
  save_catch: '/assets/audio/save_catch.mp3',
  post_hit: '/assets/audio/post_hit.mp3',
  shout_goal: '/assets/audio/shout_goal.mp3',
  shout_save: '/assets/audio/shout_save.mp3',
  shout_miss: '/assets/audio/shout_miss.mp3',
};

export const SOUNDSCAPE_MP3_PATHS: Record<BackgroundSituationId, string> = {
  sound_horeg: '/assets/audio/bg_sound_horeg.mp3',
};

export const SOUNDSCAPE_CLEAN_MP3_PATHS: Record<BackgroundSituationId, string> = {
  sound_horeg: '/assets/aistudio/bg_sound_horeg_b2284c2e.mp3',
};

class PenaltyAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private reverbSend: GainNode | null = null;
  private ambienceGain: GainNode | null = null;
  private buffers = new Map<PenaltySoundName, AudioBuffer>();
  private soundscapeBuffers = new Map<BackgroundSituationId, AudioBuffer>();
  private soundscapeCleanBuffers = new Map<BackgroundSituationId, AudioBuffer>();
  private soundscapeSources = new Map<
    BackgroundSituationId,
    { src: AudioBufferSourceNode; gain: GainNode }
  >();
  private soundscapeCleanSources = new Map<
    BackgroundSituationId,
    { src: AudioBufferSourceNode; gain: GainNode }
  >();
  private loadingPromise: Promise<void> | null = null;
  private activeOneShots = new Set<AudioBufferSourceNode>();
  private lastPlayedAt: Partial<Record<PenaltySoundName, number>> = {};

  private muted = false;
  private sfxVolume = 0.85;
  private ambienceVolume = 0.42;
  private ambienceDesired = false;
  private backgroundSituation: BackgroundSituation = 'sound_horeg';
  private closeupActive = false;
  private ambienceLoopStartCtxTime = 0;

  private keepAliveOsc: OscillatorNode | null = null;

  private createStadiumImpulse(ctx: AudioContext): AudioBuffer {
    const duration = 0.72;
    const len = Math.floor(ctx.sampleRate * duration);
    const ir = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const data = ir.getChannelData(ch);
      let seed = ch === 0 ? 1337 : 7331;
      for (let i = 0; i < len; i++) {
        seed = (seed * 16807) % 2147483647;
        const rand = (seed / 2147483647) * 2 - 1;
        const t = i / ctx.sampleRate;
        const env = Math.exp(-t * 5.8) * (1 - Math.exp(-t * 140));
        data[i] = rand * env * 0.45;
      }
    }
    return ir;
  }

  constructor() {
    if (typeof window !== 'undefined') {
      const handleVisibilityOrFocus = () => {
        if (document.visibilityState === 'visible' && this.ctx) {
          if (this.ctx.state !== 'running') {
            void this.ctx.resume().catch(() => {});
          }
          this.syncAmbienceLoop();
        }
      };
      window.addEventListener('visibilitychange', handleVisibilityOrFocus);
      window.addEventListener('focus', handleVisibilityOrFocus);
    }
  }

  private startKeepAliveOscillator(ctx: AudioContext): void {
    if (this.keepAliveOsc) return;
    try {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      // Sangat hening (0.0001) namun cukup menjaga AudioContext tetap aktif (tidak suspended) di Android WebView
      gain.gain.value = 0.0001;
      osc.frequency.value = 220;
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      this.keepAliveOsc = osc;
    } catch {
      // Abaikan jika diblokir browser sebelum interaksi
    }
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;

    if (!this.ctx) {
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : 1.0;

      const compressor = this.ctx.createDynamicsCompressor();
      compressor.threshold.value = -8;
      compressor.knee.value = 12;
      compressor.ratio.value = 4;
      compressor.attack.value = 0.004;
      compressor.release.value = 0.14;

      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = this.sfxVolume;

      this.ambienceGain = this.ctx.createGain();
      this.ambienceGain.gain.value = this.ambienceVolume;

      // Stereo stadium reverb bus for spacious realism
      const convolver = this.ctx.createConvolver();
      convolver.buffer = this.createStadiumImpulse(this.ctx);
      this.reverbSend = this.ctx.createGain();
      this.reverbSend.gain.value = 0.22;
      this.reverbSend.connect(convolver);
      convolver.connect(this.masterGain);

      this.sfxGain.connect(this.masterGain);
      this.sfxGain.connect(this.reverbSend);
      this.ambienceGain.connect(this.masterGain);
      this.masterGain.connect(compressor);
      compressor.connect(this.ctx.destination);
    }

    if (this.ctx.state === 'suspended') {
      void this.ctx
        .resume()
        .then(() => {
          if (this.ctx) this.startKeepAliveOscillator(this.ctx);
        })
        .catch(() => {});
    } else if (this.ctx.state === 'running') {
      this.startKeepAliveOscillator(this.ctx);
    }

    // Set MediaSession playbackState to playing so Android OS classifies audio as USAGE_MEDIA / USAGE_GAME
    if (typeof navigator !== 'undefined' && 'mediaSession' in navigator) {
      try {
        navigator.mediaSession.playbackState = 'playing';
      } catch {
        // Abaikan jika tidak didukung
      }
    }

    return this.ctx;
  }

  public async preloadAll(onProgress?: (loaded: number, total: number) => void): Promise<void> {
    const ctx = this.ensureContext();
    if (!ctx) return;
    if (this.loadingPromise) return this.loadingPromise;

    const sfxKeys = Object.keys(PENALTY_SOUND_PATHS) as PenaltySoundName[];
    const soundscapeKeys = Object.keys(SOUNDSCAPE_MP3_PATHS) as BackgroundSituationId[];
    const soundscapeCleanKeys = Object.keys(SOUNDSCAPE_CLEAN_MP3_PATHS) as BackgroundSituationId[];
    const total = sfxKeys.length + soundscapeKeys.length + soundscapeCleanKeys.length;
    let loaded = 0;

    const notify = () => {
      loaded++;
      onProgress?.(loaded, total);
    };

    const sfxPromises = sfxKeys.map(async (name) => {
      try {
        const resp = await fetch(PENALTY_SOUND_PATHS[name]);
        if (resp.ok) {
          const buf = await resp.arrayBuffer();
          const decoded = await ctx.decodeAudioData(buf);
          this.buffers.set(name, decoded);
        }
      } catch {
        // Safe fallback if file not decoded yet
      } finally {
        notify();
      }
    });

    const soundscapePromises = soundscapeKeys.map(async (id) => {
      try {
        const resp = await fetch(SOUNDSCAPE_MP3_PATHS[id]);
        if (resp.ok) {
          const buf = await resp.arrayBuffer();
          const decoded = await ctx.decodeAudioData(buf);
          this.soundscapeBuffers.set(id, decoded);
        }
      } catch {
        // Safe fallback if file not decoded yet
      } finally {
        notify();
      }
    });

    const soundscapeCleanPromises = soundscapeCleanKeys.map(async (id) => {
      try {
        const resp = await fetch(SOUNDSCAPE_CLEAN_MP3_PATHS[id]);
        if (resp.ok) {
          const buf = await resp.arrayBuffer();
          const decoded = await ctx.decodeAudioData(buf);
          this.soundscapeCleanBuffers.set(id, decoded);
        }
      } catch {
        // Safe fallback if file not decoded yet
      } finally {
        notify();
      }
    });

    this.loadingPromise = Promise.all([
      ...sfxPromises,
      ...soundscapePromises,
      ...soundscapeCleanPromises,
    ]).then(() => {
      this.syncAmbienceLoop();
    });

    return this.loadingPromise;
  }

  public isRunning(): boolean {
    return this.ctx?.state === 'running';
  }

  public unlockAndPreload(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    if (ctx.state === 'suspended') {
      void ctx
        .resume()
        .then(() => {
          this.syncAmbienceLoop();
        })
        .catch(() => {});
    } else {
      this.syncAmbienceLoop();
    }
    void this.preloadAll();
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : 1.0, this.ctx.currentTime, 0.02);
    }
    this.syncAmbienceLoop();
  }

  public setSfxVolume(vol: number): void {
    this.sfxVolume = Math.max(0, Math.min(1, vol));
    if (this.sfxGain && this.ctx) {
      this.sfxGain.gain.setTargetAtTime(this.sfxVolume, this.ctx.currentTime, 0.02);
    }
  }

  public setAmbienceVolume(vol: number): void {
    this.ambienceVolume = Math.max(0, Math.min(1, vol));
    this.updateSoundscapeMix(false);
    this.syncAmbienceLoop();
  }

  public startAmbience(): void {
    this.ambienceDesired = true;
    this.unlockAndPreload();
    this.syncAmbienceLoop();
  }

  public stopAmbience(): void {
    this.ambienceDesired = false;
    this.stopAmbienceNode();
  }

  private getOrCreateSoundscapeBuffer(
    ctx: AudioContext,
    id: BackgroundSituationId
  ): AudioBuffer {
    const cached = this.soundscapeBuffers.get(id);
    if (cached) return cached;
    const data = createSoundHoregSoundscape(ctx.sampleRate);

    const buf = ctx.createBuffer(2, data.left.length, data.sampleRate);
    buf.getChannelData(0).set(data.left);
    buf.getChannelData(1).set(data.right);
    this.soundscapeBuffers.set(id, buf);
    return buf;
  }

  public setBackgroundSituation(situation: BackgroundSituation): void {
    this.backgroundSituation = situation;
    this.updateSoundscapeMix();
  }

  public getBackgroundSituation(): BackgroundSituation {
    return this.backgroundSituation;
  }

  public setSoundHoregCloseup(active: boolean): void {
    if (this.closeupActive === active) return;
    this.closeupActive = active;
    if (active) {
      this.unlockAndPreload();
      this.syncAmbienceLoop();
    }
    this.updateSoundscapeMix(false);
  }

  public isSoundHoregCloseup(): boolean {
    return this.closeupActive;
  }

  private getEffectiveAmbienceGain(): number {
    if (this.ambienceVolume <= 0.01) return 0;
    if (this.closeupActive) {
      return Math.min(1.35, Math.max(0.92, this.ambienceVolume * 2.45));
    }
    return this.ambienceVolume;
  }

  private updateSoundscapeMix(instant = false): void {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const hasClean = this.soundscapeCleanSources.size > 0;
    const megaphoneTarget = this.closeupActive && hasClean ? 0.0 : 1.0;
    const cleanTarget = this.closeupActive && hasClean ? 1.0 : 0.0;
    const ambTarget = this.getEffectiveAmbienceGain();

    if (this.ambienceGain) {
      if (instant) {
        this.ambienceGain.gain.setValueAtTime(ambTarget, now);
      } else {
        this.ambienceGain.gain.setTargetAtTime(ambTarget, now, this.closeupActive ? 0.08 : 0.2);
      }
    }

    for (const [, entry] of this.soundscapeSources.entries()) {
      if (instant) {
        entry.gain.gain.setValueAtTime(megaphoneTarget, now);
      } else {
        entry.gain.gain.setTargetAtTime(megaphoneTarget, now, 0.12);
      }
    }
    for (const [, entry] of this.soundscapeCleanSources.entries()) {
      if (instant) {
        entry.gain.gain.setValueAtTime(cleanTarget, now);
      } else {
        entry.gain.gain.setTargetAtTime(cleanTarget, now, 0.12);
      }
    }
  }

  private stopAmbienceNode(): void {
    for (const entry of this.soundscapeSources.values()) {
      try {
        entry.src.stop();
        entry.src.disconnect();
        entry.gain.disconnect();
      } catch {
        // already stopped
      }
    }
    this.soundscapeSources.clear();

    for (const entry of this.soundscapeCleanSources.values()) {
      try {
        entry.src.stop();
        entry.src.disconnect();
        entry.gain.disconnect();
      } catch {
        // already stopped
      }
    }
    this.soundscapeCleanSources.clear();
  }

  private syncAmbienceLoop(): void {
    if (!this.ambienceDesired || this.muted || this.ambienceVolume <= 0.01) {
      this.stopAmbienceNode();
      return;
    }

    const ctx = this.ensureContext();
    if (!ctx || !this.ambienceGain) return;

    const situationIds: BackgroundSituationId[] = ['sound_horeg'];

    let startedAny = false;
    for (const id of situationIds) {
      const buffer = this.getOrCreateSoundscapeBuffer(ctx, id);
      const existing = this.soundscapeSources.get(id);
      if (existing && existing.src.buffer !== buffer) {
        try {
          existing.src.stop();
          existing.src.disconnect();
          existing.gain.disconnect();
        } catch {
          // already stopped
        }
        this.soundscapeSources.delete(id);
      }

      if (!this.soundscapeSources.has(id)) {
        const src = ctx.createBufferSource();
        src.buffer = buffer;
        src.loop = true;

        const gain = ctx.createGain();
        gain.gain.value = 0.0;
        src.connect(gain);
        gain.connect(this.ambienceGain);

        this.ambienceLoopStartCtxTime = ctx.currentTime;
        src.start(0);
        this.soundscapeSources.set(id, { src, gain });
        startedAny = true;
      }

      const cleanBuf = this.soundscapeCleanBuffers.get(id);
      if (cleanBuf) {
        const existingClean = this.soundscapeCleanSources.get(id);
        if (existingClean && existingClean.src.buffer !== cleanBuf) {
          try {
            existingClean.src.stop();
            existingClean.src.disconnect();
            existingClean.gain.disconnect();
          } catch {
            // already stopped
          }
          this.soundscapeCleanSources.delete(id);
        }

        if (!this.soundscapeCleanSources.has(id)) {
          const cleanSrc = ctx.createBufferSource();
          cleanSrc.buffer = cleanBuf;
          cleanSrc.loop = true;

          const cleanGain = ctx.createGain();
          cleanGain.gain.value = 0.0;
          cleanSrc.connect(cleanGain);
          cleanGain.connect(this.ambienceGain);

          const elapsed = Math.max(0, ctx.currentTime - this.ambienceLoopStartCtxTime);
          const offset = cleanBuf.duration > 0 ? elapsed % cleanBuf.duration : 0;
          cleanSrc.start(0, offset);
          this.soundscapeCleanSources.set(id, { src: cleanSrc, gain: cleanGain });
          startedAny = true;
        }
      }
    }

    this.updateSoundscapeMix(startedAny);
  }

  /**
   * Memutar fallback sintetis ringan jika file MP3 belum selesai di-decode pada klik pertama.
   */
  private playFallbackSynth(
    ctx: AudioContext,
    name: PenaltySoundName,
    volume: number,
    pan: number
  ): void {
    if (!this.sfxGain) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    const panner = typeof ctx.createStereoPanner === 'function' ? ctx.createStereoPanner() : null;
    if (panner) {
      panner.pan.value = pan;
      osc.connect(g);
      g.connect(panner);
      panner.connect(this.sfxGain);
    } else {
      osc.connect(g);
      g.connect(this.sfxGain);
    }

    if (name === 'whistle') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(2800, now);
      osc.frequency.setValueAtTime(2950, now + 0.08);
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.25 * volume, now + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.35);
      osc.start(now);
      osc.stop(now + 0.36);
    } else if (name === 'kick' || name === 'save_catch') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(160, now);
      osc.frequency.exponentialRampToValueAtTime(48, now + 0.14);
      g.gain.setValueAtTime(0.5 * volume, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
      osc.start(now);
      osc.stop(now + 0.19);
    } else if (name === 'post_hit') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(512, now);
      g.gain.setValueAtTime(0.35 * volume, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
      osc.start(now);
      osc.stop(now + 0.46);
    } else {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(name === 'shout_goal' ? 523 : 330, now);
      g.gain.setValueAtTime(0.18 * volume, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.35);
      osc.start(now);
      osc.stop(now + 0.36);
    }
  }

  public play(
    name: PenaltySoundName,
    options: { volume?: number; playbackRate?: number; cooldownMs?: number; pan?: number } = {}
  ): void {
    if (this.muted) return;
    const now = performance.now();
    const cooldown = options.cooldownMs ?? 70;
    const prev = this.lastPlayedAt[name] ?? 0;
    if (now - prev < cooldown) return;
    this.lastPlayedAt[name] = now;

    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;

    const vol = Math.max(0, Math.min(1.2, options.volume ?? 0.9));
    const pan = Math.max(-0.9, Math.min(0.9, options.pan ?? 0));
    const buffer = this.buffers.get(name);
    if (!buffer) {
      void this.preloadAll();
      this.playFallbackSynth(ctx, name, vol, pan);
      return;
    }

    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.playbackRate.value = options.playbackRate ?? 1.0;

    const gain = ctx.createGain();
    gain.gain.value = vol;

    const panner = typeof ctx.createStereoPanner === 'function' ? ctx.createStereoPanner() : null;
    if (panner) {
      panner.pan.value = pan;
      src.connect(gain);
      gain.connect(panner);
      panner.connect(this.sfxGain);
    } else {
      src.connect(gain);
      gain.connect(this.sfxGain);
    }

    this.activeOneShots.add(src);
    src.onended = () => {
      this.activeOneShots.delete(src);
      try {
        src.disconnect();
        gain.disconnect();
        panner?.disconnect();
      } catch {
        // already disconnected
      }
    };
    src.start(0);
  }

  public stopAllSfx(): void {
    for (const src of this.activeOneShots) {
      try {
        src.onended = null;
        src.stop();
        src.disconnect();
      } catch {
        // already stopped
      }
    }
    this.activeOneShots.clear();
  }
}

export const penaltyAudio = new PenaltyAudioEngine();
