import { motion, useReducedMotion } from 'motion/react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { MorganaIcon, weatherIcons } from './CalendarArtwork';
import {
  calendarCollapseKey,
  calendarCollapsedAtom,
  calendarOpenAtom,
  calendarPosKey,
  calendarPositionAtom,
  readPreference,
  removePreference,
  savePreference,
  useAppAtom,
  type HudPosition,
} from './state';

const DRAG_THRESHOLD_PX = 5;
const VIEWPORT_MARGIN = 8;

const weekdays = ['日', '月', '火', '水', '木', '金', '土'];
const englishDays = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];
const pad = (value: number) => String(value).padStart(2, '0');
const phases = {
  early: ['早晨', 'EARLY MORNING', '早安！新的一天开始了，今天也要元气满满地出发！'],
  morning: ['午前', 'MORNING', '上午的头脑最清醒了，趁现在多看两篇技术笔记吧！'],
  lunch: ['午休', 'LUNCHTIME', '午休时间到！要不要去卢布朗喝杯咖喱咖啡再继续？'],
  school: ['放学后', 'AFTER SCHOOL', '放学后时间！今天打算逛哪篇文章呢？'],
  weekend: ['白天', 'DAYTIME', '难得的周末自由白天！四处逛逛，顺便提升一下知识属性吧！'],
  dusk: ['傍晚', 'EVENING', '夕阳西下了……四轩茶屋的街灯很快就要亮起来咯。'],
  night: ['夜晚', 'EVENING', '夜晚的卢布朗最适合静下心来阅读。别忘了泡杯热茶！'],
  late: ['深夜', 'LATE NIGHT', '已经很晚了，今天快去睡觉吧！明天还要继续行动呢！'],
};
const weatherLabels: Record<keyof typeof weatherIcons, string> = {
  sunny: '晴朗',
  cloudy: '多云',
  rain: '降雨',
  storm: '雷暴',
  snow: '降雪',
  'clear-night': '晴朗夜空',
};

type WeatherReport = {
  name: string | null;
  weather: { code: number; temperature: number | null; isDay: boolean | null } | null;
  cached: boolean;
};

function phaseAt(hour: number, minute: number, isWeekend: boolean) {
  if (hour < 5) return phases.late;
  if (hour < 9) return phases.early;
  if (hour < 12) return phases.morning;
  if (hour < 14) return phases.lunch;
  if (hour < 18) return isWeekend ? phases.weekend : phases.school;
  if (hour < 19 || (hour === 19 && minute < 30)) return phases.dusk;
  return phases.night;
}

function weatherIcon(code: number | undefined, isDay: boolean): keyof typeof weatherIcons {
  if (code === undefined || code <= 1) return isDay ? 'sunny' : 'clear-night';
  if (code <= 48) return 'cloudy';
  if (code >= 95) return 'storm';
  if ((code >= 71 && code <= 77) || code >= 85) return 'snow';
  return 'rain';
}

function readSavedPosition(): HudPosition | null {
  try {
    const raw = readPreference(calendarPosKey);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<HudPosition>;
    if (
      parsed &&
      typeof parsed.x === 'number' &&
      typeof parsed.y === 'number' &&
      Number.isFinite(parsed.x) &&
      Number.isFinite(parsed.y)
    ) {
      return { x: parsed.x, y: parsed.y };
    }
  } catch {
    /* Ignore invalid position cache. */
  }
  return null;
}

export default function Calendar() {
  const [now, setNow] = useState<Date>();
  const [open, setOpen] = useAppAtom(calendarOpenAtom);
  const [collapsed, setCollapsed] = useAppAtom(calendarCollapsedAtom);
  const [customPos, setCustomPos] = useAppAtom(calendarPositionAtom);
  const [renderPos, setRenderPos] = useState<HudPosition | null>(null);
  const [dragging, setDragging] = useState(false);
  const [popAlignRight, setPopAlignRight] = useState(false);
  const [popAbove, setPopAbove] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [report, setReport] = useState<WeatherReport>();

  const root = useRef<HTMLElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const pill = useRef<HTMLButtonElement>(null);
  const collapsedRef = useRef(collapsed);
  const customPosRef = useRef(customPos);
  const suppressNextClickRef = useRef(false);
  const dragRef = useRef<{
    pointerId: number | null;
    startClientX: number;
    startClientY: number;
    startLeft: number;
    startTop: number;
    moved: boolean;
    latest: HudPosition | null;
  }>({
    pointerId: null,
    startClientX: 0,
    startClientY: 0,
    startLeft: 0,
    startTop: 0,
    moved: false,
    latest: null,
  });
  const reduceMotion = useReducedMotion();

  collapsedRef.current = collapsed;
  customPosRef.current = customPos;

  const getHudDimensions = useCallback(() => {
    const activeEl = collapsedRef.current ? pill.current : trigger.current;
    const rect = activeEl?.getBoundingClientRect() ?? root.current?.getBoundingClientRect();
    return {
      width: Math.max(rect?.width ?? 0, collapsedRef.current ? 120 : 180),
      height: Math.max(rect?.height ?? 0, collapsedRef.current ? 36 : 92),
    };
  }, []);

  const clampPosition = useCallback(
    (x: number, y: number): HudPosition => {
      const { width, height } = getHudDimensions();
      const maxX = Math.max(VIEWPORT_MARGIN, window.innerWidth - width - VIEWPORT_MARGIN);
      const maxY = Math.max(VIEWPORT_MARGIN, window.innerHeight - height - VIEWPORT_MARGIN);
      return {
        x: Math.round(Math.max(VIEWPORT_MARGIN, Math.min(maxX, x))),
        y: Math.round(Math.max(VIEWPORT_MARGIN, Math.min(maxY, y))),
      };
    },
    [getHudDimensions],
  );

  const getDefaultPosition = useCallback((): HudPosition => {
    const brandSlot = document.getElementById('p5-brand-slot');
    if (brandSlot) {
      const rect = brandSlot.getBoundingClientRect();
      if (rect.left >= 0 && rect.top >= 0 && (rect.width > 0 || rect.height > 0)) {
        return clampPosition(rect.left, Math.max(10, rect.top - 4));
      }
    }
    return clampPosition(16, 12);
  }, [clampPosition]);

  const updatePopoverPlacement = useCallback(() => {
    const rect = root.current?.getBoundingClientRect();
    if (!rect) return;
    const popWidth = Math.min(296, window.innerWidth - 24);
    const popHeight = 230;
    const alignRight =
      rect.left + popWidth > window.innerWidth - VIEWPORT_MARGIN && rect.right > popWidth;
    const openAbove =
      rect.bottom + popHeight > window.innerHeight - VIEWPORT_MARGIN && rect.top > popHeight;
    setPopAlignRight(alignRight);
    setPopAbove(openAbove);
  }, []);

  const syncPositionToLayout = useCallback(() => {
    const currentCustom = customPosRef.current;
    const target = currentCustom
      ? clampPosition(currentCustom.x, currentCustom.y)
      : getDefaultPosition();
    setRenderPos(target);
  }, [clampPosition, getDefaultPosition]);

  const resetPosition = useCallback(() => {
    setCustomPos(null);
    customPosRef.current = null;
    removePreference(calendarPosKey);
    const target = getDefaultPosition();
    setRenderPos(target);
    requestAnimationFrame(() => updatePopoverPlacement());
  }, [getDefaultPosition, setCustomPos, updatePopoverPlacement]);

  useEffect(() => {
    const mobile = matchMedia('(max-width: 900px)');
    const syncCollapse = () => {
      const stored = readPreference(calendarCollapseKey);
      const nextCollapsed = stored === null ? mobile.matches : stored === '1';
      collapsedRef.current = nextCollapsed;
      setCollapsed(nextCollapsed);
    };
    const syncScroll = () => setScrolled(window.scrollY > 240);
    const onOutside = (event: PointerEvent) => {
      if (event.target instanceof Node && !root.current?.contains(event.target)) setOpen(false);
    };
    const initPosition = () => {
      const saved = readSavedPosition();
      customPosRef.current = saved;
      setCustomPos(saved);
      requestAnimationFrame(() => {
        const target = saved ? clampPosition(saved.x, saved.y) : getDefaultPosition();
        setRenderPos(target);
      });
    };
    const onStorage = (event: StorageEvent) => {
      if (event.key === calendarPosKey) initPosition();
    };

    syncCollapse();
    initPosition();
    syncScroll();

    const headerEl = document.querySelector('.p5-header');
    const resizeObserver =
      headerEl && typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(() => syncPositionToLayout())
        : null;
    if (headerEl && resizeObserver) resizeObserver.observe(headerEl);

    mobile.addEventListener('change', syncCollapse);
    window.addEventListener('scroll', syncScroll, { passive: true });
    window.addEventListener('resize', syncPositionToLayout);
    window.addEventListener('storage', onStorage);
    document.addEventListener('pointerdown', onOutside);
    setNow(new Date());
    const timer = window.setInterval(() => setNow(new Date()), 1000);
    const controller = new AbortController();
    fetch('/api/hud-weather', {
      signal: AbortSignal.any([controller.signal, AbortSignal.timeout(4000)]),
    })
      .then(async (response) => {
        if (response.ok) setReport(await response.json());
      })
      .catch(() => {});
    return () => {
      controller.abort();
      window.clearInterval(timer);
      resizeObserver?.disconnect();
      mobile.removeEventListener('change', syncCollapse);
      window.removeEventListener('scroll', syncScroll);
      window.removeEventListener('resize', syncPositionToLayout);
      window.removeEventListener('storage', onStorage);
      document.removeEventListener('pointerdown', onOutside);
    };
  }, [clampPosition, getDefaultPosition, setCollapsed, setCustomPos, setOpen, syncPositionToLayout]);

  useEffect(() => {
    if (open) updatePopoverPlacement();
  }, [open, renderPos, updatePopoverPlacement]);

  const handleDragPointerDown = (event: React.PointerEvent<HTMLButtonElement>) => {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    const rect = root.current?.getBoundingClientRect();
    if (!rect) return;
    dragRef.current = {
      pointerId: event.pointerId,
      startClientX: event.clientX,
      startClientY: event.clientY,
      startLeft: rect.left,
      startTop: rect.top,
      moved: false,
      latest: null,
    };
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      /* Pointer capture optional. */
    }
  };

  const handleDragPointerMove = (event: React.PointerEvent<HTMLButtonElement>) => {
    const drag = dragRef.current;
    if (drag.pointerId === null || event.pointerId !== drag.pointerId) return;
    const dx = event.clientX - drag.startClientX;
    const dy = event.clientY - drag.startClientY;

    if (!drag.moved && Math.hypot(dx, dy) >= DRAG_THRESHOLD_PX) {
      drag.moved = true;
      setDragging(true);
      if (open) setOpen(false);
    }
    if (!drag.moved) return;

    event.preventDefault();
    const next = clampPosition(drag.startLeft + dx, drag.startTop + dy);
    drag.latest = next;
    setRenderPos(next);
    setCustomPos(next);
    customPosRef.current = next;
  };

  const handleDragPointerEnd = (event: React.PointerEvent<HTMLButtonElement>) => {
    const drag = dragRef.current;
    if (drag.pointerId === null || event.pointerId !== drag.pointerId) return;
    try {
      event.currentTarget.releasePointerCapture(event.pointerId);
    } catch {
      /* Ignore release errors. */
    }
    drag.pointerId = null;

    if (drag.moved) {
      setDragging(false);
      suppressNextClickRef.current = true;
      window.setTimeout(() => {
        suppressNextClickRef.current = false;
      }, 120);
      if (drag.latest) {
        const clamped = clampPosition(drag.latest.x, drag.latest.y);
        setRenderPos(clamped);
        setCustomPos(clamped);
        customPosRef.current = clamped;
        savePreference(calendarPosKey, JSON.stringify(clamped));
      }
    }
    drag.moved = false;
  };

  const hour = now?.getHours() ?? 0;
  const minute = now?.getMinutes() ?? 0;
  const weekday = now?.getDay() ?? 0;
  const dayType = weekday === 0 ? 'sun' : weekday === 6 ? 'sat' : 'work';
  const [phase, phaseEnglish, quote] = phaseAt(hour, minute, dayType !== 'work');
  const weather = report?.weather;
  const icon = weatherIcon(weather?.code, weather?.isDay ?? (hour >= 6 && hour < 19));
  const temperature =
    typeof weather?.temperature === 'number' ? `${Math.round(weather.temperature)}°` : '';
  const month = now?.getMonth() === undefined ? '—' : now.getMonth() + 1;
  const day = now?.getDate() ?? '—';

  function changeCollapse(next: boolean) {
    collapsedRef.current = next;
    setCollapsed(next);
    setOpen(false);
    savePreference(calendarCollapseKey, next ? '1' : '0');
    window.requestAnimationFrame(() => {
      syncPositionToLayout();
      (next ? pill : trigger).current?.focus();
    });
  }

  return (
    <aside
      ref={root}
      id="p5-hud-calendar"
      className={`p5-hud-calendar${collapsed ? ' is-collapsed' : ''}${open ? ' is-popover-open' : ''}${scrolled ? ' is-scrolled' : ''}${customPos ? ' is-custom-pos' : ''}${dragging ? ' is-dragging' : ''}${popAlignRight ? ' is-pop-align-right' : ''}${popAbove ? ' is-pop-above' : ''}`}
      style={renderPos ? { left: `${renderPos.x}px`, top: `${renderPos.y}px` } : undefined}
      aria-label="P5R 日历、天气与时段 HUD"
      hidden={!now}
      onKeyDown={(event) => {
        if (event.key === 'Escape' && open) {
          setOpen(false);
          trigger.current?.focus();
        }
      }}
    >
      <button
        ref={trigger}
        className="p5-hud-calendar__trigger"
        type="button"
        aria-expanded={open}
        aria-controls="p5-hud-popover"
        title="点击展开情报卡 · 按住拖动可自由移动位置"
        onPointerDown={handleDragPointerDown}
        onPointerMove={handleDragPointerMove}
        onPointerUp={handleDragPointerEnd}
        onPointerCancel={handleDragPointerEnd}
        onClick={(event) => {
          if (suppressNextClickRef.current) {
            event.preventDefault();
            return;
          }
          setOpen(!open);
        }}
      >
        <span className="p5-hud-calendar__top">
          <span className="p5-hud-calendar__date-shell">
            <span className="p5-hud-calendar__gold-rim" aria-hidden="true" />
            <span className="p5-hud-calendar__date-core">
              <span className="p5-hud-calendar__month">{month}</span>
              <svg className="p5-hud-calendar__slash" viewBox="0 0 28 60" aria-hidden="true">
                <polygon
                  points="22,2 27,5 7,58 1,54"
                  fill="var(--hud-slash-fill)"
                  stroke="var(--hud-slash-stroke)"
                  strokeWidth="2.2"
                />
              </svg>
              <span className="p5-hud-calendar__day">{day}</span>
            </span>
          </span>
          <span className="p5-hud-calendar__weekday" data-day-type={dayType}>
            <span className="p5-hud-calendar__wd-kanji">{weekdays[weekday]}</span>
            <span className="p5-hud-calendar__wd-en">{englishDays[weekday]}</span>
          </span>
        </span>
        <span className="p5-hud-calendar__bottom">
          <span className="p5-hud-calendar__weather" aria-label="天气图标">
            <span className="p5-hud-calendar__weather-svg" aria-hidden="true">
              {weatherIcons[icon]}
            </span>
            <span className="p5-hud-calendar__weather-temp">{temperature}</span>
          </span>
          <span className="p5-hud-calendar__phase">
            <span className="p5-hud-calendar__phase-copy">
              <span className="p5-hud-calendar__phase-cn">{phase}</span>
              <span className="p5-hud-calendar__phase-en">{phaseEnglish}</span>
            </span>
            <svg className="p5-hud-calendar__caret" viewBox="0 0 12 12" aria-hidden="true">
              <polygon points="1,3 11,3 6,10" fill="currentColor" />
            </svg>
          </span>
        </span>
      </button>
      <button
        ref={pill}
        className="p5-hud-calendar__pill"
        type="button"
        title="点击展开完整日历 · 按住拖动可移动位置"
        aria-label="展开 P5R 日历 HUD 挂件"
        onPointerDown={handleDragPointerDown}
        onPointerMove={handleDragPointerMove}
        onPointerUp={handleDragPointerEnd}
        onPointerCancel={handleDragPointerEnd}
        onClick={(event) => {
          if (suppressNextClickRef.current) {
            event.preventDefault();
            return;
          }
          changeCollapse(false);
        }}
      >
        <span className="p5-hud-calendar__pill-date">
          {month}/{day}
        </span>
        <span className="p5-hud-calendar__pill-wd" data-day-type={dayType}>
          {weekdays[weekday]}
        </span>
        <span className="p5-hud-calendar__pill-icon" aria-hidden="true">
          {weatherIcons[icon]}
        </span>
        <span className="p5-hud-calendar__pill-expand" aria-hidden="true">
          HUD ▸
        </span>
      </button>
      <motion.div
        id="p5-hud-popover"
        className="p5-hud-calendar__popover"
        role="region"
        aria-label="实时情报与摩尔加纳提示"
        hidden={!open}
        initial={false}
        animate={{ opacity: open ? 1 : 0 }}
        transition={{ duration: reduceMotion ? 0 : 0.18 }}
      >
        <div className="p5-hud-pop__header">
          <time className="p5-hud-pop__clock" aria-live="off">
            {pad(hour)}
            <span className="p5-hud-pop__colon">:</span>
            {pad(minute)}
            <span className="p5-hud-pop__sec">:{pad(now?.getSeconds() ?? 0)}</span>
          </time>
          <div className="p5-hud-pop__location">
            <span className="p5-hud-pop__city">
              {report?.name || '地区未知'}
              {temperature && ` · ${temperature}C`}
            </span>
            <span className="p5-hud-pop__weather-meta">
              {weather ? weatherLabels[icon] : '天气暂不可用'}
            </span>
          </div>
        </div>
        <div className="p5-hud-pop__mona">
          <div className="p5-hud-pop__mona-avatar" aria-hidden="true">
            <MorganaIcon />
          </div>
          <div>
            <span className="p5-hud-pop__mona-name">MORGANA</span>
            <p className="p5-hud-pop__mona-quote">{quote}</p>
          </div>
        </div>
        <div className="p5-hud-pop__footer">
          <div className="p5-hud-pop__actions">
            <button className="p5-hud-pop__btn" type="button" onClick={() => changeCollapse(true)}>
              <span>收起为极简角标</span>
            </button>
            {customPos && (
              <button
                className="p5-hud-pop__btn p5-hud-pop__btn--reset"
                type="button"
                onClick={resetPosition}
              >
                <span>归位左上</span>
              </button>
            )}
          </div>
          <span className="p5-hud-pop__cache-hint">
            {weather ? `${report?.cached ? 'CACHE' : 'LIVE'} · Open-Meteo` : 'OFFLINE SAFE'}
          </span>
        </div>
      </motion.div>
    </aside>
  );
}
