/** Line icons used only by the reading room (same 1.8px stroke as components/ui/icons.tsx). */
type P = { className?: string; size?: number };
const base = (size = 22) => ({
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

export const IconLink = ({ className, size }: P) => (
  <svg {...base(size)} className={className}>
    <path d="M10 14a4 4 0 005.7 0l3-3a4 4 0 00-5.7-5.7l-1 1M14 10a4 4 0 00-5.7 0l-3 3a4 4 0 005.7 5.7l1-1" />
  </svg>
);
export const IconUpDown = ({ className, size }: P) => (
  <svg {...base(size)} className={className}>
    <path d="M8 9l4-4 4 4M8 15l4 4 4-4" />
  </svg>
);
export const IconCopy = ({ className, size }: P) => (
  <svg {...base(size)} className={className}>
    <rect x="9" y="9" width="11" height="11" rx="2" />
    <path d="M5 15V6a1 1 0 011-1h9" />
  </svg>
);
export const IconInfo = ({ className, size }: P) => (
  <svg {...base(size)} className={className}>
    <circle cx="12" cy="12" r="9" />
    <path d="M12 11v5M12 8h.01" />
  </svg>
);
export const IconMenu = ({ className, size }: P) => (
  <svg {...base(size)} className={className}>
    <path d="M4 7h16M4 12h16M4 17h16" />
  </svg>
);
export const IconList = ({ className, size }: P) => (
  <svg {...base(size)} className={className}>
    <path d="M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01" />
  </svg>
);
/** "Aa" glyph of the type tool (rail and bottom bar). */
export const GlyphAa = ({ size = 24 }: { size?: number }) => (
  <span
    aria-hidden="true"
    className="flex items-center justify-center font-medium"
    style={{ height: 24, fontSize: size === 24 ? 18 : 16, lineHeight: '24px' }}
  >
    Aa
  </span>
);
