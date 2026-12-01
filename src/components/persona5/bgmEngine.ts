import {
  BGM_CROSSFADE_MS,
  BGM_DEFAULT_VOLUME,
  type BgmEngineKind,
  type BgmTrack,
} from '../../data/bgm';

type AudioSession =
  | {
      kind: 'audio-webaudio' | 'audio-direct';
      audio: HTMLAudioElement;
      busGain: GainNode | null;
      timer?: undefined;
    }
  | {
      kind: 'synth';
      audio?: undefined;
      busGain: GainNode;
      step: number;
      offsetSec: number;
      startedAtPerf: number;
      pausedAt: number;
      timer: ReturnType<typeof setInterval> | null;
    };

export type PlayResult = { ok: boolean; blocked: boolean };

export class P5DualAudioEngine {
  crossfadeMs = BGM_CROSSFADE_MS;
  fallbackSynth = true;

  ctx: AudioContext | null = null;
  masterGain: GainNode | null = null;
  analyser: AnalyserNode | null = null;
  freqData: Uint8Array<ArrayBuffer> | null = null;

  activeSession: AudioSession | null = null;
  volume = BGM_DEFAULT_VOLUME;
  muted = false;
  isPlaying = false;
  isLoading = false;
  currentTrack: BgmTrack | null = null;
  engineKind: BgmEngineKind = 'idle';
  playSeq = 0;
  blobUrlCache = new Map<string, string>();
  upgradingBlob = false;
  onTrackEnded: (() => void) | null = null;
  onStateChange: (() => void) | null = null;

  ensureContext(): boolean {
    if (typeof window === 'undefined') return false;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return false;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.analyser = this.ctx.createAnalyser();
      this.analyser.fftSize = 128;
      this.analyser.smoothingTimeConstant = 0.78;
      this.freqData = new Uint8Array(new ArrayBuffer(this.analyser.frequencyBinCount));

      this.masterGain.gain.value = this.muted ? 0 : this.volume;
      this.masterGain.connect(this.analyser);
      this.analyser.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return true;
  }

  setVolume(vol: number) {
    this.volume = Math.max(0, Math.min(1, vol));
    this._applyMasterGain();
  }

  setMuted(muted: boolean) {
    this.muted = Boolean(muted);
    this._applyMasterGain();
  }

  private _applyMasterGain() {
    const target = this.muted ? 0 : this.volume;
    if (this.ctx && this.masterGain) {
      const now = this.ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setTargetAtTime(target, now, 0.025);
    }
    if (this.activeSession?.kind === 'audio-direct' && this.activeSession.audio) {
      this.activeSession.audio.volume = target;
    }
  }

  async playTrack(
    track: BgmTrack,
    { startTime = 0, crossfade = true }: { startTime?: number; crossfade?: boolean } = {},
  ): Promise<PlayResult> {
    const seq = ++this.playSeq;
    this.currentTrack = track;
    this.isLoading = true;
    this.onStateChange?.();

    const hasWebAudio = this.ensureContext();
    const fadeSec = crossfade ? (this.crossfadeMs || 400) / 1000 : 0.08;
    const prevSession = this.activeSession;
    let nextSession: AudioSession | null = null;
    let blockedByAutoplay = false;

    if (track.src.trim()) {
      try {
        nextSession = await this._createAudioFileSession(track, startTime, fadeSec, hasWebAudio);
      } catch (err) {
        const error = err as { name?: string; code?: string } | null;
        if (error && (error.name === 'NotAllowedError' || error.code === 'AUTOPLAY_BLOCKED')) {
          blockedByAutoplay = true;
        } else {
          console.warn('[P5Bgm] 真实音频加载失败，准备检查兜底引擎:', err);
        }
        nextSession = null;
      }
    }

    if (seq !== this.playSeq) {
      if (nextSession) this._fadeOutAndDestroy(nextSession, 0.05);
      return { ok: false, blocked: false };
    }

    if (blockedByAutoplay) {
      this.isLoading = false;
      this.isPlaying = false;
      this.onStateChange?.();
      return { ok: false, blocked: true };
    }

    if (!nextSession && this.fallbackSynth && hasWebAudio) {
      nextSession = this._createSynthSession(startTime, fadeSec);
    }

    this.isLoading = false;

    if (!nextSession) {
      this.isPlaying = false;
      this.engineKind = 'idle';
      this.onStateChange?.();
      return { ok: false, blocked: false };
    }

    this.activeSession = nextSession;
    this.isPlaying = true;
    this.engineKind = nextSession.kind === 'synth' ? 'web-audio-synth' : 'audio-file';

    if (prevSession) {
      this._fadeOutAndDestroy(prevSession, fadeSec);
    }

    this.onStateChange?.();
    return { ok: true, blocked: false };
  }

  pause() {
    if (!this.activeSession || !this.isPlaying) return;
    this.isPlaying = false;
    const session = this.activeSession;
    if (session.kind === 'synth') {
      session.pausedAt = this.getCurrentTime();
      if (session.timer) {
        clearInterval(session.timer);
        session.timer = null;
      }
      if (this.ctx && session.busGain) {
        const now = this.ctx.currentTime;
        session.busGain.gain.cancelScheduledValues(now);
        session.busGain.gain.setTargetAtTime(0.0001, now, 0.04);
      }
    } else if (session.audio) {
      session.audio.pause();
    }
    this.onStateChange?.();
  }

  async resume(): Promise<PlayResult> {
    if (!this.currentTrack) return { ok: false, blocked: false };
    this.ensureContext();
    if (!this.activeSession) {
      return this.playTrack(this.currentTrack, { startTime: 0, crossfade: false });
    }
    const session = this.activeSession;
    if (session.kind === 'synth') {
      return this.playTrack(this.currentTrack, { startTime: session.pausedAt || 0, crossfade: false });
    }
    if (session.audio) {
      try {
        await session.audio.play();
        this.isPlaying = true;
        this.onStateChange?.();
        return { ok: true, blocked: false };
      } catch (err) {
        const error = err as { name?: string } | null;
        return { ok: false, blocked: Boolean(error && error.name === 'NotAllowedError') };
      }
    }
    return { ok: false, blocked: false };
  }

  seek(seconds: number) {
    if (!this.currentTrack) return;
    const dur = this.getDuration();
    const clamped = Math.max(0, Math.min(dur, seconds));
    if (!this.activeSession) return;
    const session = this.activeSession;
    if (session.kind === 'synth') {
      session.offsetSec = clamped;
      session.startedAtPerf = performance.now();
      session.pausedAt = clamped;
      return;
    }
    if (!session.audio) return;

    const audio = session.audio;
    if (this._canSeekTo(audio, clamped)) {
      try {
        audio.currentTime = clamped;
        const checkSeq = this.playSeq;
        window.setTimeout(() => {
          if (checkSeq !== this.playSeq || this.activeSession !== session || !this.currentTrack) return;
          if (clamped > 2 && audio.currentTime < 1 && !audio.seeking) {
            void this._upgradeToBlobAndSeek(this.currentTrack, clamped, this.isPlaying);
          }
        }, 160);
        return;
      } catch {
        /* Fallback to Blob seek below. */
      }
    }

    void this._upgradeToBlobAndSeek(this.currentTrack, clamped, this.isPlaying);
  }

  private _canSeekTo(audio: HTMLAudioElement, target: number): boolean {
    try {
      if (!audio.seekable || audio.seekable.length === 0) return false;
      for (let index = 0; index < audio.seekable.length; index++) {
        const start = audio.seekable.start(index);
        const end = audio.seekable.end(index);
        if (end - start > 1 && target >= start && target <= end + 0.5) {
          return true;
        }
      }
    } catch {
      return false;
    }
    return false;
  }

  private async _getBlobUrl(src: string): Promise<string> {
    const cached = this.blobUrlCache.get(src);
    if (cached) return cached;
    const response = await fetch(src);
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const blob = await response.blob();
    const url = URL.createObjectURL(blob);
    this.blobUrlCache.set(src, url);
    return url;
  }

  private async _upgradeToBlobAndSeek(track: BgmTrack, targetSec: number, shouldPlay: boolean) {
    if (!track.src || this.upgradingBlob) return;
    const seq = this.playSeq;
    this.upgradingBlob = true;
    this.isLoading = true;
    this.onStateChange?.();

    try {
      const blobUrl = await this._getBlobUrl(track.src);
      if (seq !== this.playSeq) return;
      const prevSession = this.activeSession;
      const blobTrack: BgmTrack = { ...track, src: blobUrl };
      const hasWebAudio = this.ensureContext();
      const nextSession = await this._createAudioFileSession(
        blobTrack,
        targetSec,
        0.06,
        hasWebAudio,
        shouldPlay,
      );
      if (seq !== this.playSeq) {
        this._fadeOutAndDestroy(nextSession, 0.04);
        return;
      }
      this.activeSession = nextSession;
      this.isPlaying = shouldPlay;
      this.engineKind = 'audio-file';
      if (prevSession) this._fadeOutAndDestroy(prevSession, 0.08);
    } catch (err) {
      console.warn('[P5Bgm] Blob Seek 升级失败:', err);
    } finally {
      this.upgradingBlob = false;
      this.isLoading = false;
      this.onStateChange?.();
    }
  }

  getCurrentTime(): number {
    if (!this.activeSession) return 0;
    const session = this.activeSession;
    if (session.kind === 'synth') {
      if (!this.isPlaying) return session.pausedAt || 0;
      const elapsed = (performance.now() - session.startedAtPerf) / 1000;
      const current = session.offsetSec + elapsed;
      const dur = this.getDuration();
      if (current >= dur) {
        session.offsetSec = 0;
        session.startedAtPerf = performance.now();
        queueMicrotask(() => this.onTrackEnded?.());
        return dur;
      }
      return current;
    }
    return session.audio?.currentTime || 0;
  }

  getDuration(): number {
    if (
      this.activeSession?.kind !== 'synth' &&
      this.activeSession?.audio &&
      Number.isFinite(this.activeSession.audio.duration) &&
      this.activeSession.audio.duration > 0
    ) {
      return this.activeSession.audio.duration;
    }
    return this.currentTrack?.duration || 180;
  }

  getSpectrumBytes(): Uint8Array | null {
    if (!this.isPlaying) return null;
    if (
      this.analyser &&
      this.freqData &&
      this.activeSession &&
      this.activeSession.kind !== 'audio-direct'
    ) {
      this.analyser.getByteFrequencyData(this.freqData);
      return this.freqData;
    }
    const fallback = new Uint8Array(64);
    const now = performance.now() * 0.0042;
    for (let index = 0; index < 64; index++) {
      const wave =
        (Math.sin(now + index * 0.36) * 0.5 + 0.5) *
        (Math.cos(now * 0.65 - index * 0.18) * 0.35 + 0.65);
      fallback[index] = Math.max(10, Math.min(235, Math.round(wave * (1 - index / 78) * 215)));
    }
    return fallback;
  }

  private _createAudioFileSession(
    track: BgmTrack,
    startTime: number,
    fadeSec: number,
    hasWebAudio: boolean,
    autoPlay = true,
  ): Promise<AudioSession> {
    return new Promise((resolve, reject) => {
      const audio = new Audio();
      audio.preload = 'auto';
      const isBlob = /^blob:/i.test(track.src);
      const isHttp = /^https?:/i.test(window.location.protocol);
      if (isHttp && !isBlob) {
        audio.crossOrigin = 'anonymous';
      }
      audio.src = this.blobUrlCache.get(track.src) || track.src;

      let settled = false;
      const cleanup = () => {
        audio.removeEventListener('loadedmetadata', onLoadedMetadata);
        audio.removeEventListener('canplay', onCanPlay);
        audio.removeEventListener('error', onError);
      };

      const finishError = (err: unknown) => {
        if (settled) return;
        settled = true;
        cleanup();
        try {
          audio.pause();
          audio.src = '';
        } catch {
          /* Ignore audio cleanup failure. */
        }
        reject(err);
      };

      const onError = () => finishError(new Error(`Failed to load audio: ${track.src}`));

      const applyStartTime = () => {
        if (startTime > 0 && Number.isFinite(audio.duration) && startTime < audio.duration - 0.5) {
          try {
            audio.currentTime = startTime;
          } catch {
            /* Seek will retry after buffering. */
          }
        }
      };

      const onLoadedMetadata = () => {
        applyStartTime();
      };

      const onCanPlay = async () => {
        if (settled) return;
        settled = true;
        cleanup();
        applyStartTime();

        let busGain: GainNode | null = null;
        let kind: 'audio-webaudio' | 'audio-direct' = 'audio-direct';

        if (hasWebAudio && (isHttp || isBlob) && this.ctx && this.masterGain) {
          try {
            const source = this.ctx.createMediaElementSource(audio);
            busGain = this.ctx.createGain();
            const now = this.ctx.currentTime;
            busGain.gain.setValueAtTime(0.0001, now);
            busGain.gain.linearRampToValueAtTime(1, now + fadeSec);
            source.connect(busGain);
            busGain.connect(this.masterGain);
            kind = 'audio-webaudio';
          } catch {
            kind = 'audio-direct';
          }
        }

        if (kind === 'audio-direct') {
          audio.volume = autoPlay ? 0 : this.muted ? 0 : this.volume;
        }

        audio.onended = () => {
          this.onTrackEnded?.();
        };

        if (!autoPlay) {
          resolve({ kind, audio, busGain });
          return;
        }

        try {
          await audio.play();
          if (kind === 'audio-direct') {
            this._rampHtmlAudio(audio, 0, this.muted ? 0 : this.volume, fadeSec * 1000);
          }
          resolve({ kind, audio, busGain });
        } catch (err) {
          try {
            audio.pause();
            audio.src = '';
          } catch {
            /* Ignore cleanup errors. */
          }
          reject(err);
        }
      };

      audio.addEventListener('loadedmetadata', onLoadedMetadata, { once: true });
      audio.addEventListener('canplay', onCanPlay, { once: true });
      audio.addEventListener('error', onError, { once: true });
      audio.load();
    });
  }

  private _rampHtmlAudio(
    audio: HTMLAudioElement,
    from: number,
    to: number,
    ms: number,
    onDone?: () => void,
  ) {
    const start = performance.now();
    const step = (now: number) => {
      const progress = Math.min(1, (now - start) / Math.max(16, ms));
      try {
        audio.volume = Math.max(0, Math.min(1, from + (to - from) * progress));
      } catch {
        /* Ignore detached element errors. */
      }
      if (progress < 1) requestAnimationFrame(step);
      else onDone?.();
    };
    requestAnimationFrame(step);
  }

  private _createSynthSession(startTime: number, fadeSec: number): AudioSession {
    const ctx = this.ctx!;
    const busGain = ctx.createGain();
    const busFilter = ctx.createBiquadFilter();
    busFilter.type = 'lowpass';
    busFilter.frequency.value = 1400;

    const now = ctx.currentTime;
    busGain.gain.setValueAtTime(0.0001, now);
    busGain.gain.linearRampToValueAtTime(0.7, now + fadeSec);
    busFilter.connect(busGain);
    busGain.connect(this.masterGain!);

    const chords = [
      [261.63, 311.13, 392.0, 466.16],
      [233.08, 293.66, 349.23, 440.0],
      [207.65, 261.63, 311.13, 392.0],
      [196.0, 246.94, 293.66, 349.23],
    ];
    const session: AudioSession = {
      kind: 'synth',
      busGain,
      step: 0,
      offsetSec: startTime || 0,
      startedAtPerf: performance.now(),
      pausedAt: startTime || 0,
      timer: null,
    };

    const trigger = () => {
      const time = ctx.currentTime;
      const bar = Math.floor(session.step / 8) % chords.length;
      const sub = session.step % 8;
      if (sub === 0) {
        chords[bar].forEach((freq) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(freq, time);
          gain.gain.setValueAtTime(0.0001, time);
          gain.gain.linearRampToValueAtTime(0.055, time + 0.05);
          gain.gain.exponentialRampToValueAtTime(0.0008, time + 2.8);
          osc.connect(gain);
          gain.connect(busFilter);
          osc.start(time);
          osc.stop(time + 2.9);
        });
      }
      session.step += 1;
    };

    trigger();
    session.timer = setInterval(trigger, 380);
    return session;
  }

  private _fadeOutAndDestroy(session: AudioSession, fadeSec: number) {
    if (session.kind === 'synth' && session.timer) {
      clearInterval(session.timer);
      session.timer = null;
    }
    if (session.kind === 'audio-direct' && session.audio) {
      const audio = session.audio;
      this._rampHtmlAudio(audio, audio.volume, 0, fadeSec * 1000, () => {
        try {
          audio.pause();
          audio.src = '';
        } catch {
          /* Ignore cleanup errors. */
        }
      });
      return;
    }
    if (this.ctx && session.busGain) {
      const now = this.ctx.currentTime;
      session.busGain.gain.cancelScheduledValues(now);
      session.busGain.gain.setValueAtTime(Math.max(0.0001, session.busGain.gain.value), now);
      session.busGain.gain.linearRampToValueAtTime(0.0001, now + fadeSec);
    }
    window.setTimeout(() => {
      try {
        if (session.audio) {
          session.audio.pause();
          session.audio.src = '';
        }
      } catch {
        /* Ignore cleanup errors. */
      }
      try {
        session.busGain?.disconnect();
      } catch {
        /* Ignore cleanup errors. */
      }
    }, Math.round(fadeSec * 1000) + 90);
  }
}

declare global {
  var __p5BgmEngine: P5DualAudioEngine | undefined;
}

export function getBgmEngine(): P5DualAudioEngine {
  if (typeof globalThis !== 'undefined') {
    globalThis.__p5BgmEngine ??= new P5DualAudioEngine();
    return globalThis.__p5BgmEngine;
  }
  return new P5DualAudioEngine();
}
