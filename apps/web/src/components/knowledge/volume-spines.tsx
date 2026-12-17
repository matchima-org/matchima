import Link from 'next/link';
import { knowledge as t } from '@/i18n/th-knowledge';
import type { Pitaka } from '@/lib/corpus';
import { PITAKA_VOLUMES } from '@/lib/corpus/fake';
import { cn } from '@/lib/cn';
import { thaiNum } from '@/lib/thai-num';

const PITAKAS: Pitaka[] = ['vinaya', 'sutta', 'abhidhamma'];
const SPINE: Record<Pitaka, string> = {
  vinaya: 'bg-brand-cream',
  sutta: 'bg-kasaya-warm',
  abhidhamma: 'bg-maroon-raised',
};

/**
 * The 45 volumes as book spines with a pitaka ruler under them (HoTraiHome "พระไตรปิฎก ๔๕ เล่ม", TipiVolMap
 * chart). Spines have one height: the corpus gives no text length, so heights mean nothing (MO-10-24).
 */
export function VolumeSpines({
  volumes,
  href,
}: {
  volumes: { n: number; title: string; pitaka: Pitaka }[];
  href: (n: number) => string;
}) {
  return (
    <div className="flex flex-col gap-1">
      <ol
        data-testid="spines"
        className="flex h-[96px] items-end gap-px border-b-4 border-kasaya-deep md:h-[170px] md:gap-[3px]"
      >
        {volumes.map((v) => (
          <li key={v.n} className="h-full flex-1">
            <Link
              href={href(v.n)}
              aria-label={`${t.vol(thaiNum(v.n))} ${v.title}`}
              className={cn(
                'flex h-full items-end justify-center rounded-t-[2px] pb-1 text-[11px] font-semibold text-ink no-underline md:rounded-t-[3px]',
                SPINE[v.pitaka],
                v.n % 2 ? 'h-[96%]' : 'h-full',
                v.pitaka !== 'vinaya' && 'text-surface hover:text-surface',
              )}
            >
              <span className="hidden md:inline">
                {v.n === 1 || v.n === 9 || v.n === 34 || v.n % 5 === 0 ? thaiNum(v.n) : ''}
              </span>
            </Link>
          </li>
        ))}
      </ol>
      <div
        aria-hidden="true"
        className="flex gap-1 text-[12px] text-ink-muted md:gap-[3px] md:text-[13px]"
      >
        {PITAKAS.map((p) => {
          const [a, b] = PITAKA_VOLUMES[p];
          return (
            <span
              key={p}
              style={{ flexGrow: b - a + 1 }}
              className="basis-0 truncate border-t border-ink-muted/40 pt-1 text-center"
            >
              {t.explorer.short[p]} {thaiNum(a)}–{thaiNum(b)}
            </span>
          );
        })}
      </div>
    </div>
  );
}
