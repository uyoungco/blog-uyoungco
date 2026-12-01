import { motion, useReducedMotion } from 'motion/react';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  BGM_DEFAULT_MODE,
  BGM_DEFAULT_VOLUME,
  BGM_STORAGE_KEY,
  bgmTracks,
  formatBgmTime,
  getBgmTrackById,
  matchBgmTrack,
  type BgmPlayMode,
} from '../../data/bgm';
import { getBgmEngine } from './bgmEngine';
import {
  appStore,
  bgmEngineKindAtom,
  bgmExpandedAtom,
  bgmLoadingAtom,
  bgmMutedAtom,
  bgmPlayModeAtom,
  bgmPlayingAtom,
  bgmResumeHintAtom,
  bgmToastAtom,
  bgmTrackIdAtom,
  bgmVolumeAtom,
  pageSceneAtom,
  pathnameAtom,
  readPreference,
  savePreference,
  themeAtom,
  useAppAtom,
  useAppAtomValue,
} from './state';

type PersistedBgmState = {
  volume?: number;
  muted?: boolean;
  playMode?: BgmPlayMode;
  expanded?: boolean;
  trackId?: string;
  currentTime?: number;
  wasPlaying?: boolean;
};

const MODE_ITEMS: Array<{ value: BgmPlayMode; label: string; sub: string; toast: string }> = [
  { value: 'auto-scene', label: '随页切歌', sub: 'AUTO SCENE', toast: '已开启：随页面自动切歌' },
  { value: 'loop-one', label: '单曲循环', sub: 'LOOP ONE', toast: '已锁定：当前单曲循环' },
  { value: 'playlist', label: '列表顺序', sub: 'PLAYLIST', toast: '已切换：列表顺序播放' },
];

function PlayIcon({ playing }: { playing: boolean }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      {playing ? (
        <path d="M6 4.5h4.5v15H6v-15zm7.5 0H18v15h-4.5v-15z" />
      ) : (
        <path d="M7 4.5v15l12.5-7.5L7 4.5z" />
      )}
    </svg>
  );
}

function VolumeIcon({ muted }: { muted: boolean }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      {muted ? (
        <path d="M16.5 12c0-1.77-1.02-3.29-2.5-4.03v2.21l2.45 2.45c.03-.2.05-.41.05-.63zm2.5 0c0 .94-.2 1.82-.54 2.64l1.51 1.51C20.63 14.91 21 13.5 21 12c0-4.28-2.99-7.86-7-8.77v2.06c2.89.86 5 3.54 5 6.71zM4.27 3L3 4.27 7.73 9H3v6h4l5 5v-6.73l4.25 4.25c-.67.52-1.42.93-2.25 1.18v2.06c1.38-.31 2.63-.95 3.69-1.81L19.73 21 21 19.73l-9-9L4.27 3zM12 4L9.91 6.09 12 8.18V4z" />
      ) : (
        <path d="M3 9v6h4l5 5V4L7 9H3zm13.5 3c0-1.77-1.02-3.29-2.5-4.03v8.05c1.48-.73 2.5-2.25 2.5-4.02zM14 3.23v2.06c2.89.86 5 3.54 5 6.71s-2.11 5.85-5 6.71v2.06c4.01-.91 7-4.49 7-8.77s-2.99-7.86-7-8.77z" />
      )}
    </svg>
  );
}

declare global {
  interface Window {
    P5BgmPlayer?: {
      syncRoute: (pathname?: string, options?: { autoToast?: boolean }) => void;
      playTrack: (trackId: string, options?: { crossfade?: boolean; startTime?: number; reasonTag?: string }) => Promise<boolean>;
      togglePlay: () => Promise<void>;
      next: () => void;
      prev: () => void;
      setVolume: (value: number) => void;
      toggleMute: () => void;
      setMode: (mode: BgmPlayMode) => void;
      setExpanded: (expanded: boolean) => void;
    };
  }
}

export default function BgmPlayer() {
  const [trackId, setTrackId] = useAppAtom(bgmTrackIdAtom);
  const [playMode, setPlayMode] = useAppAtom(bgmPlayModeAtom);
  const [volume, setVolume] = useAppAtom(bgmVolumeAtom);
  const [muted, setMuted] = useAppAtom(bgmMutedAtom);
  const [expanded, setExpanded] = useAppAtom(bgmExpandedAtom);
  const [playing, setPlaying] = useAppAtom(bgmPlayingAtom);
  const [loading, setLoading] = useAppAtom(bgmLoadingAtom);
  const [resumeHint, setResumeHint] = useAppAtom(bgmResumeHintAtom);
  const [engineKind, setEngineKind] = useAppAtom(bgmEngineKindAtom);
  const [toast, setToast] = useAppAtom(bgmToastAtom);
  const pathname = useAppAtomValue(pathnameAtom);
  const pageScene = useAppAtomValue(pageSceneAtom);
  const theme = useAppAtomValue(themeAtom);
  const reduceMotion = useReducedMotion();

  const [mounted, setMounted] = useState(false);
  const [displayCover, setDisplayCover] = useState(bgmTracks[0].cover);
  const [coverSwapping, setCoverSwapping] = useState(false);
  const [marqueeOverflow, setMarqueeOverflow] = useState(false);
  const [seeking, setSeeking] = useState(false);
  const [displayTime, setDisplayTime] = useState(0);
  const [displayDuration, setDisplayDuration] = useState(bgmTracks[0].duration);

  const engineRef = useRef(getBgmEngine());
  const savedTimeRef = useRef(0);
  const seekingRef = useRef(false);
  const seekLockUntilRef = useRef(0);
  const toastTimerRef = useRef<number | undefined>(undefined);
  const coverTimerRef = useRef<number | undefined>(undefined);
  const hydratedRef = useRef(false);
  const prevThemeRef = useRef(theme);
  const lastRouteRef = useRef('');

  const vizCanvasRef = useRef<HTMLCanvasElement>(null);
  const canvasSizeRef = useRef({ width: 340, height: 46 });
  const peakHoldRef = useRef(new Float32Array(28));
  const seekBarRef = useRef<HTMLDivElement>(null);
  const seekFillRef = useRef<HTMLDivElement>(null);
  const seekThumbRef = useRef<HTMLDivElement>(null);
  const curTimeRef = useRef<HTMLSpanElement>(null);
  const durTimeRef = useRef<HTMLSpanElement>(null);
  const miniEqRef = useRef<HTMLDivElement>(null);
  const marqueeRef = useRef<HTMLDivElement>(null);
  const marqueeTrackRef = useRef<HTMLDivElement>(null);
  const playlistRef = useRef<HTMLUListElement>(null);

  const track = getBgmTrackById(trackId);

  const persistState = useCallback(() => {
    const engine = engineRef.current;
    const isNowPlaying = appStore.get(bgmPlayingAtom);
    const payload: PersistedBgmState = {
      volume: appStore.get(bgmVolumeAtom),
      muted: appStore.get(bgmMutedAtom),
      playMode: appStore.get(bgmPlayModeAtom),
      expanded: appStore.get(bgmExpandedAtom),
      trackId: appStore.get(bgmTrackIdAtom),
      currentTime: Math.floor(isNowPlaying ? engine.getCurrentTime() : savedTimeRef.current),
      wasPlaying: isNowPlaying,
    };
    savePreference(BGM_STORAGE_KEY, JSON.stringify(payload));
  }, []);

  const showToast = useCallback(
    (tag: string, text: string) => {
      setToast({ id: performance.now(), tag, text });
      window.clearTimeout(toastTimerRef.current);
      toastTimerRef.current = window.setTimeout(() => {
        setToast(null);
      }, 2400);
    },
    [setToast],
  );

  const swapCover = useCallback((nextCover: string, animate: boolean) => {
    window.clearTimeout(coverTimerRef.current);
    if (!animate) {
      setDisplayCover(nextCover);
      setCoverSwapping(false);
      return;
    }
    setCoverSwapping(true);
    coverTimerRef.current = window.setTimeout(() => {
      setDisplayCover(nextCover);
      setCoverSwapping(false);
    }, 120);
  }, []);

  const resizeCanvas = useCallback(() => {
    const canvas = vizCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvasSizeRef.current = { width: rect.width, height: rect.height };
    canvas.width = Math.round(rect.width * dpr);
    canvas.height = Math.round(rect.height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }, []);

  const syncSeekVisual = useCallback((currentSec: number, durationSec: number) => {
    const safeDur = Math.max(1, durationSec || 180);
    const clamped = Math.max(0, Math.min(safeDur, currentSec));
    const ratio = clamped / safeDur;
    const pct = `${(ratio * 100).toFixed(2)}%`;
    if (seekFillRef.current) seekFillRef.current.style.width = pct;
    if (seekThumbRef.current) seekThumbRef.current.style.left = pct;
    if (curTimeRef.current) curTimeRef.current.textContent = formatBgmTime(clamped);
    if (durTimeRef.current) durTimeRef.current.textContent = formatBgmTime(safeDur);
    seekBarRef.current?.setAttribute('aria-valuenow', String(Math.round(ratio * 100)));
    return clamped;
  }, []);

  const playTrack = useCallback(
    async (
      nextTrackId: string,
      {
        crossfade = true,
        startTime = 0,
        reasonTag = '',
      }: { crossfade?: boolean; startTime?: number; reasonTag?: string } = {},
    ) => {
      const target = getBgmTrackById(nextTrackId);
      const changed = target.id !== appStore.get(bgmTrackIdAtom);
      setTrackId(target.id);
      savedTimeRef.current = startTime;
      setResumeHint(false);
      setDisplayTime(startTime);
      setDisplayDuration(target.duration);
      syncSeekVisual(startTime, target.duration);
      swapCover(target.cover, changed);

      const engine = engineRef.current;
      const result = await engine.playTrack(target, { startTime, crossfade });
      setPlaying(result.ok);
      setLoading(engine.isLoading);
      setEngineKind(engine.engineKind);
      if (result.blocked) {
        setResumeHint(true);
      }
      persistState();
      if (result.ok && reasonTag) {
        showToast(reasonTag, `${target.sceneCode} · ${target.title}`);
      }
      return result.ok;
    },
    [
      persistState,
      setEngineKind,
      setLoading,
      setPlaying,
      setResumeHint,
      setTrackId,
      showToast,
      swapCover,
      syncSeekVisual,
    ],
  );

  const togglePlay = useCallback(async () => {
    const engine = engineRef.current;
    const isNowPlaying = appStore.get(bgmPlayingAtom);
    const currentId = appStore.get(bgmTrackIdAtom);
    if (isNowPlaying) {
      savedTimeRef.current = engine.getCurrentTime();
      engine.pause();
      setPlaying(false);
      setResumeHint(false);
      persistState();
      return;
    }

    if (engine.currentTrack?.id === currentId && engine.activeSession) {
      const result = await engine.resume();
      setPlaying(result.ok);
      setResumeHint(result.blocked);
      setEngineKind(engine.engineKind);
      persistState();
    } else {
      await playTrack(currentId, { crossfade: false, startTime: savedTimeRef.current });
    }
  }, [persistState, playTrack, setEngineKind, setPlaying, setResumeHint]);

  const stepTrack = useCallback(
    (delta: number) => {
      const currentId = appStore.get(bgmTrackIdAtom);
      const index = bgmTracks.findIndex((item) => item.id === currentId);
      const nextIndex = (index + delta + bgmTracks.length) % bgmTracks.length;
      void playTrack(bgmTracks[nextIndex].id, {
        crossfade: true,
        startTime: 0,
        reasonTag: delta > 0 ? 'NEXT TRACK' : 'PREV TRACK',
      });
    },
    [playTrack],
  );

  const syncRoute = useCallback(
    (nextPathname?: string, { autoToast = true }: { autoToast?: boolean } = {}) => {
      const resolvedPath = nextPathname || window.location.pathname || '/';
      const scene = document.documentElement.dataset.pageTheme;
      const targetTrack = matchBgmTrack(resolvedPath, scene);

      if (appStore.get(bgmPlayModeAtom) !== 'auto-scene') {
        return targetTrack;
      }

      if (targetTrack.id !== appStore.get(bgmTrackIdAtom)) {
        setTrackId(targetTrack.id);
        savedTimeRef.current = 0;
        setDisplayTime(0);
        setDisplayDuration(targetTrack.duration);
        syncSeekVisual(0, targetTrack.duration);
        swapCover(targetTrack.cover, true);

        if (appStore.get(bgmPlayingAtom)) {
          void playTrack(targetTrack.id, {
            crossfade: true,
            startTime: 0,
            reasonTag: autoToast ? 'SCENE SYNC' : '',
          });
        } else {
          persistState();
          if (autoToast) showToast('SCENE READY', `${targetTrack.sceneCode} · ${targetTrack.title}`);
        }
      }
      return targetTrack;
    },
    [persistState, playTrack, setTrackId, showToast, swapCover, syncSeekVisual],
  );

  const updateExpanded = useCallback(
    (next: boolean) => {
      setExpanded(next);
      persistState();
      if (next) {
        requestAnimationFrame(() => {
          resizeCanvas();
          playlistRef.current
            ?.querySelector<HTMLElement>('.p5-bgm-item.is-active')
            ?.scrollIntoView({ block: 'nearest' });
        });
      }
    },
    [persistState, resizeCanvas, setExpanded],
  );

  // 初始化持久化状态与音频引擎回调（仅运行一次，持久驻留跨页不断流）
  useEffect(() => {
    const engine = engineRef.current;
    engine.onStateChange = () => {
      setPlaying(engine.isPlaying);
      setLoading(engine.isLoading);
      setEngineKind(engine.engineKind);
    };
    engine.onTrackEnded = () => {
      const mode = appStore.get(bgmPlayModeAtom);
      if (mode === 'playlist') {
        stepTrack(1);
      } else {
        void playTrack(appStore.get(bgmTrackIdAtom), { crossfade: false, startTime: 0 });
      }
    };

    let saved: PersistedBgmState = {};
    try {
      const raw = readPreference(BGM_STORAGE_KEY);
      if (raw) saved = JSON.parse(raw) as PersistedBgmState;
    } catch {
      saved = {};
    }

    const initialVolume =
      typeof saved.volume === 'number' && saved.volume >= 0 && saved.volume <= 1
        ? saved.volume
        : BGM_DEFAULT_VOLUME;
    const initialMuted = typeof saved.muted === 'boolean' ? saved.muted : false;
    const initialMode: BgmPlayMode =
      saved.playMode === 'auto-scene' ||
      saved.playMode === 'loop-one' ||
      saved.playMode === 'playlist'
        ? saved.playMode
        : BGM_DEFAULT_MODE;
    const initialExpanded = typeof saved.expanded === 'boolean' ? saved.expanded : false;
    const initialSavedTime =
      typeof saved.currentTime === 'number' && saved.currentTime >= 0 ? saved.currentTime : 0;

    const routeTrack = matchBgmTrack(window.location.pathname, document.documentElement.dataset.pageTheme);
    let initialTrackId =
      saved.trackId && bgmTracks.some((item) => item.id === saved.trackId)
        ? saved.trackId
        : routeTrack.id;
    let resumeStart = initialSavedTime;

    if (initialMode === 'auto-scene') {
      if (initialTrackId !== routeTrack.id) {
        initialTrackId = routeTrack.id;
        resumeStart = 0;
      }
    }

    const initialTrack = getBgmTrackById(initialTrackId);
    engine.setVolume(initialVolume);
    engine.setMuted(initialMuted);

    setVolume(initialVolume);
    setMuted(initialMuted);
    setPlayMode(initialMode);
    setExpanded(initialExpanded);
    setTrackId(initialTrack.id);
    setDisplayCover(initialTrack.cover);
    setDisplayTime(resumeStart);
    setDisplayDuration(initialTrack.duration);
    savedTimeRef.current = resumeStart;
    lastRouteRef.current = `${window.location.pathname}|${document.documentElement.dataset.pageTheme ?? ''}`;
    hydratedRef.current = true;
    setMounted(true);

    requestAnimationFrame(() => {
      syncSeekVisual(resumeStart, initialTrack.duration);
      resizeCanvas();
    });

    if (saved.wasPlaying && !engine.isPlaying) {
      void playTrack(initialTrack.id, { crossfade: true, startTime: resumeStart });
    }

    const onPageHide = () => persistState();
    const onResize = () => resizeCanvas();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && appStore.get(bgmExpandedAtom)) {
        updateExpanded(false);
      }
    };

    window.addEventListener('resize', onResize);
    window.addEventListener('pagehide', onPageHide);
    window.addEventListener('beforeunload', onPageHide);
    document.addEventListener('keydown', onKeyDown);

    return () => {
      window.removeEventListener('resize', onResize);
      window.removeEventListener('pagehide', onPageHide);
      window.removeEventListener('beforeunload', onPageHide);
      document.removeEventListener('keydown', onKeyDown);
      window.clearTimeout(toastTimerRef.current);
      window.clearTimeout(coverTimerRef.current);
    };
  }, [
    persistState,
    playTrack,
    resizeCanvas,
    setEngineKind,
    setExpanded,
    setLoading,
    setMuted,
    setPlayMode,
    setPlaying,
    setTrackId,
    setVolume,
    stepTrack,
    syncSeekVisual,
    updateExpanded,
  ]);

  // 暴露全局调试与控制 API
  useEffect(() => {
    window.P5BgmPlayer = {
      syncRoute: (path, options) => {
        syncRoute(path, options);
      },
      playTrack,
      togglePlay,
      next: () => stepTrack(1),
      prev: () => stepTrack(-1),
      setVolume: (nextVol: number) => {
        const clamped = Math.max(0, Math.min(1, nextVol));
        setVolume(clamped);
        engineRef.current.setVolume(clamped);
        persistState();
      },
      toggleMute: () => {
        const nextMuted = !appStore.get(bgmMutedAtom);
        setMuted(nextMuted);
        engineRef.current.setMuted(nextMuted);
        persistState();
      },
      setMode: (mode: BgmPlayMode) => {
        setPlayMode(mode);
        persistState();
      },
      setExpanded: updateExpanded,
    };
    return () => {
      delete window.P5BgmPlayer;
    };
  }, [
    persistState,
    playTrack,
    setMuted,
    setPlayMode,
    setVolume,
    stepTrack,
    syncRoute,
    togglePlay,
    updateExpanded,
  ]);

  // 无刷新路由切换联动（由 SiteChrome 更新 Jotai pathnameAtom / pageSceneAtom 触发）
  useEffect(() => {
    if (!hydratedRef.current) return;
    const signature = `${pathname}|${pageScene ?? ''}`;
    if (signature === lastRouteRef.current) return;
    lastRouteRef.current = signature;
    syncRoute(pathname, { autoToast: true });
  }, [pathname, pageScene, syncRoute]);

  // 侦测切换到第三学期丸喜白蓝浅色模式彩蛋提示
  useEffect(() => {
    if (!hydratedRef.current) {
      prevThemeRef.current = theme;
      return;
    }
    if (prevThemeRef.current !== theme && theme === 'maruki-light') {
      showToast('3RD SEMESTER', '第三学期理想现实皮肤已激活 · 歌单推荐《Ideal and the Real》');
    }
    prevThemeRef.current = theme;
  }, [theme, showToast]);

  // 检测走马灯歌名是否溢出
  useEffect(() => {
    if (!mounted) return;
    const frame = requestAnimationFrame(() => {
      const box = marqueeRef.current;
      const inner = marqueeTrackRef.current;
      if (!box || !inner) return;
      const firstSpan = inner.querySelector('span');
      const contentWidth = firstSpan ? firstSpan.scrollWidth : inner.scrollWidth;
      setMarqueeOverflow(contentWidth > box.clientWidth + 4);
    });
    return () => cancelAnimationFrame(frame);
  }, [mounted, track.id, track.sceneCode, track.title]);

  // 实时频谱 Canvas & 迷你柱 & 进度条动画循环
  useEffect(() => {
    if (!mounted) return;
    let rafId = 0;

    const renderVisuals = () => {
      const engine = engineRef.current;
      const isNowPlaying = appStore.get(bgmPlayingAtom);
      const isNowExpanded = appStore.get(bgmExpandedAtom);
      const bytes = engine.getSpectrumBytes();
      const isLight = document.documentElement.dataset.theme === 'maruki-light';

      if (bytes && isNowPlaying && miniEqRef.current) {
        const bins = [2, 6, 12, 20];
        const bars = miniEqRef.current.querySelectorAll<HTMLElement>('i');
        bars.forEach((bar, index) => {
          const val = bytes[bins[index]] || 0;
          const pct = Math.max(18, Math.min(100, Math.round((val / 215) * 100)));
          bar.style.height = `${pct}%`;
        });
      }

      if (
        !seekingRef.current &&
        !engine.upgradingBlob &&
        isNowPlaying &&
        performance.now() >= seekLockUntilRef.current
      ) {
        const current = engine.getCurrentTime();
        const duration = engine.getDuration() || getBgmTrackById(appStore.get(bgmTrackIdAtom)).duration || 180;
        syncSeekVisual(current, duration);
      }

      if (isNowExpanded && vizCanvasRef.current) {
        const ctx = vizCanvasRef.current.getContext('2d');
        if (ctx) {
          const { width: w, height: h } = canvasSizeRef.current;
          ctx.clearRect(0, 0, w, h);

          ctx.strokeStyle = isLight ? 'rgba(21, 62, 144, 0.09)' : 'rgba(255, 255, 255, 0.06)';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(0, h * 0.5);
          ctx.lineTo(w, h * 0.5);
          ctx.stroke();

          const barCount = 28;
          const gap = 3;
          const barW = (w - 16 - gap * (barCount - 1)) / barCount;
          const primaryColor = isLight ? '#153E90' : '#E60012';
          const secondaryColor = isLight ? '#C59B27' : '#FFFFFF';
          const lineColor = isLight ? '#38BDF8' : '#FFFFFF';
          const points: Array<{ x: number; y: number }> = [];
          const nowT = performance.now() * 0.0025;
          const peakHold = peakHoldRef.current;

          for (let index = 0; index < barCount; index++) {
            let norm = 0.08 + Math.sin(nowT + index * 0.45) * 0.03;
            if (bytes && isNowPlaying) {
              const binIndex = Math.min(bytes.length - 1, Math.floor(index * 1.35) + 1);
              norm = Math.max(0.08, Math.min(1, bytes[binIndex] / 215));
            }
            peakHold[index] = Math.max(norm, peakHold[index] - 0.028);

            const x = 8 + index * (barW + gap);
            const barH = Math.max(3, norm * (h - 10));
            const y = h - barH - 3;

            ctx.fillStyle = index % 4 === 0 ? secondaryColor : primaryColor;
            ctx.beginPath();
            ctx.moveTo(x + 2.5, y);
            ctx.lineTo(x + barW + 2.5, y);
            ctx.lineTo(x + barW, h - 3);
            ctx.lineTo(x, h - 3);
            ctx.closePath();
            ctx.fill();

            points.push({
              x: x + barW * 0.5 + 1.5,
              y: h - Math.max(4, peakHold[index] * (h - 10)) - 5,
            });
          }

          ctx.strokeStyle = lineColor;
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          points.forEach((point, index) => {
            if (index === 0) ctx.moveTo(point.x, point.y);
            else ctx.lineTo(point.x, point.y);
          });
          ctx.stroke();
        }
      }

      rafId = requestAnimationFrame(renderVisuals);
    };

    rafId = requestAnimationFrame(renderVisuals);
    return () => cancelAnimationFrame(rafId);
  }, [mounted, syncSeekVisual]);

  const getActiveDuration = () => {
    const engine = engineRef.current;
    if (engine.activeSession) return engine.getDuration();
    return track.duration || 180;
  };

  const seekToClientX = (clientX: number) => {
    const rect = seekBarRef.current?.getBoundingClientRect();
    if (!rect || !rect.width) return savedTimeRef.current;
    const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    const dur = getActiveDuration();
    return syncSeekVisual(ratio * dur, dur);
  };

  const finishSeek = (target: number) => {
    seekingRef.current = false;
    setSeeking(false);
    savedTimeRef.current = target;
    seekLockUntilRef.current = performance.now() + 260;
    if (engineRef.current.activeSession) {
      engineRef.current.seek(target);
    }
    persistState();
  };

  const volumePct = Math.round(volume * 100);
  const isMutedDisplay = muted || volumePct === 0;
  const marqueeText = `${track.sceneCode} // ${track.title}`;
  const miniStatusText = loading
    ? 'LOADING OST...'
    : playing
      ? 'NOW PLAYING'
      : resumeHint
        ? '点击恢复播放'
        : 'BGM OFF · 点击播放';
  const sourcePillText =
    engineKind === 'audio-file'
      ? 'P5R OST'
      : engineKind === 'web-audio-synth'
        ? 'SYNTH FALLBACK'
        : track.src
          ? 'P5R OST'
          : 'SYNTH DEMO';

  return (
    <aside
      className={`p5-bgm-player${playing ? ' is-playing' : ''}${loading ? ' is-loading' : ''}${expanded ? ' is-expanded' : ''}`}
      id="p5-bgm-player"
      aria-label="P5R 氛围音乐播放器"
      hidden={!mounted}
    >
      <div
        className="p5-bgm-backdrop"
        aria-hidden="true"
        onClick={() => updateExpanded(false)}
      />

      <div
        className={`p5-bgm-toast${toast ? ' is-visible' : ''}`}
        role="status"
        aria-live="polite"
      >
        <span>
          <i className="p5-bgm-toast__tag">{toast?.tag ?? 'SCENE SYNC'}</i>
          <em style={{ fontStyle: 'normal' }}>{toast?.text ?? track.title}</em>
        </span>
      </div>

      <section
        className="p5-bgm-deck"
        id="p5-bgm-deck"
        aria-label="P5R 黑胶唱机控制台"
        aria-hidden={!expanded}
      >
        <div className="p5-bgm-deck__shell">
          <div className="p5-bgm-deck__topbar">
            <div className="p5-bgm-deck__brand">
              <svg className="p5-bgm-deck__brand-star" viewBox="0 0 24 24" aria-hidden="true">
                <path d="M12 1.2l2.9 7.1 7.6.6-5.8 4.9 1.8 7.4L12 17.3l-6.5 3.9 1.8-7.4-5.8-4.9 7.6-.6z" />
              </svg>
              <span>THIEVES DEN // TURNTABLE</span>
            </div>
            <div className="p5-bgm-deck__topbar-right">
              <span className="p5-bgm-source-pill">{sourcePillText}</span>
              <button
                type="button"
                className="p5-bgm-deck__close"
                aria-label="收起播放器面板"
                title="收起面板"
                onClick={() => updateExpanded(false)}
              >
                ✕
              </button>
            </div>
          </div>

          <div className="p5-bgm-stage">
            <div className="p5-bgm-vinyl-unit">
              <div className="p5-bgm-vinyl-record" aria-hidden="true">
                <div className="p5-bgm-vinyl-spin">
                  <div className="p5-bgm-vinyl-label">
                    <img src={displayCover} alt="" />
                  </div>
                  <div className="p5-bgm-vinyl-hole" />
                </div>
              </div>
              <div className={`p5-bgm-sleeve${coverSwapping ? ' is-swapping' : ''}`}>
                <img src={displayCover} alt="当前唱片封面" />
              </div>
              <svg className="p5-bgm-tonearm" viewBox="0 0 40 86" fill="none" aria-hidden="true">
                <circle
                  cx="28"
                  cy="14"
                  r="8"
                  fill="#181B24"
                  stroke="var(--bgm-arm-metal)"
                  strokeWidth="2.2"
                />
                <circle cx="28" cy="14" r="3" fill="var(--bgm-accent)" />
                <path
                  d="M26 21 L22 58 L11 72"
                  stroke="var(--bgm-arm-metal)"
                  strokeWidth="3"
                  strokeLinecap="square"
                  strokeLinejoin="miter"
                />
                <rect
                  x="5"
                  y="68"
                  width="10"
                  height="6"
                  transform="rotate(-38 10 71)"
                  fill="var(--bgm-accent)"
                  stroke="#FFFFFF"
                  strokeWidth="1"
                />
              </svg>
            </div>

            <div className="p5-bgm-track-meta">
              <div className="p5-bgm-scene-badge">
                <span>SCENE: {track.sceneCode}</span>
              </div>
              <h2 className="p5-bgm-track-title">{track.title}</h2>
              <div className="p5-bgm-track-artist">{track.artist}</div>
              <div className="p5-bgm-track-note">{track.note}</div>
            </div>
          </div>

          <div className="p5-bgm-viz-wrap">
            <span className="p5-bgm-viz-label">PHANTOM SPECTRUM // REAL-TIME FFT</span>
            <canvas className="p5-bgm-viz-canvas" ref={vizCanvasRef} />
          </div>

          <div className="p5-bgm-controls">
            <div className="p5-bgm-progress-row">
              <span className="p5-bgm-time" ref={curTimeRef}>
                {formatBgmTime(displayTime)}
              </span>
              <div
                ref={seekBarRef}
                className={`p5-bgm-seek${seeking ? ' is-seeking' : ''}`}
                role="slider"
                tabIndex={0}
                aria-label="播放进度"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={0}
                onPointerDown={(event) => {
                  if (event.button !== 0 && event.pointerType === 'mouse') return;
                  event.preventDefault();
                  seekingRef.current = true;
                  setSeeking(true);
                  try {
                    event.currentTarget.setPointerCapture(event.pointerId);
                  } catch {
                    /* Pointer capture optional. */
                  }
                  seekToClientX(event.clientX);
                }}
                onPointerMove={(event) => {
                  if (!seekingRef.current) return;
                  seekToClientX(event.clientX);
                }}
                onPointerUp={(event) => {
                  if (!seekingRef.current) return;
                  try {
                    event.currentTarget.releasePointerCapture(event.pointerId);
                  } catch {
                    /* Pointer capture optional. */
                  }
                  const target = seekToClientX(event.clientX);
                  finishSeek(target);
                }}
                onPointerCancel={() => {
                  if (!seekingRef.current) return;
                  seekingRef.current = false;
                  setSeeking(false);
                }}
                onKeyDown={(event) => {
                  if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') return;
                  event.preventDefault();
                  const cur = playing ? engineRef.current.getCurrentTime() : savedTimeRef.current;
                  const target = syncSeekVisual(
                    cur + (event.key === 'ArrowRight' ? 10 : -10),
                    getActiveDuration(),
                  );
                  finishSeek(target);
                }}
              >
                <div className="p5-bgm-seek__rail">
                  <div className="p5-bgm-seek__fill" ref={seekFillRef} />
                </div>
                <div className="p5-bgm-seek__thumb" ref={seekThumbRef} />
              </div>
              <span className="p5-bgm-time p5-bgm-time--right" ref={durTimeRef}>
                {formatBgmTime(displayDuration)}
              </span>
            </div>

            <div className="p5-bgm-transport-row">
              <div className="p5-bgm-transport">
                <motion.button
                  type="button"
                  className="p5-bgm-ctrl-btn"
                  aria-label="上一曲"
                  title="上一曲"
                  whileTap={reduceMotion ? undefined : { scale: 0.9 }}
                  onClick={() => stepTrack(-1)}
                >
                  <svg viewBox="0 0 24 24" aria-hidden="true">
                    <path d="M6 5h2.5v14H6V5zm4.5 7L20 5v14l-9.5-7z" />
                  </svg>
                </motion.button>
                <motion.button
                  type="button"
                  className="p5-bgm-ctrl-btn p5-bgm-ctrl-btn--play"
                  aria-label="播放 / 暂停"
                  title="播放 / 暂停"
                  whileTap={reduceMotion ? undefined : { scale: 0.92 }}
                  onClick={() => void togglePlay()}
                >
                  <PlayIcon playing={playing} />
                </motion.button>
                <motion.button
                  type="button"
                  className="p5-bgm-ctrl-btn"
                  aria-label="下一曲"
                  title="下一曲"
                  whileTap={reduceMotion ? undefined : { scale: 0.9 }}
                  onClick={() => stepTrack(1)}
                >
                  <svg viewBox="0 0 24 24" aria-hidden="true">
                    <path d="M15.5 5H18v14h-2.5V5zM4 5l9.5 7L4 19V5z" />
                  </svg>
                </motion.button>
              </div>

              <div className="p5-bgm-volume">
                <button
                  type="button"
                  className={`p5-bgm-mute-btn${isMutedDisplay ? ' is-muted' : ''}`}
                  aria-label="静音切换"
                  title="一键静音"
                  onClick={() => {
                    const nextMuted = !muted;
                    setMuted(nextMuted);
                    engineRef.current.setMuted(nextMuted);
                    persistState();
                  }}
                >
                  <VolumeIcon muted={isMutedDisplay} />
                </button>
                <input
                  type="range"
                  className="p5-bgm-vol-range"
                  min={0}
                  max={100}
                  value={volumePct}
                  aria-label="音量调节"
                  onChange={(event) => {
                    const nextVol = Number(event.target.value) / 100;
                    setVolume(nextVol);
                    const nextMuted = nextVol > 0 ? false : muted;
                    if (nextMuted !== muted) setMuted(nextMuted);
                    engineRef.current.setVolume(nextVol);
                    engineRef.current.setMuted(nextMuted);
                    persistState();
                  }}
                />
                <span className="p5-bgm-vol-num">{muted ? 'MUTE' : `${volumePct}%`}</span>
              </div>
            </div>
          </div>

          <div className="p5-bgm-modes" role="radiogroup" aria-label="播放联动模式">
            {MODE_ITEMS.map((item) => {
              const active = playMode === item.value;
              return (
                <button
                  key={item.value}
                  type="button"
                  className={`p5-bgm-mode-btn${active ? ' is-active' : ''}`}
                  role="radio"
                  aria-checked={active}
                  onClick={() => {
                    setPlayMode(item.value);
                    persistState();
                    showToast('MODE', item.toast);
                  }}
                >
                  <span>{item.label}</span>
                  <small>{item.sub}</small>
                </button>
              );
            })}
          </div>

          <div className="p5-bgm-playlist-header">
            <span>SCENE TRACKLIST // P5R OST</span>
            <span>{String(bgmTracks.length).padStart(2, '0')} TRACKS</span>
          </div>
          <ul
            className="p5-bgm-playlist"
            ref={playlistRef}
            role="listbox"
            aria-label="P5R 场景歌单"
          >
            {bgmTracks.map((item, index) => {
              const active = item.id === track.id;
              return (
                <li
                  key={item.id}
                  className={`p5-bgm-item${active ? ' is-active' : ''}`}
                  role="option"
                  aria-selected={active}
                  data-track-id={item.id}
                  data-maruki-featured={item.marukiFeatured ? 'true' : undefined}
                  onClick={() => void playTrack(item.id, { crossfade: true, startTime: 0 })}
                >
                  <span className="p5-bgm-item__idx">{String(index + 1).padStart(2, '0')}</span>
                  <span className="p5-bgm-item__main">
                    <span className="p5-bgm-item__name">{item.title}</span>
                    <span className="p5-bgm-item__sub">
                      <span>{item.sceneCode}</span>
                      <span>·</span>
                      <span>{item.note}</span>
                    </span>
                  </span>
                  <span className="p5-bgm-item__right">
                    {item.marukiFeatured && (
                      <span className="p5-bgm-maruki-pill">第三学期推荐</span>
                    )}
                    <span>{formatBgmTime(item.duration)}</span>
                  </span>
                </li>
              );
            })}
          </ul>
        </div>
      </section>

      <div className="p5-bgm-mini">
        <span className="p5-bgm-mini__accent-bar" aria-hidden="true" />
        <span className="p5-bgm-mini__mobile-dot" aria-hidden="true" />

        <motion.button
          type="button"
          className="p5-bgm-mini__disc-btn"
          aria-label="播放或暂停音乐"
          title="点击播放 / 暂停（移动端展开面板）"
          whileTap={reduceMotion ? undefined : { scale: 0.92 }}
          onClick={() => {
            if (window.matchMedia('(max-width: 767px)').matches && !expanded) {
              updateExpanded(true);
              return;
            }
            void togglePlay();
          }}
        >
          <span className="p5-bgm-mini__disc">
            <img className="p5-bgm-mini__disc-cover" src={displayCover} alt="" />
            <span className="p5-bgm-mini__disc-hole" />
          </span>
          <span className="p5-bgm-mini__disc-overlay" aria-hidden="true">
            <PlayIcon playing={playing} />
          </span>
        </motion.button>

        <div className="p5-bgm-mini__eq" ref={miniEqRef} aria-hidden="true">
          <i />
          <i />
          <i />
          <i />
        </div>

        <button
          type="button"
          className="p5-bgm-mini__info"
          aria-label="展开音乐控制台"
          onClick={() => updateExpanded(!expanded)}
        >
          <div className="p5-bgm-mini__meta">
            <span className="p5-bgm-mini__scene-tag">
              <span>{track.sceneCode}</span>
            </span>
            <span className="p5-bgm-mini__status-hint">{miniStatusText}</span>
          </div>
          <div className={`p5-bgm-marquee${marqueeOverflow ? ' is-scrolling' : ''}`} ref={marqueeRef}>
            <div className="p5-bgm-marquee__track" ref={marqueeTrackRef}>
              <span>{marqueeText}</span>
              {marqueeOverflow && <span aria-hidden="true">{marqueeText}</span>}
            </div>
          </div>
        </button>

        <button
          type="button"
          className="p5-bgm-mini__expand"
          aria-expanded={expanded}
          aria-controls="p5-bgm-deck"
          aria-label="展开或收起歌单面板"
          title="展开歌单面板"
          onClick={() => updateExpanded(!expanded)}
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M12 6l9 11H3l9-11z" />
          </svg>
        </button>
      </div>
    </aside>
  );
}
