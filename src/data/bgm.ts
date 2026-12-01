export type BgmPlayMode = 'auto-scene' | 'loop-one' | 'playlist';

export type BgmEngineKind = 'idle' | 'audio-file' | 'web-audio-synth';

export type BgmTrack = {
  id: string;
  title: string;
  artist: string;
  sceneCode: string;
  note: string;
  cover: string;
  src: string;
  duration: number;
  marukiFeatured?: boolean;
};

export const BGM_STORAGE_KEY = 'p5r-bgm-state-v1';
export const BGM_CROSSFADE_MS = 400;
export const BGM_DEFAULT_VOLUME = 0.68;
export const BGM_DEFAULT_MODE: BgmPlayMode = 'auto-scene';
export const BGM_DEFAULT_TRACK_ID = 'no-more-what-ifs-instrumental';

export const bgmTracks: BgmTrack[] = [
  {
    id: 'colors-flying-high',
    title: 'Colors Flying High',
    artist: 'Lyn / Shoji Meguro',
    sceneCode: 'HOME',
    note: '皇家版 OP · 怪盗团主场',
    cover: '/images/persona5/bgm/cover-home.png',
    src: '/music/colors-flying-high.mp3',
    duration: 242,
  },
  {
    id: 'aria-of-the-soul',
    title: 'Aria of the Soul',
    artist: 'Shoji Meguro (Velvet Room)',
    sceneCode: 'VELVET ROOM',
    note: '天鹅绒房间 · 人格面具全书',
    cover: '/images/persona5/bgm/cover-velvet.png',
    src: '/music/aria-of-the-soul.mp3',
    duration: 191,
  },
  {
    id: 'no-more-what-ifs',
    title: 'No More What Ifs',
    artist: 'Lyn / Shoji Meguro',
    sceneCode: 'THIEVES DEN',
    note: '皇家版贼巢 · 午夜爵士氛围',
    cover: '/images/persona5/bgm/cover-jazz.png',
    src: '/music/no-more-what-ifs.mp3',
    duration: 241,
  },
  {
    id: 'no-more-what-ifs-instrumental',
    title: 'No More What Ifs (Instrumental)',
    artist: 'Shoji Meguro',
    sceneCode: 'READING',
    note: '纯音乐爵士 · 护耳沉浸阅读',
    cover: '/images/persona5/bgm/cover-jazz.png',
    src: '/music/no-more-what-ifs-instrumental.mp3',
    duration: 275,
  },
  {
    id: 'ideal-and-the-real',
    title: 'Ideal and the Real',
    artist: 'Shoji Meguro',
    sceneCode: '3RD SEMESTER',
    note: '第三学期 · 丸喜理想现实推荐',
    cover: '/images/persona5/bgm/cover-velvet.png',
    src: '/music/ideal-and-the-real.mp3',
    duration: 362,
    marukiFeatured: true,
  },
  {
    id: 'kichijoji-199x',
    title: 'Kichijoji 199X',
    artist: 'Shoji Meguro',
    sceneCode: 'CATEGORIES',
    note: '分类 · 东京吉祥寺街头律动',
    cover: '/images/persona5/bgm/cover-home.png',
    src: '/music/kichijoji-199x.mp3',
    duration: 136,
  },
  {
    id: 'i-believe',
    title: 'I Believe',
    artist: 'Lyn / Shoji Meguro',
    sceneCode: 'TAGS',
    note: '标签 · 皇家版预告信潜入',
    cover: '/images/persona5/bgm/cover-home.png',
    src: '/music/i-believe.mp3',
    duration: 271,
  },
  {
    id: 'royal-days',
    title: 'Royal Days',
    artist: 'Shoji Meguro',
    sceneCode: 'COOP LINKS',
    note: '友链 · 皇家版日常羁绊',
    cover: '/images/persona5/bgm/cover-jazz.png',
    src: '/music/royal-days.mp3',
    duration: 258,
  },
  {
    id: 'royal-days-another',
    title: 'Royal Days (Another Version)',
    artist: 'Shoji Meguro',
    sceneCode: 'LOUNGE',
    note: '贼巢歌单 · 抒情夜读变奏',
    cover: '/images/persona5/bgm/cover-jazz.png',
    src: '/music/royal-days-another.mp3',
    duration: 156,
  },
];

const routeRules: Array<{ pattern: RegExp; trackId: string }> = [
  { pattern: /^\/(?:index\.html|page\/\d+\/?)?$/, trackId: 'colors-flying-high' },
  { pattern: /^\/(?:archives|blog)(?:\/|$)/, trackId: 'aria-of-the-soul' },
  { pattern: /^\/about(?:\/|$)/, trackId: 'no-more-what-ifs' },
  { pattern: /^\/categories(?:\/|$)/, trackId: 'kichijoji-199x' },
  { pattern: /^\/tags(?:\/|$)/, trackId: 'i-believe' },
  { pattern: /^\/links(?:\/|$)/, trackId: 'royal-days' },
  { pattern: /^\/(?:posts|\d{4}\/\d{2}\/\d{2})(?:\/|$)/, trackId: 'no-more-what-ifs-instrumental' },
];

const pageThemeMap: Record<string, string> = {
  velvet: 'aria-of-the-soul',
  'interrogation-about': 'no-more-what-ifs',
  'palace-post': 'no-more-what-ifs-instrumental',
  'tokyo-metro': 'kichijoji-199x',
  'metaverse-tags': 'i-believe',
  'coop-links': 'royal-days',
};

export function getBgmTrackById(id: string): BgmTrack {
  return bgmTracks.find((track) => track.id === id) ?? bgmTracks[0];
}

export function normalizeBgmPath(pathname: string): string {
  let path = (pathname || '/').split('?')[0].split('#')[0];
  if (!path.startsWith('/')) path = `/${path}`;
  return path;
}

export function matchBgmTrack(pathname: string, pageTheme?: string): BgmTrack {
  const path = normalizeBgmPath(pathname);
  for (const rule of routeRules) {
    if (rule.pattern.test(path)) {
      return getBgmTrackById(rule.trackId);
    }
  }
  const themeKey = pageTheme ?? (typeof document !== 'undefined' ? document.documentElement.dataset.pageTheme : undefined);
  if (themeKey && pageThemeMap[themeKey]) {
    return getBgmTrackById(pageThemeMap[themeKey]);
  }
  return getBgmTrackById(BGM_DEFAULT_TRACK_ID);
}

export function formatBgmTime(sec: number): string {
  const total = Math.max(0, Math.floor(sec || 0));
  const minutes = Math.floor(total / 60);
  const seconds = total % 60;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}
