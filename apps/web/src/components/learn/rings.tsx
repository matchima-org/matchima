/** Decorative concentric rings + spokes used on the dark hero and cards (boards OnlineHomeV3*). */
export function Rings({ className, size = 520 }: { className?: string; size?: number }) {
  return (
    <svg
      aria-hidden="true"
      width={size}
      height={size}
      viewBox="0 0 520 520"
      fill="none"
      className={className}
    >
      {[250, 205, 160, 115].map((r, i) => (
        <circle
          key={r}
          cx="260"
          cy="260"
          r={r}
          stroke="var(--kasaya-warm)"
          strokeOpacity={0.9 - i * 0.12}
          strokeWidth={3.5 - i * 0.3}
        />
      ))}
      <circle
        cx="260"
        cy="260"
        r="88"
        stroke="var(--cream-soft)"
        strokeOpacity=".9"
        strokeWidth="5"
      />
      <circle cx="260" cy="260" r="46" stroke="var(--kasaya)" strokeWidth="3" />
      <path
        d="M260 10v500M10 260h500"
        stroke="var(--kasaya-warm)"
        strokeOpacity=".55"
        strokeWidth="2"
      />
      <path
        d="M83 83l354 354M437 83L83 437"
        stroke="var(--kasaya-warm)"
        strokeOpacity=".4"
        strokeWidth="2"
      />
    </svg>
  );
}
