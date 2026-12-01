import {
  atom,
  createStore,
  useAtom as useJotaiAtom,
  useAtomValue as useJotaiAtomValue,
  useSetAtom as useJotaiSetAtom,
  type Atom,
  type WritableAtom,
} from 'jotai';
import {
  BGM_DEFAULT_MODE,
  BGM_DEFAULT_VOLUME,
  bgmTracks,
  type BgmEngineKind,
  type BgmPlayMode,
} from '../../data/bgm';

export type Theme = 'metaverse-dark' | 'maruki-light';
export type AppearancePreference = Theme | 'auto';
export type ReadingMode = 'metaverse' | 'leblanc';
export type HudPosition = { x: number; y: number };
export type BgmToast = { id: number; tag: string; text: string } | null;

export const themeKey = 'p5r-theme';
export const readingKey = 'p5-post-reading-mode';
export const calendarCollapseKey = 'p5r-hud-calendar:collapsed';
export const calendarPosKey = 'p5r-hud-calendar:position';

type StoreType = ReturnType<typeof createStore>;

declare global {
  var __p5BlogJotaiStore: StoreType | undefined;
}

/**
 * 跨 Astro React Islands 共享的全局单例 Jotai Store，
 * 保证无刷新切页时持久化外壳与页面内容组件始终读写同一份状态。
 */
export const appStore: StoreType =
  typeof globalThis !== 'undefined'
    ? (globalThis.__p5BlogJotaiStore ??= createStore())
    : createStore();

export function useAppAtom<Value, Args extends unknown[], Result>(
  anAtom: WritableAtom<Value, Args, Result>,
): [Awaited<Value>, (...args: Args) => Result] {
  return useJotaiAtom(anAtom, { store: appStore });
}

export function useAppAtomValue<Value>(anAtom: Atom<Value>): Awaited<Value> {
  return useJotaiAtomValue(anAtom, { store: appStore });
}

export function useAppSetAtom<Value, Args extends unknown[], Result>(
  anAtom: WritableAtom<Value, Args, Result>,
): (...args: Args) => Result {
  return useJotaiSetAtom(anAtom, { store: appStore });
}

/* ---------------------------------------------------------------------------
   主题、阅读模式与路由状态
   --------------------------------------------------------------------------- */
export const appearanceAtom = atom<AppearancePreference>('metaverse-dark');
export const systemDarkAtom = atom(true);
export const themeAtom = atom<Theme>((get) => {
  const preference = get(appearanceAtom);
  if (preference !== 'auto') return preference;
  return get(systemDarkAtom) ? 'metaverse-dark' : 'maruki-light';
});
export const readingPreferenceAtom = atom<ReadingMode | null>(null);
export const readingModeAtom = atom(
  (get) => get(readingPreferenceAtom) ?? (get(themeAtom) === 'maruki-light' ? 'leblanc' : 'metaverse'),
);
export const pathnameAtom = atom('/');
export const pageSceneAtom = atom<string | undefined>(undefined);

/* ---------------------------------------------------------------------------
   全局交互弹层与日历 HUD 状态
   --------------------------------------------------------------------------- */
export const searchOpenAtom = atom(false);
export const searchQueryAtom = atom('');
export const menuOpenAtom = atom(false);
export const calendarOpenAtom = atom(false);
export const calendarCollapsedAtom = atom(false);
export const calendarPositionAtom = atom<HudPosition | null>(null);

/* ---------------------------------------------------------------------------
   P5R 贼巢黑胶唱机 BGM 全局状态
   --------------------------------------------------------------------------- */
export const bgmTrackIdAtom = atom(bgmTracks[0].id);
export const bgmPlayModeAtom = atom<BgmPlayMode>(BGM_DEFAULT_MODE);
export const bgmVolumeAtom = atom(BGM_DEFAULT_VOLUME);
export const bgmMutedAtom = atom(false);
export const bgmExpandedAtom = atom(false);
export const bgmPlayingAtom = atom(false);
export const bgmLoadingAtom = atom(false);
export const bgmResumeHintAtom = atom(false);
export const bgmEngineKindAtom = atom<BgmEngineKind>('idle');
export const bgmToastAtom = atom<BgmToast>(null);

export function readPreference(key: string) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

export function savePreference(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {
    /* The preference stays active for the current visit. */
  }
}

export function removePreference(key: string) {
  try {
    localStorage.removeItem(key);
  } catch {
    /* Ignore storage errors in restricted environments. */
  }
}

export function applyPreferences(root: HTMLElement, theme: Theme, readingMode: ReadingMode) {
  root.dataset.theme = theme;
  root.dataset.appearance = theme === 'maruki-light' ? 'light' : 'dark';
  root.dataset.readingMode = readingMode;
}
