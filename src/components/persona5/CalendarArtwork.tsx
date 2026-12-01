export const weatherIcons = {
  sunny: (
    <svg viewBox="0 0 44 44" fill="none" aria-hidden="true">
      <polygon points="22,2 25.2,10.5 18.8,10.5" fill="var(--hud-weather-ink)" />
      <polygon points="22,42 25.2,33.5 18.8,33.5" fill="var(--hud-weather-ink)" />
      <polygon points="2,22 10.5,18.8 10.5,25.2" fill="var(--hud-weather-ink)" />
      <polygon points="42,22 33.5,18.8 33.5,25.2" fill="var(--hud-weather-ink)" />
      <polygon points="7.5,7.5 15.2,11.6 11.6,15.2" fill="var(--hud-weather-accent)" />
      <polygon points="36.5,7.5 32.4,15.2 28.8,11.6" fill="var(--hud-weather-accent)" />
      <polygon points="7.5,36.5 11.6,28.8 15.2,32.4" fill="var(--hud-weather-accent)" />
      <polygon points="36.5,36.5 28.8,32.4 32.4,28.8" fill="var(--hud-weather-accent)" />
      <polygon
        points="22,12 29,15 32,22 29,29 22,32 15,29 12,22 15,15"
        fill="var(--hud-weather-ink)"
        stroke="var(--hud-weather-ink-sub)"
        strokeWidth="1.8"
        strokeLinejoin="miter"
      />
      <polygon
        points="22,15.5 26.5,18 28,22.5 24,25.5 18,22 19,17"
        fill="var(--hud-weather-accent)"
        opacity="0.24"
      />
    </svg>
  ),
  cloudy: (
    <svg viewBox="0 0 44 44" fill="none" aria-hidden="true">
      <polygon
        points="15,11 25,9 32,14 39,17 41,25 36,30 13,30 9,23 11,16"
        fill="var(--hud-weather-accent)"
        transform="translate(2.5, 2.5)"
      />
      <polygon
        points="14,13 24,10 31,16 38,18 40,26 35,32 9,32 4,26 7,18"
        fill="var(--hud-weather-ink)"
        stroke="var(--hud-weather-ink-sub)"
        strokeWidth="2.2"
        strokeLinejoin="miter"
      />
      <path
        d="M12,27 L29,27 L33,24"
        stroke="var(--hud-weather-ink-sub)"
        strokeWidth="2"
        strokeLinecap="square"
      />
    </svg>
  ),
  rain: (
    <svg viewBox="0 0 44 44" fill="none" aria-hidden="true">
      <path d="M22,6 L22,9" stroke="var(--hud-weather-ink)" strokeWidth="2.4" strokeLinecap="square" />
      <polygon
        points="22,9 36,15 39,23 29,21 22,23 15,21 5,23 8,15"
        fill="var(--hud-weather-ink)"
        stroke="var(--hud-weather-ink-sub)"
        strokeWidth="1.6"
        strokeLinejoin="miter"
      />
      <polygon points="22,9 29,14 29,21 22,23" fill="var(--hud-weather-accent)" />
      <path
        d="M22,23 L22,33 C22,36 18,36.5 16.8,34.5"
        stroke="var(--hud-weather-ink)"
        strokeWidth="2.6"
        strokeLinecap="square"
        fill="none"
      />
      <path
        d="M10,28 L7,36 M16,30 L13,38 M31,27 L28,35 M37,29 L34,37"
        stroke="var(--hud-weather-accent)"
        strokeWidth="2.2"
        strokeLinecap="square"
      />
    </svg>
  ),
  storm: (
    <svg viewBox="0 0 44 44" fill="none" aria-hidden="true">
      <polygon
        points="13,9 24,7 31,12 39,14 40,22 34,26 9,26 5,20 8,13"
        fill="var(--hud-weather-ink)"
        stroke="var(--hud-weather-ink-sub)"
        strokeWidth="2"
        strokeLinejoin="miter"
      />
      <polygon
        points="24,18 15,30 22,30 18,41 32,26 24.5,26 29,18"
        fill="var(--hud-weather-bolt)"
        stroke="var(--hud-weather-ink-sub)"
        strokeWidth="1.8"
        strokeLinejoin="miter"
      />
    </svg>
  ),
  snow: (
    <svg viewBox="0 0 44 44" fill="none" aria-hidden="true">
      <g stroke="var(--hud-weather-ink)" strokeWidth="2.4" strokeLinecap="square">
        <line x1="22" y1="5" x2="22" y2="39" />
        <line x1="7.2" y1="13.5" x2="36.8" y2="30.5" />
        <line x1="36.8" y1="13.5" x2="7.2" y2="30.5" />
      </g>
      <g stroke="var(--hud-weather-ink)" strokeWidth="2" strokeLinecap="square" fill="none">
        <polyline points="18,9 22,13 26,9" />
        <polyline points="18,35 22,31 26,35" />
        <polyline points="10,19 14,17.5 13,13" />
        <polyline points="34,25 30,26.5 31,31" />
        <polyline points="31,13 30,17.5 34,19" />
        <polyline points="13,31 14,26.5 10,25" />
      </g>
      <polygon
        points="22,16 27,22 22,28 17,22"
        fill="var(--hud-weather-accent)"
        stroke="var(--hud-weather-ink-sub)"
        strokeWidth="1.5"
      />
    </svg>
  ),
  'clear-night': (
    <svg viewBox="0 0 44 44" fill="none" aria-hidden="true">
      <path
        d="M27,7 C17.5,8.2 10.5,16 11,25.5 C11.5,34.5 19.5,39.5 29,37.8 C22.5,35.8 18.8,30.2 19.2,23.2 C19.6,16.5 22.8,11.2 27,7 Z"
        fill="var(--hud-weather-ink)"
        stroke="var(--hud-weather-ink-sub)"
        strokeWidth="1.8"
        strokeLinejoin="miter"
      />
      <polygon
        points="33,10 34.8,14.2 39,16 34.8,17.8 33,22 31.2,17.8 27,16 31.2,14.2"
        fill="var(--hud-weather-accent)"
      />
      <polygon
        points="28,25 29.2,27.8 32,29 29.2,30.2 28,33 26.8,30.2 24,29 26.8,27.8"
        fill="var(--hud-weather-ink)"
      />
    </svg>
  ),
};

export function MorganaIcon() {
  return (
    <svg viewBox="0 0 40 40" fill="none">
      <path
        d="M8 16 L6 4 L16 11 L24 11 L34 4 L32 16 C34 21 33 30 20 33 C7 30 6 21 8 16 Z"
        fill="var(--hud-mona-ink)"
      />
      <path d="M10 23 C12 29 28 29 30 23 C28 31 12 31 10 23 Z" fill="var(--hud-mona-bg)" opacity="0.92" />
      <polygon points="10,29 30,29 25,36 15,36" fill="var(--hud-mona-scarf)" />
      <ellipse cx="14.5" cy="19.5" rx="3.4" ry="3.8" fill="#FFFFFF" />
      <ellipse cx="25.5" cy="19.5" rx="3.4" ry="3.8" fill="#FFFFFF" />
      <circle cx="15" cy="19.8" r="2.1" fill="var(--hud-mona-eye)" />
      <circle cx="25" cy="19.8" r="2.1" fill="var(--hud-mona-eye)" />
      <circle cx="15.3" cy="19.8" r="0.95" fill="#0B0C10" />
      <circle cx="24.7" cy="19.8" r="0.95" fill="#0B0C10" />
      <polygon points="19,23.5 21,23.5 20,25" fill="#FF7882" />
    </svg>
  );
}
