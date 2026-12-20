/**
 * LIFF icons drawn exactly as on the boards (UI-L0-Role, UI-L1-Merit, UI-Mobile-MonkRequest, UI-M0-Verify,
 * UI-T0-Onboard, UI-T4-Proof): 24px grid, 1.8px stroke, round caps, colour from `currentColor`.
 */
type P = { className?: string; size?: number };
const svg = (size = 28) => ({
  width: size,
  height: size,
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.8,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
  'aria-hidden': true,
});

export const IconUsers = ({ className, size }: P) => (
  <svg {...svg(size)} className={className}>
    <circle cx="9" cy="8" r="3" />
    <path d="M3 20c0-3 3-5 6-5s6 2 6 5" />
    <circle cx="17" cy="9" r="2.5" />
    <path d="M15 15c3 0 6 1.5 6 4" />
  </svg>
);
export const IconTempleColumns = ({ className, size }: P) => (
  <svg {...svg(size)} className={className}>
    <path d="M12 3l9 6H3z" />
    <path d="M5 9v10M19 9v10M9 9v10M15 9v10M3 21h18" />
  </svg>
);
export const IconCapsule = ({ className, size }: P) => (
  <svg {...svg(size)} className={className}>
    <rect x="4" y="9" width="16" height="6" rx="3" />
    <path d="M12 9v6" />
  </svg>
);
export const IconBoltBoard = ({ className, size }: P) => (
  <svg {...svg(size)} className={className}>
    <path d="M13 3L5 14h6l-1 7 8-11h-6z" />
  </svg>
);
export const IconBoxBoard = ({ className, size }: P) => (
  <svg {...svg(size)} className={className}>
    <path d="M4 8l8-4 8 4v8l-8 4-8-4z" />
    <path d="M4 8l8 4 8-4M12 12v8" />
  </svg>
);
export const IconJar = ({ className, size }: P) => (
  <svg {...svg(size)} className={className}>
    <rect x="5" y="8" width="14" height="10" rx="3" />
    <path d="M9 8V5h6v3" />
  </svg>
);
export const IconGarment = ({ className, size }: P) => (
  <svg {...svg(size)} className={className}>
    <path d="M6 4h12l2 16H4z" />
    <path d="M9 4c0 3 6 3 6 0" />
  </svg>
);
export const IconTowel = ({ className, size }: P) => (
  <svg {...svg(size)} className={className}>
    <path d="M4 7h16v10H4z" />
    <path d="M4 11h16" />
  </svg>
);
export const IconBookOpen = ({ className, size }: P) => (
  <svg {...svg(size)} className={className}>
    <path d="M4 5h7v14H4zM13 5h7v14h-7z" />
  </svg>
);
export const IconPlusSquare = ({ className, size }: P) => (
  <svg {...svg(size)} className={className}>
    <path d="M12 5v14M5 12h14" />
    <rect x="3" y="3" width="18" height="18" rx="4" />
  </svg>
);
export const IconCameraBoard = ({ className, size }: P) => (
  <svg {...svg(size)} className={className}>
    <rect x="3" y="6" width="18" height="14" rx="3" />
    <circle cx="12" cy="13" r="3.5" />
  </svg>
);
export const IconUploadBoard = ({ className, size }: P) => (
  <svg {...svg(size)} className={className}>
    <path d="M12 16V4M7 9l5-5 5 5M4 20h16" />
  </svg>
);
export const IconPlusLine = ({ className, size }: P) => (
  <svg {...svg(size)} className={className}>
    <path d="M12 5v14M5 12h14" />
  </svg>
);

/** Bare Dharmachakra Lamp on the maroon hero of UI-L0-Role (no tile, 96px, spoke ends with a dot). */
export function HeroMark({ size = 96 }: { size?: number }) {
  const spokes = [22.5, 67.5, 112.5, 157.5, 202.5, 247.5, 292.5, 337.5];
  return (
    <svg aria-hidden="true" width={size} height={size} viewBox="0 0 160 160">
      <g stroke="var(--brand-cream)" fill="none">
        <circle cx="80" cy="80" r="58" strokeWidth="6" />
        <circle cx="80" cy="80" r="31" strokeWidth="4" />
        {spokes.map((a) => (
          <g key={a} transform={`rotate(${a} 80 80)`}>
            <path d="M80 14 L80 49" strokeWidth="5" strokeLinecap="round" />
            <circle cx="80" cy="10" r="5" fill="var(--brand-cream)" stroke="none" />
          </g>
        ))}
      </g>
      <g
        transform="translate(80 81) scale(0.62) translate(-80 -76)"
        fill="var(--brand-cream)"
        stroke="none"
      >
        <path d="M80 98 C69 88 69 68 80 44 C91 68 91 88 80 98 Z" />
        <path d="M80 90 C75 83 75 72 80 61 C85 72 85 83 80 90 Z" fill="var(--brand-maroon)" />
        <path d="M78 100 C64 99 53 91 48 78 C61 80 72 87 78 100 Z" />
        <path d="M82 100 C96 99 107 91 112 78 C99 80 88 87 82 100 Z" />
        <path
          d="M54 108 L106 108"
          stroke="var(--brand-cream)"
          strokeWidth="6"
          strokeLinecap="round"
        />
      </g>
    </svg>
  );
}
