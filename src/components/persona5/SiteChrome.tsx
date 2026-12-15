import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { Menu, X } from 'lucide-react';
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { navigation } from '../../data/site';
import BgmPlayer from './BgmPlayer';
import Calendar from './Calendar';
import SearchDialog from './SearchDialog';
import {
  appearanceAtom,
  applyPreferences,
  calendarOpenAtom,
  menuOpenAtom,
  pageSceneAtom,
  pathnameAtom,
  readingKey,
  readingModeAtom,
  readingPreferenceAtom,
  readPreference,
  savePreference,
  searchOpenAtom,
  systemDarkAtom,
  themeAtom,
  themeKey,
  useAppAtom,
  useAppAtomValue,
  useAppSetAtom,
  type AppearancePreference,
} from './state';

export default function SiteChrome({
  pathname: initialPathname,
  scene: initialScene,
}: {
  pathname: string;
  scene?: string;
}) {
  const [appearance, setAppearance] = useAppAtom(appearanceAtom);
  const theme = useAppAtomValue(themeAtom);
  const setSystemDark = useAppSetAtom(systemDarkAtom);
  const readingMode = useAppAtomValue(readingModeAtom);
  const setReadingPreference = useAppSetAtom(readingPreferenceAtom);
  const [searchOpen, setSearchOpen] = useAppAtom(searchOpenAtom);
  const [menuOpen, setMenuOpen] = useAppAtom(menuOpenAtom);
  const setCalendarOpen = useAppSetAtom(calendarOpenAtom);
  const [pathname, setPathname] = useAppAtom(pathnameAtom);
  const setPageScene = useAppSetAtom(pageSceneAtom);

  const [ready, setReady] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [pulse, setPulse] = useState<{ x: number; y: number; id: number }>();
  const [announcement, setAnnouncement] = useState('');
  const appearanceMenu = useRef<HTMLDetailsElement>(null);
  const menuToggle = useRef<HTMLButtonElement>(null);
  const navigationMenu = useRef<HTMLElement>(null);
  const header = useRef<HTMLElement>(null);
  const reduceMotion = useReducedMotion();
  const light = theme === 'maruki-light';
  const activePathname = ready ? pathname : initialPathname;

  useLayoutEffect(() => {
    setPathname(window.location.pathname || initialPathname);
    setPageScene(document.documentElement.dataset.pageTheme ?? initialScene);

    const system = matchMedia('(prefers-color-scheme: dark)');
    const syncSystem = () => setSystemDark(system.matches);
    syncSystem();
    system.addEventListener('change', syncSystem);
    const saved = readPreference(themeKey);
    if (saved === 'auto' || saved === 'maruki-light' || saved === 'metaverse-dark') {
      setAppearance(saved);
    }
    const savedReading = readPreference(readingKey);
    if (savedReading === 'leblanc' || savedReading === 'metaverse') {
      setReadingPreference(savedReading);
    }
    setReady(true);
    return () => system.removeEventListener('change', syncSystem);
  }, [initialPathname, initialScene, setAppearance, setPageScene, setPathname, setReadingPreference, setSystemDark]);

  useLayoutEffect(() => {
    if (!ready) return;
    applyPreferences(document.documentElement, theme, readingMode);
    window.dispatchEvent(
      new CustomEvent('p5r-theme-change', {
        detail: { theme, appearance, readingMode },
      }),
    );
  }, [ready, theme, appearance, readingMode]);

  const chooseAppearance = useCallback(
    (next: AppearancePreference, trigger?: HTMLElement | null) => {
      setAppearance(next);
      savePreference(themeKey, next);
      if (appearanceMenu.current) appearanceMenu.current.open = false;
      const nextLight =
        next === 'maruki-light' ||
        (next === 'auto' && !matchMedia('(prefers-color-scheme: dark)').matches);
      if (nextLight === light) return;
      setAnnouncement(nextLight ? '认知已改写，欢迎来到理想现实' : '撕下假面，回归真实异世界');
      if (!reduceMotion) {
        const anchor = trigger ?? appearanceMenu.current?.querySelector('summary');
        const rect = anchor?.getBoundingClientRect();
        const x = rect && (rect.width > 0 || rect.height > 0) ? rect.x + rect.width / 2 : window.innerWidth - 48;
        const y = rect && (rect.width > 0 || rect.height > 0) ? rect.y + rect.height / 2 : 36;
        setPulse({ x, y, id: performance.now() });
      }
    },
    [light, reduceMotion, setAppearance],
  );

  useEffect(() => {
    let banner: Element | null;
    const updateBanner = () => {
      banner = document.querySelector('.p5-hero, .scene-banner, .velvet-hero, .p5-post-hero');
    };
    const onScroll = () =>
      setScrolled(banner ? banner.getBoundingClientRect().bottom < 140 : window.scrollY > 40);
    updateBanner();
    const resizeObserver = new ResizeObserver(() => {
      const height = header.current?.getBoundingClientRect().height;
      if (height) {
        document.documentElement.style.setProperty('--p5-hud-nav-height', `${Math.round(height)}px`);
      }
    });
    if (header.current) resizeObserver.observe(header.current);
    const narrowScreen = matchMedia('(max-width: 860px)');
    const onResize = () => setMenuOpen(false);
    narrowScreen.addEventListener('change', onResize);
    const onClick = (event: MouseEvent) => {
      if (
        event.target instanceof Node &&
        appearanceMenu.current &&
        !appearanceMenu.current.contains(event.target)
      ) {
        appearanceMenu.current.open = false;
      }
    };
    document.addEventListener('click', onClick);
    const onNavigate = () => {
      setPathname(window.location.pathname);
      setPageScene(document.documentElement.dataset.pageTheme);
      setMenuOpen(false);
      setSearchOpen(false);
      setCalendarOpen(false);
      if (appearanceMenu.current) appearanceMenu.current.open = false;
      updateBanner();
      onScroll();
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    document.addEventListener('astro:page-load', onNavigate);
    return () => {
      resizeObserver.disconnect();
      narrowScreen.removeEventListener('change', onResize);
      document.removeEventListener('click', onClick);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      document.removeEventListener('astro:page-load', onNavigate);
    };
  }, [setCalendarOpen, setMenuOpen, setPageScene, setPathname, setSearchOpen]);

  useEffect(() => {
    if (!menuOpen) return;
    const content = [...document.querySelectorAll<HTMLElement>('.skip-link, #main, .site-footer')];
    content.forEach((element) => {
      element.inert = true;
    });
    navigationMenu.current?.querySelector('a')?.focus({ preventScroll: true });
    return () =>
      content.forEach((element) => {
        element.inert = false;
      });
  }, [menuOpen]);

  useEffect(() => {
    if (!searchOpen) return;
    setMenuOpen(false);
    setCalendarOpen(false);
    if (appearanceMenu.current) appearanceMenu.current.open = false;
  }, [searchOpen, setMenuOpen, setCalendarOpen]);

  useEffect(() => {
    if (!announcement) return;
    const timer = window.setTimeout(() => setAnnouncement(''), 2000);
    return () => window.clearTimeout(timer);
  }, [announcement]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        if (menuOpen) {
          setMenuOpen(false);
          menuToggle.current?.focus();
        }
        if (appearanceMenu.current?.open) appearanceMenu.current.open = false;
        return;
      }
      const target = event.target;
      const inField =
        target instanceof HTMLElement &&
        Boolean(target.closest('input, textarea, select, [contenteditable]'));
      if (
        ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') ||
        (event.key === '/' && !inField && !event.ctrlKey && !event.metaKey && !event.altKey)
      ) {
        event.preventDefault();
        setSearchOpen(!searchOpen);
        return;
      }
      // Shift + T：快速切换暗夜宫殿 / 第三学期理想现实主题
      if (
        !inField &&
        event.shiftKey &&
        !event.ctrlKey &&
        !event.metaKey &&
        !event.altKey &&
        event.key.toLowerCase() === 't'
      ) {
        event.preventDefault();
        chooseAppearance(light ? 'metaverse-dark' : 'maruki-light');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [chooseAppearance, light, menuOpen, searchOpen, setMenuOpen, setSearchOpen]);

  return (
    <>
      <header
        ref={header}
        className={`p5-header${scrolled ? ' is-scrolled' : ''}`}
        data-navigation-ready={ready ? '' : undefined}
        data-menu-open={menuOpen ? '' : undefined}
      >
        <div className="wrap p5-header-inner">
          <div className="p5-brand-shell p5-brand-slot" id="p5-brand-slot" aria-hidden="true" />
          <nav
            className="p5-nav"
            id="p5-nav"
            aria-label="主导航"
            ref={navigationMenu}
            onClick={(event) => {
              if (event.target === event.currentTarget) {
                setMenuOpen(false);
                menuToggle.current?.focus();
              }
            }}
          >
            {navigation.map(({ label, url }, index) => (
              <a
                key={url}
                className="p5-nav-item"
                href={url}
                aria-current={
                  (
                    url === '/'
                      ? activePathname === '/'
                      : activePathname.startsWith(url) ||
                        (url === '/archives/' && activePathname === '/blog/')
                  )
                    ? 'page'
                    : undefined
                }
                onClick={() => setMenuOpen(false)}
              >
                <span className="nav-back-white" aria-hidden="true" />
                <span className="nav-slash" aria-hidden="true" />
                <span className="nav-plate" aria-hidden="true" />
                <span className="nav-code" aria-hidden="true">
                  {String(index + 1).padStart(2, '0')}
                </span>
                <span>{label}</span>
                <span className="nav-pointer" aria-hidden="true" />
                <svg className="nav-star" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="currentColor"
                    d="M12 1l2.8 7.2L22 9l-5.6 4.7 1.7 7.3L12 17.1 5.9 21l1.7-7.3L2 9l7.2-.8z"
                  />
                </svg>
              </a>
            ))}
          </nav>
          <div className="p5-actions">
            <button
              className="p5-action-btn search-trigger"
              type="button"
              aria-label="搜索文章"
              aria-keyshortcuts="/ Control+k Meta+k"
              onClick={() => setSearchOpen(true)}
              hidden={!ready}
            >
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <circle cx="10.5" cy="10.5" r="6.5" />
                <path d="M15.6 15.6L21 21" />
              </svg>
              <span className="key-cap" aria-hidden="true">
                /
              </span>
            </button>
            <details className="p5-appearance" ref={appearanceMenu} hidden={!ready}>
              <summary
                className="p5-action-btn"
                aria-label="外观设置（Shift+T 切换昼夜）"
                title="外观设置（Shift+T 切换昼夜）"
              >
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <circle cx="12" cy="12" r="3.4" />
                  <path d="M12 2.5v2.4M12 19.1v2.4M4.9 4.9l1.7 1.7M17.4 17.4l1.7 1.7M2.5 12h2.4M19.1 12h2.4M4.9 19.1l1.7-1.7M17.4 6.6l1.7-1.7" />
                </svg>
              </summary>
              <fieldset className="p5-appearance-menu">
                <legend className="sr-only">页面外观</legend>
                <div className="p5-appearance-head" aria-hidden="true">
                  <span className="p5-appearance-title">
                    <span className="p5-appearance-diamond" />
                    PALACE APPEARANCE
                  </span>
                  <span className="p5-appearance-mode-pill">
                    {light ? '3RD SEM' : 'METAVERSE'}
                  </span>
                </div>
                <div className="p5-appearance-list">
                  {(
                    [
                      ['maruki-light', '暖纸浅色', '第三学期 · 理想现实', 'light'],
                      ['metaverse-dark', '暗夜宫殿', '异世界 · 红黑殿堂', 'dark'],
                      ['auto', '跟随设备', '自动同步系统昼夜', 'auto'],
                    ] as const
                  ).map(([value, label, hint, swatch]) => {
                    const checked = appearance === value;
                    return (
                      <label
                        key={value}
                        className={`p5-appearance-option${checked ? ' is-active' : ''}`}
                        data-swatch={swatch}
                      >
                        <input
                          className="p5-appearance-radio"
                          type="radio"
                          name="appearance"
                          value={value}
                          checked={checked}
                          onChange={(event) => {
                            const trigger =
                              appearanceMenu.current?.querySelector('summary') ?? event.currentTarget;
                            chooseAppearance(value, trigger);
                            trigger.focus();
                          }}
                        />
                        <span className="p5-appearance-swatch" aria-hidden="true">
                          <span className="p5-appearance-swatch-a" />
                          <span className="p5-appearance-swatch-b" />
                        </span>
                        <span className="p5-appearance-copy">
                          <span className="p5-appearance-name">{label}</span>
                          <span className="p5-appearance-hint">{hint}</span>
                        </span>
                        <span className="p5-appearance-mark" aria-hidden="true">
                          {checked ? (
                            <svg viewBox="0 0 24 24">
                              <path
                                fill="currentColor"
                                d="M12 1.5l2.9 7.1 7.6.7-5.8 5 1.8 7.5L12 17.7l-6.5 4.1 1.8-7.5-5.8-5 7.6-.7z"
                              />
                            </svg>
                          ) : (
                            <span className="p5-appearance-dot" />
                          )}
                        </span>
                      </label>
                    );
                  })}
                </div>
                <div className="p5-appearance-foot" aria-hidden="true">
                  <span>快捷切换昼夜</span>
                  <span className="p5-appearance-keys">
                    <kbd>Shift</kbd>
                    <span>+</span>
                    <kbd>T</kbd>
                  </span>
                </div>
              </fieldset>
            </details>
            <button
              ref={menuToggle}
              className="p5-action-btn menu-toggle"
              type="button"
              aria-expanded={menuOpen}
              aria-controls="p5-nav"
              aria-label={menuOpen ? '收起导航' : '展开导航'}
              onClick={() => setMenuOpen(!menuOpen)}
              hidden={!ready}
            >
              {menuOpen ? <X /> : <Menu />}
            </button>
          </div>
        </div>
      </header>
      <Calendar />
      <SearchDialog />
      <BgmPlayer />
      <div className={`p5-cognitive-toast${announcement ? ' is-visible' : ''}`} role="status">
        {announcement && (
          <div className="p5-toast-inner">
            <span className="p5-toast-kicker">{light ? 'ACTUALIZATION' : 'TAKE YOUR HEART'}</span>
            <span className="p5-toast-message">{announcement}</span>
          </div>
        )}
      </div>
      <AnimatePresence>
        {pulse && (
          <motion.div
            key={pulse.id}
            className="p5-theme-flash"
            style={{ left: pulse.x, top: pulse.y }}
            aria-hidden="true"
            initial={{ opacity: 0.65, scale: 0.04 }}
            animate={{ opacity: 0, scale: 2.3 }}
            transition={{ duration: 0.65, ease: 'easeOut' }}
            onAnimationComplete={() =>
              setPulse((current) => (current?.id === pulse.id ? undefined : current))
            }
          />
        )}
      </AnimatePresence>
    </>
  );
}
