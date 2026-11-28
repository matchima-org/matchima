import { th } from '@/i18n/th';

/** Dharmachakra Lamp mark — exactly eight spokes (brand book). Cream on maroon. */
export function Mark({ size = 40, className }: { size?: number; className?: string }) {
  const spokes = [22.5, 67.5, 112.5, 157.5, 202.5, 247.5, 292.5, 337.5];
  return (
    <svg aria-hidden="true" width={size} height={size} viewBox="0 0 160 160" className={className}>
      <rect width="160" height="160" rx="32" fill="var(--brand-maroon)" />
      <g transform="translate(8 8) scale(0.9)" stroke="var(--brand-cream)" fill="none">
        <circle cx="80" cy="80" r="58" strokeWidth="9" />
        <circle cx="80" cy="80" r="31" strokeWidth="6" />
        {spokes.map((a) => (
          <path
            key={a}
            d="M80 18 L80 49"
            strokeWidth="7"
            strokeLinecap="round"
            transform={`rotate(${a} 80 80)`}
          />
        ))}
        <g
          transform="translate(80 81) scale(0.62) translate(-80 -76)"
          fill="var(--brand-cream)"
          stroke="none"
        >
          <path d="M80 98 C69 88 69 68 80 44 C91 68 91 88 80 98 Z" />
          <path d="M78 100 C64 99 53 91 48 78 C61 80 72 87 78 100 Z" />
          <path d="M82 100 C96 99 107 91 112 78 C99 80 88 87 82 100 Z" />
          <path
            d="M54 108 L106 108"
            stroke="var(--brand-cream)"
            strokeWidth="9"
            strokeLinecap="round"
          />
        </g>
      </g>
    </svg>
  );
}

export function Lockup({ compact = false }: { compact?: boolean }) {
  return (
    <span className="flex items-center gap-[10px] text-ink">
      <Mark size={compact ? 32 : 40} />
      <span className="flex flex-col leading-tight">
        <span className="font-serif text-[18px] font-semibold lg:text-[20px]">{th.brand.name}</span>
        {!compact && <span className="text-[12px] text-ink-muted">{th.brand.thai}</span>}
      </span>
    </span>
  );
}
