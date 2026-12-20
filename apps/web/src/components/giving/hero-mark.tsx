import { th } from '@/i18n/th';

const SPOKES = [22.5, 67.5, 112.5, 157.5, 202.5, 247.5, 292.5, 337.5];

/** Hero artwork of /giving (UI-Web-Home): the line-art dharmachakra, thin strokes, no tile. Eight spokes. */
export function HeroMark({ size = 300 }: { size?: number }) {
  return (
    <svg
      role="img"
      aria-label={th.brand.markAlt}
      width={size}
      height={size}
      viewBox="0 0 160 160"
      className="max-w-full"
    >
      <g fill="none" stroke="var(--brand-cream)">
        <circle cx="80" cy="80" r="58" strokeWidth="6" />
        <circle cx="80" cy="80" r="31" strokeWidth="4" />
        {SPOKES.map((a) => (
          <g key={a} transform={`rotate(${a} 80 80)`}>
            <path d="M80 14 L80 49" strokeWidth="5" strokeLinecap="round" />
            <circle cx="80" cy="10" r="5" fill="var(--brand-cream)" stroke="none" />
          </g>
        ))}
      </g>
      <g transform="translate(80 81) scale(0.62) translate(-80 -76)">
        <path d="M80 98 C69 88 69 68 80 44 C91 68 91 88 80 98 Z" fill="var(--brand-cream)" />
        <path d="M80 90 C75 83 75 72 80 61 C85 72 85 83 80 90 Z" fill="var(--brand-maroon)" />
        <path d="M78 100 C64 99 53 91 48 78 C61 80 72 87 78 100 Z" fill="var(--brand-cream)" />
        <path d="M82 100 C96 99 107 91 112 78 C99 80 88 87 82 100 Z" fill="var(--brand-cream)" />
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
