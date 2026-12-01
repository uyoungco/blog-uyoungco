export default function ThemeEye() {
  return (
    <span className="p5-metanav-icon" aria-hidden="true">
      <svg className="eye-dark" viewBox="0 0 64 64" fill="none">
        <g className="eye-dark-ring">
          <path
            d="M32 3 L35 11 L43 6 L42 15 L52 13 L48 21 L59 23 L52 29 L61 32 L52 35 L59 41 L48 43 L52 51 L42 49 L43 58 L35 53 L32 61 L29 53 L21 58 L22 49 L12 51 L16 43 L5 41 L12 35 L3 32 L12 29 L5 23 L16 21 L12 13 L22 15 L21 6 L29 11 Z"
            fill="#E60012"
            opacity="0.22"
          />
          <circle cx="32" cy="32" r="24" stroke="#E60012" strokeWidth="1.8" strokeDasharray="5 3 2 3" />
          <path
            d="M32 4 L34 10 L30 10 Z M32 60 L34 54 L30 54 Z M4 32 L10 30 L10 34 Z M60 32 L54 30 L54 34 Z"
            fill="#FFFFFF"
          />
        </g>
        <path
          d="M9 32 C16 19, 24 16, 32 16 C40 16, 48 19, 55 32 C48 45, 40 48, 32 48 C24 48, 16 45, 9 32 Z"
          fill="#0B0C10"
          stroke="#FFFFFF"
          strokeWidth="2.4"
          strokeLinejoin="miter"
        />
        <path
          d="M13 32 C19 22, 25 20, 32 20 C39 20, 45 22, 51 32 C45 42, 39 44, 32 44 C25 44, 19 42, 13 32 Z"
          fill="#E60012"
        />
        <g className="eye-dark-pupil">
          <circle cx="32" cy="32" r="9.5" fill="#0B0C10" stroke="#FFFFFF" strokeWidth="1.8" />
          <path d="M32 24.5 L35.2 32 L32 39.5 L28.8 32 Z" fill="#E60012" />
          <circle cx="32" cy="32" r="2.2" fill="#FFFFFF" />
          <circle cx="35.5" cy="28.5" r="1.4" fill="#FFFFFF" />
        </g>
      </svg>
      <svg className="eye-light" viewBox="0 0 64 64" fill="none">
        <g className="eye-light-halo">
          <circle cx="32" cy="32" r="27" stroke="#C59B27" strokeWidth="1.4" strokeDasharray="10 4 2 4" />
          <circle cx="32" cy="32" r="22.5" stroke="#38BDF8" strokeWidth="1.2" opacity="0.85" />
          <circle cx="32" cy="5" r="2" fill="#C59B27" />
          <circle cx="32" cy="59" r="2" fill="#C59B27" />
          <circle cx="5" cy="32" r="1.8" fill="#153E90" />
          <circle cx="59" cy="32" r="1.8" fill="#153E90" />
        </g>
        <path
          d="M8 32 C15 19.5, 23.5 16.5, 32 16.5 C40.5 16.5, 49 19.5, 56 32 C49 44.5, 40.5 47.5, 32 47.5 C23.5 47.5, 15 44.5, 8 32 Z"
          fill="#FFFFFF"
          stroke="#153E90"
          strokeWidth="2.4"
        />
        <g className="eye-light-iris">
          <circle cx="32" cy="32" r="11.5" fill="#EAF2FF" stroke="#153E90" strokeWidth="2" />
          <circle cx="32" cy="32" r="8.2" stroke="#38BDF8" strokeWidth="1.4" strokeDasharray="3 2" />
          <circle cx="32" cy="27.2" r="2.7" fill="#153E90" />
          <circle cx="27.6" cy="34.6" r="2.7" fill="#153E90" />
          <circle cx="36.4" cy="34.6" r="2.7" fill="#153E90" />
          <circle cx="32" cy="32.2" r="2.3" fill="#C59B27" stroke="#FFFFFF" strokeWidth="1" />
        </g>
      </svg>
    </span>
  );
}
