'use client';
import { useEffect, useState } from 'react';
import { cn } from '@/lib/cn';

/**
 * Right-hand table of contents (MethodologyDesktop, OnlineLegalDesktop): white card, the section in view
 * is marked with a sand row and a 3px kasaya left edge. Works without JS as plain anchor links.
 */
export function TocNav({
  label,
  items,
  className,
}: {
  className?: string;
  label: string;
  items: { id: string; label: string }[];
}) {
  const [active, setActive] = useState(items[0]?.id);
  useEffect(() => {
    const els = items
      .map((i) => document.getElementById(i.id))
      .filter((e): e is HTMLElement => !!e);
    if (!els.length || typeof IntersectionObserver === 'undefined') return;
    const io = new IntersectionObserver(
      (entries) => {
        const seen = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (seen[0]) setActive(seen[0].target.id);
      },
      { rootMargin: '0px 0px -60% 0px' },
    );
    els.forEach((e) => io.observe(e));
    return () => io.disconnect();
  }, [items]);
  return (
    <nav aria-label={label} className={cn('relative z-10 hidden lg:block', className)}>
      <div className="sticky top-6 flex flex-col gap-1 rounded-[16px] border border-line bg-surface p-4 text-ink">
        <b className="px-2 pb-1 text-[18px]">{label}</b>
        {items.map((t) => (
          <a
            key={t.id}
            href={`#${t.id}`}
            aria-current={active === t.id ? 'location' : undefined}
            className={cn(
              'flex min-h-[46px] items-center rounded-md px-2 text-[16px] text-ink no-underline hover:text-ink',
              active === t.id &&
                'bg-surface-subtle font-semibold shadow-[inset_3px_0_0_var(--kasaya-deep)]',
            )}
          >
            {t.label}
          </a>
        ))}
      </div>
    </nav>
  );
}
