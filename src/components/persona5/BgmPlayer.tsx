import { motion, useReducedMotion } from 'motion/react';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  BGM_DEFAULT_MODE,
  BGM_DEFAULT_TRACK_ID,
  BGM_DEFAULT_VOLUME,
  BGM_STORAGE_KEY,
  bgmTracks,
  formatBgmTime,
  getBgmTrackById,
  parseBgmLrc,
  type BgmLyricLine,
  type BgmPlayMode,
} from '../../data/bgm';
import { getBgmEngine } from './bgmEngine';
import {
  appStore,
  bgmBilingualAtom,
  bgmExpandedAtom,
  bgmLoadingAtom,
  bgmMutedAtom,
  bgmPlayModeAtom,
  bgmPlayingAtom,
  bgmResumeHintAtom,
  bgmToastAtom,
  bgmTrackIdAtom,
  bgmVolumeAtom,
  readPreference,
  savePreference,
  useAppAtom,
} from './state';

type PersistedBgmState = {
  volume?: number;
  muted?: boolean;
  playMode?: BgmPlayMode;
  expanded?: boolean;
  bilingual?: boolean;
  trackId?: string;
  currentTime?: number;
  wasPlaying?: boolean;
};

type DeckTab = 'lyrics' | 'tracks';

const MODE_SEQUENCE: BgmPlayMode[] = ['playlist', 'loop-one', 'shuffle'];

const MODE_LABELS: Record<BgmPlayMode, string> = {
  playlist: '列表顺序',
  'loop-one': '单曲循环',
  shuffle: '随机播放',
};

const lyricCache = new Map<string, BgmLyricLine[]>();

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

function ModeIcon({ mode }: { mode: BgmPlayMode }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      {mode === 'shuffle' ? (
        <path d="M10.59 9.17L5.41 4 4 5.41l5.17 5.17 1.42-1.41zM14.5 4l2.04 2.04L4 18.59 5.41 20 17.96 7.46 20 9.5V4h-5.5zm.33 9.41l-1.41 1.41 3.13 3.13L14.5 20H20v-5.5l-2.04 2.04-3.13-3.13z" />
      ) : (
        <path d="M7 7h10v3l4-4-4-4v3H5v6h2V7zm10 10H7v-3l-4 4 4 4v-3h12v-6h-2v4z" />
      )}
    </svg>
  );
}

declare global {
  interface Window {
    P5BgmPlayer?: {
      playTrack: (
        trackId: string,
        options?: { crossfade?: boolean; startTime?: number; reasonTag?: string },
      ) => Promise<boolean>;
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
  const [bilingual, setBilingual] = useAppAtom(bgmBilingualAtom);
  const [toast, setToast] = useAppAtom(bgmToastAtom);
  const reduceMotion = useReducedMotion();

  const [mounted, setMounted] = useState(false);
  const [activeTab, setActiveTab] = useState<DeckTab>('lyrics');
  const [displayCover, setDisplayCover] = useState(bgmTracks[0].cover);
  const [coverSwapping, setCoverSwapping] = useState(false);
  const [seeking, setSeeking] = useState(false);
  const [draggingVol, setDraggingVol] = useState(false);
  const [displayTime, setDisplayTime] = useState(0);
  const [displayDuration, setDisplayDuration] = useState(bgmTracks[0].duration);
  const [lyrics, setLyrics] = useState<BgmLyricLine[]>([]);
  const [lyricsLoading, setLyricsLoading] = useState(false);
  const [activeLyricIdx, setActiveLyricIdx] = useState(0);
  const [showSyncBtn, setShowSyncBtn] = useState(false);

  const engineRef = useRef(getBgmEngine());
  const savedTimeRef = useRef(0);
  const seekingRef = useRef(false);
  const seekLockUntilRef = useRef(0);
  const draggingVolRef = useRef(false);
  const toastTimerRef = useRef<number | undefined>(undefined);
  const coverTimerRef = useRef<number | undefined>(undefined);
  const userScrollTimerRef = useRef<number | undefined>(undefined);
  const userScrollingUntilRef = useRef(0);
  const lyricsRef = useRef<BgmLyricLine[]>([]);
  const activeLyricIdxRef = useRef(0);
  const lyricFetchSeqRef = useRef(0);

  const seekBarRef = useRef<HTMLDivElement>(null);
  const seekFillRef = useRef<HTMLDivElement>(null);
  const seekThumbRef = useRef<HTMLDivElement>(null);
  const curTimeRef = useRef<HTMLSpanElement>(null);
  const durTimeRef = useRef<HTMLSpanElement>(null);
  const volTrackRef = useRef<HTMLDivElement>(null);
  const lyricsListRef = useRef<HTMLDivElement>(null);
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
      bilingual: appStore.get(bgmBilingualAtom),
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
      }, 2200);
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
    }, 110);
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

  const scrollActiveLyricIntoView = useCallback(
    (index: number, smooth = true) => {
      const container = lyricsListRef.current;
      if (!container || index < 0) return;
      const node = container.children[index] as HTMLElement | undefined;
      if (!node) return;
      const targetTop = node.offsetTop - container.clientHeight * 0.42 + node.clientHeight * 0.5;
      container.scrollTo({
        top: Math.max(0, targetTop),
        behavior: smooth && !reduceMotion ? 'smooth' : 'auto',
      });
    },
    [reduceMotion],
  );

  const syncActiveLyricByTime = useCallback(
    (currentSec: number, forceScroll = false) => {
      const list = lyricsRef.current;
      if (!list.length) return;
      let found = 0;
      for (let i = 0; i < list.length; i++) {
        if (currentSec + 0.12 >= list[i].t) found = i;
        else break;
      }
      if (found !== activeLyricIdxRef.current) {
        activeLyricIdxRef.current = found;
        setActiveLyricIdx(found);
        if (forceScroll || performance.now() > userScrollingUntilRef.current) {
          scrollActiveLyricIntoView(found, true);
        }
      } else if (forceScroll) {
        scrollActiveLyricIntoView(found, true);
      }
    },
    [scrollActiveLyricIntoView],
  );

  // 按需加载并缓存当前曲目的 LRC 双语歌词
  useEffect(() => {
    const seq = ++lyricFetchSeqRef.current;
    userScrollingUntilRef.current = 0;
    setShowSyncBtn(false);

    const applyParsed = (parsed: BgmLyricLine[]) => {
      lyricsRef.current = parsed;
      setLyrics(parsed);
      setLyricsLoading(false);
      const engine = engineRef.current;
      const curTime =
        engine.currentTrack?.id === track.id && engine.activeSession
          ? engine.getCurrentTime()
          : savedTimeRef.current;
      let found = 0;
      for (let i = 0; i < parsed.length; i++) {
        if (curTime + 0.12 >= parsed[i].t) found = i;
        else break;
      }
      activeLyricIdxRef.current = found;
      setActiveLyricIdx(found);
      requestAnimationFrame(() => {
        if (lyricsListRef.current) {
          if (found === 0) lyricsListRef.current.scrollTop = 0;
          else scrollActiveLyricIntoView(found, false);
        }
      });
    };

    const cached = lyricCache.get(track.id);
    if (cached) {
      applyParsed(cached);
      return;
    }

    setLyricsLoading(true);
    setLyrics([]);
    lyricsRef.current = [];
    activeLyricIdxRef.current = 0;
    setActiveLyricIdx(0);

    fetch(track.lrcSrc)
      .then((res) => (res.ok ? res.text() : ''))
      .then((text) => {
        if (seq !== lyricFetchSeqRef.current) return;
        const parsed = parseBgmLrc(text);
        lyricCache.set(track.id, parsed);
        applyParsed(parsed);
      })
      .catch(() => {
        if (seq !== lyricFetchSeqRef.current) return;
        applyParsed([]);
      });
  }, [track.id, track.lrcSrc, scrollActiveLyricIntoView]);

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
      const prevTrack = getBgmTrackById(appStore.get(bgmTrackIdAtom));
      const coverChanged = target.cover !== prevTrack.cover;

      setTrackId(target.id);
      savedTimeRef.current = startTime;
      setResumeHint(false);
      setDisplayTime(startTime);
      setDisplayDuration(target.duration);
      syncSeekVisual(startTime, target.duration);
      swapCover(target.cover, coverChanged);

      const engine = engineRef.current;
      const result = await engine.playTrack(target, { startTime, crossfade });
      setPlaying(result.ok);
      setLoading(engine.isLoading);
      if (result.blocked) {
        setResumeHint(true);
      }
      persistState();
      if (result.ok && reasonTag) {
        showToast(reasonTag, target.title);
      }
      return result.ok;
    },
    [
      persistState,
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
      persistState();
    } else {
      await playTrack(currentId, { crossfade: false, startTime: savedTimeRef.current });
    }
  }, [persistState, playTrack, setPlaying, setResumeHint]);

  const stepTrack = useCallback(
    (delta: number) => {
      const currentId = appStore.get(bgmTrackIdAtom);
      const mode = appStore.get(bgmPlayModeAtom);
      const currentIndex = bgmTracks.findIndex((item) => item.id === currentId);

      let nextIndex = (currentIndex + delta + bgmTracks.length) % bgmTracks.length;
      if (mode === 'shuffle' && bgmTracks.length > 1) {
        nextIndex = currentIndex;
        while (nextIndex === currentIndex) {
          nextIndex = Math.floor(Math.random() * bgmTracks.length);
        }
      }

      void playTrack(bgmTracks[nextIndex].id, {
        crossfade: true,
        startTime: 0,
        reasonTag: delta > 0 ? 'NEXT' : 'PREV',
      });
    },
    [playTrack],
  );

  const updateExpanded = useCallback(
    (next: boolean) => {
      setExpanded(next);
      persistState();
      if (next) {
        requestAnimationFrame(() => {
          if (activeTab === 'lyrics') {
            scrollActiveLyricIntoView(activeLyricIdxRef.current, false);
          } else {
            playlistRef.current
              ?.querySelector<HTMLElement>('.p5-bgm-item.is-active')
              ?.scrollIntoView({ block: 'nearest' });
          }
        });
      }
    },
    [activeTab, persistState, scrollActiveLyricIntoView, setExpanded],
  );

  const switchTab = useCallback(
    (tab: DeckTab) => {
      setActiveTab(tab);
      requestAnimationFrame(() => {
        if (tab === 'lyrics') {
          scrollActiveLyricIntoView(activeLyricIdxRef.current, false);
        } else {
          playlistRef.current
            ?.querySelector<HTMLElement>('.p5-bgm-item.is-active')
            ?.scrollIntoView({ block: 'nearest' });
        }
      });
    },
    [scrollActiveLyricIntoView],
  );

  // 初始化持久化状态与音频引擎回调（持久驻留跨页不断流）
  useEffect(() => {
    const engine = engineRef.current;
    engine.onStateChange = () => {
      setPlaying(engine.isPlaying);
      setLoading(engine.isLoading);
    };
    engine.onTrackEnded = () => {
      const mode = appStore.get(bgmPlayModeAtom);
      if (mode === 'loop-one') {
        void playTrack(appStore.get(bgmTrackIdAtom), { crossfade: false, startTime: 0 });
      } else {
        stepTrack(1);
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
      saved.playMode === 'playlist' ||
      saved.playMode === 'loop-one' ||
      saved.playMode === 'shuffle'
        ? saved.playMode
        : BGM_DEFAULT_MODE;
    const initialExpanded = typeof saved.expanded === 'boolean' ? saved.expanded : false;
    const initialBilingual = typeof saved.bilingual === 'boolean' ? saved.bilingual : true;
    const initialSavedTime =
      typeof saved.currentTime === 'number' && saved.currentTime >= 0 ? saved.currentTime : 0;

    const initialTrackId =
      saved.trackId && bgmTracks.some((item) => item.id === saved.trackId)
        ? saved.trackId
        : BGM_DEFAULT_TRACK_ID;

    const initialTrack = getBgmTrackById(initialTrackId);
    engine.setVolume(initialVolume);
    engine.setMuted(initialMuted);

    setVolume(initialVolume);
    setMuted(initialMuted);
    setPlayMode(initialMode);
    setExpanded(initialExpanded);
    setBilingual(initialBilingual);
    setTrackId(initialTrack.id);
    setDisplayCover(initialTrack.cover);
    setDisplayTime(initialSavedTime);
    setDisplayDuration(initialTrack.duration);
    savedTimeRef.current = initialSavedTime;
    setMounted(true);

    requestAnimationFrame(() => {
      syncSeekVisual(initialSavedTime, initialTrack.duration);
    });

    if (saved.wasPlaying && !engine.isPlaying) {
      void playTrack(initialTrack.id, { crossfade: true, startTime: initialSavedTime });
    } else if (engine.isPlaying && engine.currentTrack) {
      setPlaying(true);
      setTrackId(engine.currentTrack.id);
      setDisplayCover(engine.currentTrack.cover);
    }

    const onPageHide = () => persistState();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && appStore.get(bgmExpandedAtom)) {
        updateExpanded(false);
      }
    };

    window.addEventListener('pagehide', onPageHide);
    window.addEventListener('beforeunload', onPageHide);
    document.addEventListener('keydown', onKeyDown);

    return () => {
      window.removeEventListener('pagehide', onPageHide);
      window.removeEventListener('beforeunload', onPageHide);
      document.removeEventListener('keydown', onKeyDown);
      window.clearTimeout(toastTimerRef.current);
      window.clearTimeout(coverTimerRef.current);
      window.clearTimeout(userScrollTimerRef.current);
    };
  }, [
    persistState,
    playTrack,
    setBilingual,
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

  // 全局控制 API
  useEffect(() => {
    window.P5BgmPlayer = {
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
    togglePlay,
    updateExpanded,
  ]);

  // 进度条与同步歌词轻量动画循环（仅在播放中运行，暂停零 CPU 消耗）
  useEffect(() => {
    if (!mounted || !playing) return;
    let rafId = 0;

    const tick = () => {
      const engine = engineRef.current;
      if (
        !seekingRef.current &&
        !engine.upgradingBlob &&
        performance.now() >= seekLockUntilRef.current
      ) {
        const current = engine.getCurrentTime();
        const duration =
          engine.getDuration() || getBgmTrackById(appStore.get(bgmTrackIdAtom)).duration || 180;
        syncSeekVisual(current, duration);
        syncActiveLyricByTime(current, false);
      }
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [mounted, playing, syncSeekVisual, syncActiveLyricByTime]);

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
    syncActiveLyricByTime(target, true);
    persistState();
  };

  const handleLyricClick = (lineTime: number) => {
    userScrollingUntilRef.current = 0;
    setShowSyncBtn(false);
    savedTimeRef.current = lineTime;
    seekLockUntilRef.current = performance.now() + 260;
    syncSeekVisual(lineTime, getActiveDuration());
    syncActiveLyricByTime(lineTime, true);

    const engine = engineRef.current;
    if (engine.currentTrack?.id === track.id && engine.activeSession) {
      engine.seek(lineTime);
      if (!appStore.get(bgmPlayingAtom)) {
        void togglePlay();
      }
      persistState();
    } else {
      void playTrack(track.id, { crossfade: false, startTime: lineTime });
    }
  };

  const markUserScrollingLyrics = () => {
    if (!appStore.get(bgmPlayingAtom)) return;
    userScrollingUntilRef.current = performance.now() + 3500;
    setShowSyncBtn(true);
    window.clearTimeout(userScrollTimerRef.current);
    userScrollTimerRef.current = window.setTimeout(() => {
      setShowSyncBtn(false);
    }, 3600);
  };

  const applyVolume = (nextVol: number) => {
    const clamped = Math.max(0, Math.min(1, Math.round(nextVol * 100) / 100));
    const nextMuted = clamped === 0;
    setVolume(clamped);
    setMuted(nextMuted);
    engineRef.current.setVolume(clamped);
    engineRef.current.setMuted(nextMuted);
    persistState();
  };

  const setVolumeByClientY = (clientY: number) => {
    const rect = volTrackRef.current?.getBoundingClientRect();
    if (!rect || !rect.height) return;
    const ratio = Math.max(0, Math.min(1, (rect.bottom - clientY) / rect.height));
    applyVolume(ratio);
  };

  const cycleMode = () => {
    const idx = MODE_SEQUENCE.indexOf(playMode);
    const nextMode = MODE_SEQUENCE[(idx + 1) % MODE_SEQUENCE.length];
    setPlayMode(nextMode);
    persistState();
    showToast('MODE', `已切换：${MODE_LABELS[nextMode]}`);
  };

  const volumePct = Math.round(volume * 100);
  const isMutedDisplay = muted || volumePct === 0;
  const volDisplayPct = isMutedDisplay ? 0 : volumePct;

  const activeLyric = lyrics[activeLyricIdx];
  const miniSubText = loading
    ? 'LOADING...'
    : playing
      ? activeLyric && !activeLyric.interlude
        ? bilingual && activeLyric.zh
          ? `${activeLyric.en} · ${activeLyric.zh}`
          : activeLyric.en
        : `♪ ${track.artist} · ${track.albumShort}`
      : resumeHint
        ? '点击恢复播放'
        : `${track.artist} · 点击播放`;

  return (
    <aside
      className={`p5-bgm-player${playing ? ' is-playing' : ''}${loading ? ' is-loading' : ''}${expanded ? ' is-expanded' : ''}`}
      id="p5-bgm-player"
      aria-label="P5R 音乐播放器"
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
          <i className="p5-bgm-toast__tag">{toast?.tag ?? 'MODE'}</i>
          <em style={{ fontStyle: 'normal' }}>{toast?.text ?? track.title}</em>
        </span>
      </div>

      <section
        className="p5-bgm-deck"
        id="p5-bgm-deck"
        aria-label="P5R 黑胶唱机与歌词台"
        aria-hidden={!expanded}
      >
        <div className="p5-bgm-deck__shell">
          {/* 顶栏 */}
          <div className="p5-bgm-deck__topbar">
            <div className="p5-bgm-deck__brand">
              <svg className="p5-bgm-deck__brand-star" viewBox="0 0 24 24" aria-hidden="true">
                <path d="M12 1.2l2.9 7.1 7.6.6-5.8 4.9 1.8 7.4L12 17.3l-6.5 3.9 1.8-7.4-5.8-4.9 7.6-.6z" />
              </svg>
              <span>THIEVES DEN // JUKEBOX</span>
            </div>
            <div className="p5-bgm-deck__topbar-right">
              <span className="p5-bgm-source-pill">{track.albumShort}</span>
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

          {/* 紧凑黑胶封面与曲目信息 */}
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
                <img src={displayCover} alt={`${track.album} 专辑封面`} />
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
              <div className="p5-bgm-meta-top">
                <span className="p5-bgm-album-badge">
                  <span>{track.album.toUpperCase()}</span>
                </span>
                <span className="p5-bgm-track-index">
                  {track.num} / {String(bgmTracks.length).padStart(2, '0')}
                </span>
              </div>
              <h2 className="p5-bgm-track-title">{track.title}</h2>
              <div className="p5-bgm-track-artist">{track.artist}</div>
            </div>
          </div>

          {/* 视图切换条（歌词 / 歌单） */}
          <div className="p5-bgm-stage-nav">
            <div className="p5-bgm-tabs" role="tablist" aria-label="内容视图">
              <button
                type="button"
                className={`p5-bgm-tab${activeTab === 'lyrics' ? ' is-active' : ''}`}
                role="tab"
                aria-selected={activeTab === 'lyrics'}
                onClick={() => switchTab('lyrics')}
              >
                <span>
                  歌词 <small>LYRICS</small>
                </span>
              </button>
              <button
                type="button"
                className={`p5-bgm-tab${activeTab === 'tracks' ? ' is-active' : ''}`}
                role="tab"
                aria-selected={activeTab === 'tracks'}
                onClick={() => switchTab('tracks')}
              >
                <span>
                  歌单 <small>{bgmTracks.length}</small>
                </span>
              </button>
            </div>
            <div className="p5-bgm-stage-tools">
              {activeTab === 'lyrics' ? (
                <button
                  type="button"
                  className={`p5-bgm-lang-btn${bilingual ? ' is-on' : ''}`}
                  title="切换双语 / 仅英文原词"
                  onClick={() => {
                    const next = !bilingual;
                    setBilingual(next);
                    persistState();
                    showToast('LYRICS', next ? '已开启中英双语歌词' : '已切换为仅英文原词');
                    requestAnimationFrame(() =>
                      scrollActiveLyricIntoView(activeLyricIdxRef.current, true),
                    );
                  }}
                >
                  <span>{bilingual ? '中/EN' : 'EN'}</span>
                </button>
              ) : (
                <span className="p5-bgm-total-meta">{bgmTracks.length} TRACKS</span>
              )}
            </div>
          </div>

          {/* 主舞台：大空间双语同步歌词 / 曲目歌单 */}
          <div className="p5-bgm-body">
            <div
              className={`p5-bgm-pane${activeTab === 'lyrics' ? ' is-active' : ''}`}
              role="tabpanel"
              aria-hidden={activeTab !== 'lyrics'}
            >
              <div
                className={`p5-bgm-lyrics-scroll${bilingual ? '' : ' is-en-only'}`}
                ref={lyricsListRef}
                onWheel={markUserScrollingLyrics}
                onTouchStart={markUserScrollingLyrics}
              >
                {lyricsLoading ? (
                  <div className="p5-bgm-lyrics-empty">LOADING LYRICS...</div>
                ) : lyrics.length === 0 ? (
                  <div className="p5-bgm-lyrics-empty">暂无歌词</div>
                ) : (
                  lyrics.map((line, idx) => {
                    const isActive = idx === activeLyricIdx;
                    const isNear = Math.abs(idx - activeLyricIdx) === 1;
                    return (
                      <div
                        key={`${track.id}-${idx}-${line.t}`}
                        className={`p5-bgm-lyric-line${isActive ? ' is-active' : ''}${isNear ? ' is-near' : ''}`}
                        onClick={() => handleLyricClick(line.t)}
                      >
                        {line.interlude ? (
                          <div className="p5-bgm-lyric-interlude">
                            <span className="p5-bgm-lyric-dots" aria-hidden="true">
                              <i />
                              <i />
                              <i />
                            </span>
                            <span>{idx === 0 ? 'INTRO' : 'INTERLUDE'}</span>
                          </div>
                        ) : (
                          <>
                            <div className="p5-bgm-lyric-en">{line.en}</div>
                            {line.zh && <div className="p5-bgm-lyric-zh">{line.zh}</div>}
                          </>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
              <button
                type="button"
                className={`p5-bgm-sync-btn${showSyncBtn ? ' is-visible' : ''}`}
                onClick={() => {
                  userScrollingUntilRef.current = 0;
                  setShowSyncBtn(false);
                  scrollActiveLyricIntoView(activeLyricIdxRef.current, true);
                }}
              >
                <span>回到当前句</span>
              </button>
            </div>

            <div
              className={`p5-bgm-pane${activeTab === 'tracks' ? ' is-active' : ''}`}
              role="tabpanel"
              aria-hidden={activeTab !== 'tracks'}
            >
              <ul
                className="p5-bgm-playlist"
                ref={playlistRef}
                role="listbox"
                aria-label="P5 曲目列表"
              >
                {bgmTracks.map((item) => {
                  const active = item.id === track.id;
                  return (
                    <li
                      key={item.id}
                      className={`p5-bgm-item${active ? ' is-active' : ''}`}
                      role="option"
                      aria-selected={active}
                      onClick={() => {
                        if (active) {
                          if (!playing) void togglePlay();
                          switchTab('lyrics');
                        } else {
                          void playTrack(item.id, { crossfade: true, startTime: 0 });
                        }
                      }}
                    >
                      <span className="p5-bgm-item__idx">{item.num}</span>
                      <span className="p5-bgm-item__thumb">
                        <img src={item.cover} alt="" loading="lazy" />
                      </span>
                      <span className="p5-bgm-item__main">
                        <span className="p5-bgm-item__name">{item.title}</span>
                        <span className="p5-bgm-item__sub">
                          {item.artist} · {item.album}
                        </span>
                      </span>
                      <span className="p5-bgm-item__dur">{formatBgmTime(item.duration)}</span>
                    </li>
                  );
                })}
              </ul>
            </div>
          </div>

          {/* 精简底部控制区 */}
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
                    cur + (event.key === 'ArrowRight' ? 5 : -5),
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
              {/* 左：播放模式循环切换单图标按钮 */}
              <div className="p5-bgm-ctrl-left">
                <button
                  type="button"
                  className={`p5-bgm-icon-btn${playMode !== 'playlist' ? ' is-active' : ''}`}
                  aria-label={`播放模式：${MODE_LABELS[playMode]}`}
                  title={`播放模式：${MODE_LABELS[playMode]}`}
                  onClick={cycleMode}
                >
                  <ModeIcon mode={playMode} />
                  {playMode === 'loop-one' && <span className="p5-bgm-mode-badge">1</span>}
                </button>
              </div>

              {/* 中：上一曲 / 播放暂停 / 下一曲 */}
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

              {/* 右：自定义竖向弹出式音量控件 */}
              <div className="p5-bgm-ctrl-right">
                <div className={`p5-bgm-vol-wrap${draggingVol ? ' is-dragging' : ''}`}>
                  <div className="p5-bgm-vol-popover">
                    <span className="p5-bgm-vol-val">
                      {isMutedDisplay ? 'MUTE' : `${volumePct}%`}
                    </span>
                    <div
                      ref={volTrackRef}
                      className="p5-bgm-vol-track"
                      role="slider"
                      tabIndex={0}
                      aria-label="音量调节"
                      aria-orientation="vertical"
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-valuenow={volDisplayPct}
                      onPointerDown={(event) => {
                        if (event.button !== 0 && event.pointerType === 'mouse') return;
                        event.preventDefault();
                        draggingVolRef.current = true;
                        setDraggingVol(true);
                        try {
                          event.currentTarget.setPointerCapture(event.pointerId);
                        } catch {
                          /* Pointer capture optional. */
                        }
                        setVolumeByClientY(event.clientY);
                      }}
                      onPointerMove={(event) => {
                        if (!draggingVolRef.current) return;
                        setVolumeByClientY(event.clientY);
                      }}
                      onPointerUp={(event) => {
                        if (!draggingVolRef.current) return;
                        draggingVolRef.current = false;
                        setDraggingVol(false);
                        try {
                          event.currentTarget.releasePointerCapture(event.pointerId);
                        } catch {
                          /* Pointer capture optional. */
                        }
                      }}
                      onPointerCancel={() => {
                        if (!draggingVolRef.current) return;
                        draggingVolRef.current = false;
                        setDraggingVol(false);
                      }}
                      onKeyDown={(event) => {
                        if (event.key === 'ArrowUp' || event.key === 'ArrowRight') {
                          event.preventDefault();
                          applyVolume(volume + 0.05);
                        } else if (event.key === 'ArrowDown' || event.key === 'ArrowLeft') {
                          event.preventDefault();
                          applyVolume(volume - 0.05);
                        }
                      }}
                    >
                      <div className="p5-bgm-vol-rail">
                        <div
                          className="p5-bgm-vol-fill"
                          style={{ height: `${volDisplayPct}%` }}
                        />
                      </div>
                      <div
                        className="p5-bgm-vol-thumb"
                        style={{ bottom: `${volDisplayPct}%` }}
                      />
                    </div>
                  </div>
                  <button
                    type="button"
                    className={`p5-bgm-icon-btn${isMutedDisplay ? ' is-active' : ''}`}
                    aria-label="静音切换"
                    title="点击静音 · 悬停调节音量"
                    onClick={() => {
                      const nextMuted = !muted;
                      setMuted(nextMuted);
                      engineRef.current.setMuted(nextMuted);
                      persistState();
                    }}
                  >
                    <VolumeIcon muted={isMutedDisplay} />
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 收起态迷你黑胶条（无频谱，实时显示当前单行歌词） */}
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

        <button
          type="button"
          className="p5-bgm-mini__info"
          aria-label="展开音乐播放器"
          onClick={() => updateExpanded(!expanded)}
        >
          <div className="p5-bgm-mini__title">{track.title}</div>
          <div className="p5-bgm-mini__sub">{miniSubText}</div>
        </button>

        <button
          type="button"
          className="p5-bgm-mini__expand"
          aria-expanded={expanded}
          aria-controls="p5-bgm-deck"
          aria-label="展开或收起音乐面板"
          title="展开 / 收起面板"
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
