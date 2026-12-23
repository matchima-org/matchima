/**
 * Decorative wheel on the dark home hero and its four cards (boards OnlineHomeV3*): eight spokes and six rings, right of
 * the centre, on the raised maroon. Colours are the board's, from tokens.json.
 */
export function WheelArt({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 400 225"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
      fill="none"
      className={className}
    >
      <rect width="400" height="225" fill="var(--maroon-raised)" />
      <path
        d="M130 112h340M300-58v340M179.8-8.2l240.4 240.4M420.2-8.2L179.8 232.2"
        stroke="var(--kasaya)"
        strokeWidth="1.5"
        opacity=".35"
      />
      {(
        [
          [30, 'var(--kasaya)', 2, 0.9],
          [56, 'var(--cream-soft)', 3, 0.78],
          [82, 'var(--kasaya-warm)', 4, 0.66],
          [108, 'var(--kasaya)', 2, 0.54],
          [134, 'var(--cream-soft)', 3, 0.42],
          [160, 'var(--kasaya-warm)', 4, 0.3],
        ] as const
      ).map(([r, stroke, width, opacity]) => (
        <circle
          key={r}
          cx="300"
          cy="112"
          r={r}
          stroke={stroke}
          strokeWidth={width}
          opacity={opacity}
        />
      ))}
    </svg>
  );
}
