export type BgmPlayMode = 'playlist' | 'loop-one' | 'shuffle';

export type BgmTrack = {
  id: string;
  num: string;
  title: string;
  artist: string;
  album: string;
  albumShort: string;
  cover: string;
  src: string;
  lrcSrc: string;
  duration: number;
};

export type BgmLyricLine = {
  t: number;
  en: string;
  zh: string;
  interlude: boolean;
};

export const BGM_STORAGE_KEY = 'p5r-bgm-state-v2';
export const BGM_CROSSFADE_MS = 380;
export const BGM_DEFAULT_VOLUME = 0.7;
export const BGM_DEFAULT_MODE: BgmPlayMode = 'playlist';
export const BGM_DEFAULT_TRACK_ID = 'last-surprise';

export const bgmTracks: BgmTrack[] = [
  {
    id: 'last-surprise',
    num: '01',
    title: 'Last Surprise',
    artist: 'Lyn',
    album: 'Persona 5 OST',
    albumShort: 'P5 OST',
    cover: '/images/persona5/bgm/cover-p5.jpg',
    src: '/music/01-last-surprise.mp3',
    lrcSrc: '/music/lyrics/01-last-surprise.lrc',
    duration: 236,
  },
  {
    id: 'beneath-the-mask',
    num: '02',
    title: 'Beneath the Mask',
    artist: 'Lyn',
    album: 'Persona 5 OST',
    albumShort: 'P5 OST',
    cover: '/images/persona5/bgm/cover-p5.jpg',
    src: '/music/02-beneath-the-mask.mp3',
    lrcSrc: '/music/lyrics/02-beneath-the-mask.lrc',
    duration: 278,
  },
  {
    id: 'life-will-change',
    num: '03',
    title: 'Life Will Change',
    artist: 'Lyn',
    album: 'Persona 5 OST',
    albumShort: 'P5 OST',
    cover: '/images/persona5/bgm/cover-p5.jpg',
    src: '/music/03-life-will-change.mp3',
    lrcSrc: '/music/lyrics/03-life-will-change.lrc',
    duration: 262,
  },
  {
    id: 'wake-up-get-up-get-out-there',
    num: '04',
    title: 'Wake Up, Get Up, Get Out There',
    artist: 'Lyn',
    album: 'Persona 5 OST',
    albumShort: 'P5 OST',
    cover: '/images/persona5/bgm/cover-p5.jpg',
    src: '/music/04-wake-up-get-up-get-out-there.mp3',
    lrcSrc: '/music/lyrics/04-wake-up-get-up-get-out-there.lrc',
    duration: 278,
  },
  {
    id: 'no-more-what-ifs',
    num: '05',
    title: 'No More What Ifs',
    artist: 'Lyn',
    album: 'Persona 5 Royal OST',
    albumShort: 'P5R OST',
    cover: '/images/persona5/bgm/cover-p5r.jpg',
    src: '/music/05-no-more-what-ifs.m4a',
    lrcSrc: '/music/lyrics/05-no-more-what-ifs.lrc',
    duration: 241,
  },
  {
    id: 'rivers-in-the-desert',
    num: '06',
    title: 'Rivers In the Desert',
    artist: 'Lyn',
    album: 'Persona 5 OST',
    albumShort: 'P5 OST',
    cover: '/images/persona5/bgm/cover-p5.jpg',
    src: '/music/06-rivers-in-the-desert.mp3',
    lrcSrc: '/music/lyrics/06-rivers-in-the-desert.lrc',
    duration: 315,
  },
  {
    id: 'i-believe',
    num: '07',
    title: 'I believe',
    artist: 'Lyn',
    album: 'Persona 5 Royal OST',
    albumShort: 'P5R OST',
    cover: '/images/persona5/bgm/cover-p5r.jpg',
    src: '/music/07-i-believe.m4a',
    lrcSrc: '/music/lyrics/07-i-believe.lrc',
    duration: 271,
  },
  {
    id: 'take-over',
    num: '08',
    title: 'Take Over',
    artist: 'Lyn',
    album: 'Persona 5 Royal OST',
    albumShort: 'P5R OST',
    cover: '/images/persona5/bgm/cover-p5r.jpg',
    src: '/music/08-take-over.m4a',
    lrcSrc: '/music/lyrics/08-take-over.lrc',
    duration: 190,
  },
  {
    id: 'the-whims-of-fate',
    num: '09',
    title: 'The Whims of Fate',
    artist: 'Lyn',
    album: 'Persona 5 OST',
    albumShort: 'P5 OST',
    cover: '/images/persona5/bgm/cover-p5.jpg',
    src: '/music/09-the-whims-of-fate.mp3',
    lrcSrc: '/music/lyrics/09-the-whims-of-fate.lrc',
    duration: 194,
  },
  {
    id: 'beneath-the-mask-rain',
    num: '10',
    title: 'Beneath the Mask -rain-',
    artist: 'Lyn',
    album: 'Persona 5 OST',
    albumShort: 'P5 OST',
    cover: '/images/persona5/bgm/cover-p5.jpg',
    src: '/music/10-beneath-the-mask-rain.mp3',
    lrcSrc: '/music/lyrics/10-beneath-the-mask-rain.lrc',
    duration: 279,
  },
];

export function getBgmTrackById(id: string): BgmTrack {
  return bgmTracks.find((track) => track.id === id) ?? bgmTracks[0];
}

export function formatBgmTime(sec: number): string {
  const total = Math.max(0, Math.floor(sec || 0));
  const minutes = Math.floor(total / 60);
  const seconds = total % 60;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

const LRC_LINE_RE = /^\[(\d{1,2}):(\d{2})(?:\.(\d{1,3}))?\]\s*(.*)$/;

/**
 * 解析双语逐行 LRC：
 * - 同时间戳（< 30ms）的连续两行合并为 { en, zh }
 * - 空时间戳标记为间奏行（interlude: true）
 * - 首句歌词在 5s 之后出现时，自动在 00:00 补充前奏提示
 */
export function parseBgmLrc(raw: string): BgmLyricLine[] {
  const grouped: Array<{ t: number; lines: string[] }> = [];
  for (const line of (raw || '').split(/\r?\n/)) {
    const match = LRC_LINE_RE.exec(line.trim());
    if (!match) continue;
    const mm = Number.parseInt(match[1], 10);
    const ss = Number.parseInt(match[2], 10);
    const frac = (match[3] || '0').padEnd(3, '0').slice(0, 3);
    const t = mm * 60 + ss + Number.parseInt(frac, 10) / 1000;
    const text = (match[4] || '').trim();
    const prev = grouped[grouped.length - 1];
    if (prev && Math.abs(prev.t - t) < 0.03) {
      if (text) prev.lines.push(text);
    } else {
      grouped.push({ t, lines: text ? [text] : [] });
    }
  }

  if (grouped.length > 0 && grouped[0].t > 5 && grouped[0].lines.length > 0) {
    grouped.unshift({ t: 0, lines: [] });
  }

  return grouped.map((item) => ({
    t: item.t,
    en: item.lines[0] || '',
    zh: item.lines[1] || '',
    interlude: item.lines.length === 0,
  }));
}
