export type P5LoaderIcon = 'hat' | 'runner';
export type P5LoaderRouteMode = 'full' | 'corner' | 'none';

export interface P5LoaderConfig {
  icon: P5LoaderIcon;
  minSplashDuration: number;
  maxSplashTimeout: number;
  onlyOncePerSession: boolean;
  defaultRouteMode: Exclude<P5LoaderRouteMode, 'none'>;
  routeEnterMs: number;
  routeExitMs: number;
  splashExitMs: number;
  fastThresholdMs: number;
  skipFullOnFast: boolean;
  skipFullOnVisited: boolean;
  minTransitionDuration: number;
  maxRouteTimeout: number;
}

export interface P5LoaderAPI {
  config: P5LoaderConfig;
  setIcon(style: P5LoaderIcon): void;
  runSplash(options?: { force?: boolean }): Promise<void>;
  beginRouteTransition(options?: { label?: string; forceImmediate?: boolean }): Promise<void>;
  endRouteTransition(): Promise<void>;
  showCorner(note?: string, options?: { autoHideMs?: number }): void;
  hideCorner(): void;
  mountLocal(targetEl: Element | null, options?: { note?: string }): void;
  unmountLocal(targetEl: Element | null): void;
  hasVisited(target?: string | URL): boolean;
  clearVisited(): void;
}

interface AstroBeforePreparationEvent extends Event {
  from: URL;
  to: URL;
  navigationType?: 'push' | 'replace' | 'traverse';
  sourceElement?: Element;
  loader: () => Promise<void>;
}

declare global {
  interface Window {
    P5Loader?: P5LoaderAPI;
    __p5SplashStart?: number;
    __p5LoaderBound?: boolean;
  }
}

export const P5_SPLASH_SESSION_KEY = 'p5r-take-your-time-splash-seen';
const P5_VISITED_SESSION_KEY = 'p5r-take-your-time-visited-routes';
const MAX_VISITED_ROUTES = 200;

const sleep = (ms: number) => new Promise<void>((resolve) => window.setTimeout(resolve, ms));

function normalizeRouteKey(input: URL | Location | string): string {
  const url =
    typeof input === 'string'
      ? new URL(input, window.location.origin)
      : input instanceof URL
        ? input
        : new URL(input.href);
  const path = url.pathname.endsWith('/') ? url.pathname : `${url.pathname}/`;
  return `${path}${url.search}`;
}

function loadVisitedRoutes(): Set<string> {
  const set = new Set<string>();
  try {
    const raw = sessionStorage.getItem(P5_VISITED_SESSION_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        for (const item of parsed) {
          if (typeof item === 'string') set.add(item);
        }
      }
    }
  } catch {
    /* Ignore storage errors. */
  }
  return set;
}

function saveVisitedRoutes(set: Set<string>): void {
  try {
    const items = [...set].slice(-MAX_VISITED_ROUTES);
    sessionStorage.setItem(P5_VISITED_SESSION_KEY, JSON.stringify(items));
  } catch {
    /* Ignore storage errors. */
  }
}

function isReducedMotion(): boolean {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function waitForWindowLoad(): Promise<void> {
  if (document.readyState === 'complete') return Promise.resolve();
  return new Promise<void>((resolve) => {
    window.addEventListener('load', () => resolve(), { once: true });
  });
}

function getRouteSubtag(to: URL): string {
  const path = to.pathname.replace(/^\/|\/$/g, '');
  if (!path) return 'RETURNING TO LEBLANC';
  const head = path.split('/')[0]?.toUpperCase() || 'PALACE';
  return `ENTERING · ${head}`;
}

export function initP5Loader(overrides?: Partial<P5LoaderConfig>): P5LoaderAPI | undefined {
  if (typeof window === 'undefined') return undefined;
  if (window.__p5LoaderBound && window.P5Loader) return window.P5Loader;

  const stageEl = document.getElementById('p5-loader-root');
  const subtagEl = document.getElementById('p5-loader-subtag');
  const cornerEl = document.getElementById('p5-loader-corner');
  const cornerNoteEl = document.getElementById('p5-loader-corner-note');
  const iconSource = document.getElementById('p5-loader-icon-source');
  const phraseSource = document.getElementById('p5-loader-phrase-source');

  if (!stageEl || !cornerEl || !iconSource || !phraseSource) return undefined;

  const hydrateSlots = (root: ParentNode) => {
    root.querySelectorAll('[data-slot="icon"]').forEach((slot) => {
      if (!slot.hasChildNodes()) {
        [...iconSource.children].forEach((node) => slot.appendChild(node.cloneNode(true)));
      }
    });
    root.querySelectorAll('[data-slot="phrase"]').forEach((slot) => {
      if (!slot.hasChildNodes()) {
        [...phraseSource.children].forEach((node) => slot.appendChild(node.cloneNode(true)));
      }
    });
  };

  // 全屏幕布已由 SSR 零延迟直接输出 SVG，此处补全角标插槽
  hydrateSlots(cornerEl);

  const config: P5LoaderConfig = {
    icon: overrides?.icon ?? 'hat',
    minSplashDuration: overrides?.minSplashDuration ?? 650,
    maxSplashTimeout: overrides?.maxSplashTimeout ?? 4500,
    onlyOncePerSession: overrides?.onlyOncePerSession ?? true,
    defaultRouteMode: overrides?.defaultRouteMode ?? 'full',
    routeEnterMs: overrides?.routeEnterMs ?? 260,
    routeExitMs: overrides?.routeExitMs ?? 340,
    splashExitMs: overrides?.splashExitMs ?? 420,
    fastThresholdMs: overrides?.fastThresholdMs ?? 120,
    skipFullOnFast: overrides?.skipFullOnFast ?? false,
    skipFullOnVisited: overrides?.skipFullOnVisited ?? true,
    minTransitionDuration: overrides?.minTransitionDuration ?? 260,
    maxRouteTimeout: overrides?.maxRouteTimeout ?? 8000,
  };

  // 记录本会话已访问过的路由（初始化即包含当前首屏页面）
  const visitedRoutes = loadVisitedRoutes();
  const markVisited = (input: URL | Location | string) => {
    const key = normalizeRouteKey(input);
    if (!visitedRoutes.has(key)) {
      visitedRoutes.add(key);
      saveVisitedRoutes(visitedRoutes);
    }
  };
  markVisited(window.location);

  let state: 'idle' | 'entering' | 'holding' | 'exiting' = 'idle';
  let activeRunId = 0;
  let routeActive = false;
  let routeOverlayShown = false;
  let routeStartedAt = 0;
  let routeFastTimer: number | undefined;
  let routeSafetyTimer: number | undefined;
  let splashMaxTimer: number | undefined;
  let cornerAutoTimer: number | undefined;
  let routeCornerTimer: number | undefined;
  let routeCornerActive = false;

  const clearRouteCorner = () => {
    if (routeCornerTimer !== undefined) {
      window.clearTimeout(routeCornerTimer);
      routeCornerTimer = undefined;
    }
    if (routeCornerActive) {
      routeCornerActive = false;
      api.hideCorner();
    }
  };

  const clearRouteTimers = () => {
    if (routeFastTimer !== undefined) {
      window.clearTimeout(routeFastTimer);
      routeFastTimer = undefined;
    }
    if (routeSafetyTimer !== undefined) {
      window.clearTimeout(routeSafetyTimer);
      routeSafetyTimer = undefined;
    }
  };

  const api: P5LoaderAPI = {
    config,

    setIcon(style) {
      const next: P5LoaderIcon = style === 'runner' ? 'runner' : 'hat';
      config.icon = next;
      document.documentElement.dataset.p5Icon = next;
      const shell = document.getElementById('p5-loader-shell');
      if (shell) shell.dataset.p5Icon = next;
    },

    async runSplash({ force = false } = {}) {
      const hasPendingAttr = document.documentElement.dataset.p5Splash === 'pending';
      if (!force && !hasPendingAttr && config.onlyOncePerSession) {
        try {
          if (sessionStorage.getItem(P5_SPLASH_SESSION_KEY) === '1') {
            return;
          }
        } catch {
          /* Ignore storage errors. */
        }
      }

      const runId = ++activeRunId;
      if (splashMaxTimer !== undefined) window.clearTimeout(splashMaxTimer);
      api.hideCorner();

      stageEl.dataset.mode = 'splash';
      stageEl.dataset.state = 'holding';
      delete document.documentElement.dataset.p5Splash;
      if (subtagEl) subtagEl.textContent = 'INITIALIZING PALACE';
      state = 'holding';

      const startTime = hasPendingAttr && window.__p5SplashStart ? window.__p5SplashStart : performance.now();

      await Promise.race([
        waitForWindowLoad(),
        new Promise<void>((resolve) => {
          splashMaxTimer = window.setTimeout(resolve, config.maxSplashTimeout);
        }),
      ]);
      if (splashMaxTimer !== undefined) {
        window.clearTimeout(splashMaxTimer);
        splashMaxTimer = undefined;
      }
      if (runId !== activeRunId) return;

      const elapsed = performance.now() - startTime;
      if (elapsed < config.minSplashDuration) {
        await sleep(config.minSplashDuration - elapsed);
      }
      if (runId !== activeRunId) return;

      stageEl.dataset.state = 'exiting';
      state = 'exiting';

      const exitWait = isReducedMotion() ? 220 : config.splashExitMs + 40;
      await sleep(exitWait);
      if (runId !== activeRunId) return;

      stageEl.dataset.state = 'idle';
      state = 'idle';
      try {
        sessionStorage.setItem(P5_SPLASH_SESSION_KEY, '1');
      } catch {
        /* Ignore storage errors. */
      }
    },

    beginRouteTransition({ label = 'CHANGING COGNITION', forceImmediate = false } = {}) {
      const runId = ++activeRunId;
      clearRouteTimers();
      delete document.documentElement.dataset.p5Splash;
      routeActive = true;
      routeOverlayShown = false;
      routeStartedAt = performance.now();

      // 兜底熔断：防止异常路由中止导致幕布永久滞留
      routeSafetyTimer = window.setTimeout(() => {
        if (runId === activeRunId && routeActive) {
          void api.endRouteTransition();
        }
      }, config.maxRouteTimeout);

      const openCurtain = async () => {
        if (runId !== activeRunId || !routeActive) return;
        routeOverlayShown = true;
        api.hideCorner();
        stageEl.dataset.mode = 'route';
        stageEl.dataset.state = 'entering';
        if (subtagEl) subtagEl.textContent = label;
        state = 'entering';

        const enterWait = isReducedMotion() ? 200 : config.routeEnterMs;
        await sleep(enterWait);
        if (runId !== activeRunId || state !== 'entering') return;
        stageEl.dataset.state = 'holding';
        state = 'holding';
      };

      if (config.skipFullOnFast && !forceImmediate) {
        return new Promise<void>((resolve) => {
          routeFastTimer = window.setTimeout(() => {
            void openCurtain().then(resolve);
          }, config.fastThresholdMs);
        });
      }

      return openCurtain();
    },

    async endRouteTransition() {
      if (!routeActive) return;
      const runId = activeRunId;
      clearRouteTimers();
      routeActive = false;

      if (!routeOverlayShown) {
        return;
      }

      const elapsed = performance.now() - routeStartedAt;
      const minTotal = (isReducedMotion() ? 180 : config.routeEnterMs) + config.minTransitionDuration;
      if (elapsed < minTotal) {
        await sleep(minTotal - elapsed);
      }
      if (runId !== activeRunId) return;

      stageEl.dataset.state = 'exiting';
      state = 'exiting';

      const exitWait = isReducedMotion() ? 220 : config.routeExitMs + 40;
      await sleep(exitWait);
      if (runId !== activeRunId) return;

      stageEl.dataset.state = 'idle';
      state = 'idle';
      routeOverlayShown = false;
    },

    showCorner(note = '后台同步中 · 可继续浏览', { autoHideMs = 0 } = {}) {
      if (cornerAutoTimer !== undefined) {
        window.clearTimeout(cornerAutoTimer);
        cornerAutoTimer = undefined;
      }
      if (cornerNoteEl) cornerNoteEl.textContent = note;
      cornerEl.dataset.visible = 'true';
      if (autoHideMs > 0) {
        cornerAutoTimer = window.setTimeout(() => api.hideCorner(), autoHideMs);
      }
    },

    hideCorner() {
      if (cornerAutoTimer !== undefined) {
        window.clearTimeout(cornerAutoTimer);
        cornerAutoTimer = undefined;
      }
      if (cornerEl.dataset.visible === 'true') {
        cornerEl.dataset.visible = 'false';
      }
    },

    mountLocal(targetEl, { note = '同步数据中…' } = {}) {
      if (!targetEl) return;
      targetEl.classList.add('p5-loader-local-host');
      targetEl.setAttribute('aria-busy', 'true');

      let overlay = targetEl.querySelector<HTMLElement>(':scope > .p5-loader-local-overlay');
      if (!overlay) {
        overlay = document.createElement('div');
        overlay.className = 'p5-loader-local-overlay';
        overlay.dataset.visible = 'false';
        overlay.innerHTML = `
          <div class="p5-loader-local-badge">
            <div class="p5-loader-corner-card">
              <div class="p5-loader-corner-icon" data-slot="icon"></div>
              <div class="p5-loader-corner-body">
                <div data-slot="phrase"></div>
                <div class="p5-loader-scan" aria-hidden="true"></div>
                <span class="p5-loader-corner-note"></span>
              </div>
            </div>
          </div>
        `;
        hydrateSlots(overlay);
        targetEl.appendChild(overlay);
      }

      const noteNode = overlay.querySelector('.p5-loader-corner-note');
      if (noteNode) noteNode.textContent = note;

      void overlay.offsetWidth;
      overlay.dataset.visible = 'true';
    },

    unmountLocal(targetEl) {
      if (!targetEl) return;
      const overlay = targetEl.querySelector<HTMLElement>(':scope > .p5-loader-local-overlay');
      targetEl.removeAttribute('aria-busy');
      if (!overlay) return;
      overlay.dataset.visible = 'false';
      window.setTimeout(() => {
        if (overlay.dataset.visible === 'false') {
          overlay.remove();
        }
      }, 240);
    },

    hasVisited(target = window.location.href) {
      return visitedRoutes.has(normalizeRouteKey(target));
    },

    clearVisited() {
      visitedRoutes.clear();
      try {
        sessionStorage.removeItem(P5_VISITED_SESSION_KEY);
      } catch {
        /* Ignore storage errors. */
      }
    },
  };

  // 初始化图标属性
  api.setIcon(config.icon);

  // 挂钩 Astro 7 <ClientRouter /> 完整路由生命周期
  document.addEventListener('astro:before-preparation', (rawEvent) => {
    const event = rawEvent as AstroBeforePreparationEvent;

    // 同一页面仅 hash 锚点滚动时不触发过场
    if (event.from.pathname === event.to.pathname && event.from.search === event.to.search) {
      return;
    }

    const trigger = event.sourceElement?.closest?.('[data-transition]');
    const rawMode = trigger?.getAttribute('data-transition');
    const explicitMode = rawMode === 'none' || rawMode === 'corner' || rawMode === 'full' ? rawMode : null;
    const mode: P5LoaderRouteMode = explicitMode ?? config.defaultRouteMode;

    if (mode === 'none') return;

    // 显式指定右下角轻量加载
    if (mode === 'corner') {
      clearRouteCorner();
      routeCornerActive = true;
      api.showCorner('切换页面中…');
      return;
    }

    // 方案 A：已访问过的路由或浏览器前进/后退默认降级为秒切，仅慢网超过阈值时浮现右下角轻量角标
    const targetKey = normalizeRouteKey(event.to);
    const isRevisit = visitedRoutes.has(targetKey) || event.navigationType === 'traverse';
    if (!explicitMode && config.skipFullOnVisited && isRevisit) {
      clearRouteCorner();
      const originalLoader = event.loader;
      routeCornerTimer = window.setTimeout(() => {
        routeCornerTimer = undefined;
        routeCornerActive = true;
        api.showCorner('正在同步页面…');
      }, config.fastThresholdMs);

      event.loader = async () => {
        try {
          await originalLoader();
        } catch (error) {
          clearRouteCorner();
          throw error;
        }
      };
      return;
    }

    const label = getRouteSubtag(event.to);
    const originalLoader = event.loader;

    if (config.skipFullOnFast) {
      // 极速跳过模式：fetch 与延迟阈值并行，若 120ms 内完成则完全不拉起全屏幕布
      void api.beginRouteTransition({ label, forceImmediate: false });
      event.loader = async () => {
        try {
          await originalLoader();
        } catch (error) {
          void api.endRouteTransition();
          throw error;
        }
      };
    } else {
      // 完整过场模式（首次访问新路由）：fetch 与 260ms 斜切闭合并行，确保幕布完全盖住后再执行 DOM 交换
      event.loader = async () => {
        const enterPromise = api.beginRouteTransition({ label, forceImmediate: true });
        try {
          await Promise.all([originalLoader(), enterPromise]);
        } catch (error) {
          void api.endRouteTransition();
          throw error;
        }
      };
    }
  });

  document.addEventListener('astro:page-load', () => {
    markVisited(window.location);
    if (routeActive) {
      void api.endRouteTransition();
    }
    clearRouteCorner();
  });

  window.P5Loader = api;
  window.__p5LoaderBound = true;

  // 接管首次进站 Splash（若首帧已由 inline script 锁定 pending，立即无缝衔接到状态机退场）
  if (document.documentElement.dataset.p5Splash === 'pending' || !config.onlyOncePerSession) {
    void api.runSplash();
  }

  return api;
}
