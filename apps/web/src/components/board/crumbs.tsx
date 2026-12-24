import Link from 'next/link';

/** ปฏิเวธ › ลานสนทนา: name and address of each step; the last one is where the reader is. */
export function Crumbs({ items }: { items: [string, string?][] }) {
  return (
    <nav
      aria-label="ตำแหน่ง"
      className="flex flex-wrap items-center gap-2 text-[14px] text-ink-muted"
    >
      {items.map(([label, href], i) => (
        <span key={i} className="inline-flex min-w-0 items-center gap-2">
          {i > 0 && <span aria-hidden="true">›</span>}
          {href ? (
            <Link href={href} className="inline-flex min-h-6 items-center no-underline">
              {label}
            </Link>
          ) : (
            <span aria-current="page" className="min-w-0 break-words">
              {label}
            </span>
          )}
        </span>
      ))}
    </nav>
  );
}
